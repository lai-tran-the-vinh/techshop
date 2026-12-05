import { ConflictException } from '@nestjs/common';
import { RedisLockService } from './redis-lock.service';

/**
 * In-memory Redis simulator supporting atomic `SET key val PX ttl NX`
 * and atomic Compare-And-Delete Lua script evaluation.
 */
class InMemoryRedisMock {
  public status = 'ready';
  private store = new Map<string, { value: string; expiresAt: number }>();

  private cleanupExpired(key: string) {
    const entry = this.store.get(key);
    if (entry && Date.now() >= entry.expiresAt) {
      this.store.delete(key);
    }
  }

  async set(
    key: string,
    value: string,
    pxFlag: string,
    ttlMs: number,
    nxFlag: string,
  ): Promise<'OK' | null> {
    this.cleanupExpired(key);
    if (pxFlag !== 'PX' || nxFlag !== 'NX') {
      throw new Error('Unsupported SET arguments');
    }
    if (this.store.has(key)) {
      return null;
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
    return 'OK';
  }

  async eval(
    _script: string,
    _numKeys: number,
    key: string,
    token: string,
  ): Promise<number> {
    this.cleanupExpired(key);
    const entry = this.store.get(key);
    if (entry && entry.value === token) {
      this.store.delete(key);
      return 1;
    }
    return 0;
  }

  getRaw(key: string) {
    this.cleanupExpired(key);
    return this.store.get(key)?.value;
  }
}

describe('RedisLockService (Distributed Lock Concurrency)', () => {
  it('serializes concurrent workers accessing the same SKU key', async () => {
    const redis = new InMemoryRedisMock();
    const lockService = new RedisLockService(redis as any);

    let activeWorkers = 0;
    let maxConcurrent = 0;
    let completed = 0;

    const tasks = Array.from({ length: 8 }, () =>
      lockService.withLocks(
        ['inventory:branch1:prod1:var1'],
        async () => {
          activeWorkers++;
          maxConcurrent = Math.max(maxConcurrent, activeWorkers);
          await new Promise((r) => setTimeout(r, 15));
          completed++;
          activeWorkers--;
        },
        { ttlMs: 5_000, maxRetries: 40, baseRetryDelayMs: 10 },
      ),
    );

    await Promise.all(tasks);

    expect(completed).toBe(8);
    expect(maxConcurrent).toBe(1); // Mutual exclusion strictly enforced
  });

  it('prevents deadlocks when two requests lock overlapping SKUs in opposite order', async () => {
    const redis = new InMemoryRedisMock();
    const lockService = new RedisLockService(redis as any);

    const results: string[] = [];

    const orderA = lockService.withLocks(
      ['inventory:b1:p1:sku-Z', 'inventory:b1:p1:sku-A'],
      async () => {
        await new Promise((r) => setTimeout(r, 20));
        results.push('A');
      },
      { ttlMs: 5_000, maxRetries: 30, baseRetryDelayMs: 10 },
    );

    const orderB = lockService.withLocks(
      ['inventory:b1:p1:sku-A', 'inventory:b1:p1:sku-Z'],
      async () => {
        await new Promise((r) => setTimeout(r, 20));
        results.push('B');
      },
      { ttlMs: 5_000, maxRetries: 30, baseRetryDelayMs: 10 },
    );

    await Promise.all([orderA, orderB]);
    expect(results.sort()).toEqual(['A', 'B']);
  });

  it('does NOT release a lock owned by another worker after TTL expiration (Lua CAS)', async () => {
    const redis = new InMemoryRedisMock();
    const lockService = new RedisLockService(redis as any);

    const tokenA = await lockService.acquireLock('sku-1', { ttlMs: 30 });
    expect(typeof tokenA).toBe('string');

    // Simulate Worker A stalling past TTL
    await new Promise((r) => setTimeout(r, 50));

    // Worker B acquires the expired lock with a brand new token
    const tokenB = await lockService.acquireLock('sku-1', { ttlMs: 5_000 });
    expect(typeof tokenB).toBe('string');
    expect(tokenB).not.toBe(tokenA);

    // Worker A wakes up and tries to release with stale tokenA -> must fail
    const releasedByA = await lockService.releaseLock('sku-1', tokenA!);
    expect(releasedByA).toBe(false);
    expect(redis.getRaw('lock:sku-1')).toBe(tokenB);

    // Worker B releases with its valid tokenB -> succeeds
    const releasedByB = await lockService.releaseLock('sku-1', tokenB!);
    expect(releasedByB).toBe(true);
    expect(redis.getRaw('lock:sku-1')).toBeUndefined();
  });

  it('throws ConflictException (409) when lock remains contended past maxRetries', async () => {
    const redis = new InMemoryRedisMock();
    const lockService = new RedisLockService(redis as any);

    const token = await lockService.acquireLock('hot-sku', { ttlMs: 5_000 });
    expect(typeof token).toBe('string');

    await expect(
      lockService.withLocks(['hot-sku'], async () => 'never', {
        ttlMs: 5_000,
        maxRetries: 2,
        baseRetryDelayMs: 5,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('falls back gracefully when Redis is disconnected', async () => {
    const redis = new InMemoryRedisMock();
    redis.status = 'reconnecting';
    const lockService = new RedisLockService(redis as any);

    const res = await lockService.withLocks(
      ['sku-1'],
      async () => 'db-guarded',
    );
    expect(res).toBe('db-guarded');
  });
});
