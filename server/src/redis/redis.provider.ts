// redis/redis.provider.ts
import Redis from 'ioredis';
import { Logger, Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const RedisProvider: Provider = {
  provide: 'REDIS_CLIENT',
  useFactory: (configService: ConfigService) => {
    const logger = new Logger('RedisProvider');
    const host = configService.get<string>('REDIS_HOST') || '127.0.0.1';
    const port = Number(configService.get<string>('REDIS_PORT')) || 6379;
    const username = configService.get<string>('REDIS_USERNAME') || undefined;
    const password = configService.get<string>('REDIS_PASSWORD') || undefined;

    const client = new Redis({
      host,
      port,
      username,
      password,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy(times) {
        // Thử kết nối lại giãn cách dần (tối đa 30 giây), tránh spam log liên tục
        if (times > 5) {
          logger.warn(
            `Không thể kết nối Redis (${host}:${port}) sau ${times - 1} lần thử. Hệ thống sẽ tạm chạy ở chế độ fallback (MongoDB atomic vẫn hoạt động bình thường).`,
          );
          return null; // dừng tự retry liên tục; sẽ tự nối lại khi khởi động lại hoặc đổi .env
        }
        return Math.min(times * 1000, 5000);
      },
    });

    let lastErrorMessage = '';
    client.on('error', (err) => {
      if (err.message !== lastErrorMessage) {
        lastErrorMessage = err.message;
        logger.warn(`Redis connection error (${host}:${port}): ${err.message}`);
      }
    });

    client.on('ready', () => {
      lastErrorMessage = '';
      logger.log(`Redis connected (${host}:${port})`);
    });

    return client;
  },
  inject: [ConfigService],
};
