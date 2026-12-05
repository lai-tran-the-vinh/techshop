import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import * as crypto from 'crypto';
import Redis from 'ioredis';

export interface DistributedLockOptions {
  /** Lock expiration in milliseconds to prevent deadlock if process crashes */
  ttlMs?: number;
  /** Maximum retry attempts when contending for a busy lock */
  maxRetries?: number;
  /** Base delay between retries in milliseconds (combined with random jitter) */
  baseRetryDelayMs?: number;
}

/**
 * Atomic Compare-And-Delete Lua script.
 * Ensures a worker can ONLY release a lock if it still owns the matching token.
 * Prevents deleting another request's lock if the original holder stalled past TTL.
 */
const RELEASE_LOCK_LUA_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

@Injectable()
export class RedisLockService {
  private readonly logger = new Logger(RedisLockService.name);
  private readonly keyPrefix = 'lock:';

  constructor(
    @Optional()
    @Inject('REDIS_CLIENT')
    private readonly redisClient?: Redis,
  ) {}

  private isRedisReady(): boolean {
    if (!this.redisClient) {
      return false;
    }
    // ioredis sets status='ready' when connected; allow mocks without status property
    return !this.redisClient.status || this.redisClient.status === 'ready';
  }

  private formatKey(key: string): string {
    return key.startsWith(this.keyPrefix) ? key : `${this.keyPrefix}${key}`;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Acquires a single distributed lock via `SET key token PX ttl NX`.
   * Returns:
   *  - token string: lock acquired
   *  - null: lock is currently held by another worker past maxRetries (contention)
   *  - undefined: Redis is unavailable (caller can gracefully fall back to DB atomic guard)
   */
  async acquireLock(
    key: string,
    options: DistributedLockOptions = {},
  ): Promise<string | null | undefined> {
    if (!this.isRedisReady()) {
      this.logger.warn(
        `Redis is not ready; skipping distributed lock for "${key}" and relying on MongoDB atomic guard.`,
      );
      return undefined;
    }

    const ttlMs = options.ttlMs ?? 10_000;
    const maxRetries = options.maxRetries ?? 15;
    const baseRetryDelayMs = options.baseRetryDelayMs ?? 40;
    const lockKey = this.formatKey(key);
    const token = crypto.randomUUID();

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await this.redisClient.set(
          lockKey,
          token,
          'PX',
          ttlMs,
          'NX',
        );

        if (result === 'OK') {
          return token;
        }
      } catch (error) {
        this.logger.warn(
          `Redis lock error on "${lockKey}" (${(error as Error).message}); falling back to MongoDB atomic guard.`,
        );
        return undefined;
      }

      if (attempt < maxRetries) {
        // Bounded backoff + jitter prevents thundering-herd retries
        const backoff = baseRetryDelayMs * Math.min(attempt + 1, 5);
        const jitter = Math.floor(Math.random() * 35);
        await this.sleep(backoff + jitter);
      }
    }

    return null;
  }

  /**
   * Atomically releases a lock only if the stored value matches the owner's token.
   */
  async releaseLock(key: string, token: string): Promise<boolean> {
    if (!this.isRedisReady()) {
      return false;
    }

    const lockKey = this.formatKey(key);
    try {
      const deleted = await this.redisClient.eval(
        RELEASE_LOCK_LUA_SCRIPT,
        1,
        lockKey,
        token,
      );
      return Number(deleted) === 1;
    } catch (error) {
      this.logger.warn(
        `Failed to release Redis lock "${lockKey}": ${(error as Error).message}`,
      );
      return false;
    }
  }

  /**
   * Executes a critical section while holding distributed locks on all specified keys.
   * Keys are deduplicated and sorted lexicographically before acquisition to guarantee
   * a global lock ordering and eliminate deadlocks on multi-item orders.
   */
  async withLocks<T>(
    keys: string[],
    work: () => Promise<T>,
    options: DistributedLockOptions = {},
  ): Promise<T> {
    const sortedUniqueKeys = Array.from(new Set(keys)).sort();

    if (sortedUniqueKeys.length === 0 || !this.isRedisReady()) {
      return work();
    }

    const acquired: Array<{ key: string; token: string }> = [];

    try {
      for (const key of sortedUniqueKeys) {
        const token = await this.acquireLock(key, options);

        if (token === null) {
          throw new ConflictException(
            'Sản phẩm đang được nhiều khách hàng đặt mua cùng lúc. Vui lòng thử lại sau giây lát!',
          );
        }

        // token === undefined means Redis became unavailable; fall back cleanly to DB atomicity
        if (typeof token === 'string') {
          acquired.push({ key, token });
        }
      }

      return await work();
    } finally {
      // Release in reverse acquisition order
      for (let i = acquired.length - 1; i >= 0; i--) {
        const { key, token } = acquired[i];
        await this.releaseLock(key, token);
      }
    }
  }
}
