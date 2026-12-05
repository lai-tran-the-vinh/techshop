// redis/redis.module.ts
import { Module } from '@nestjs/common';
import { RedisProvider } from './redis.provider';
import { RedisLockService } from './redis-lock.service';
import { ConfigModule } from '@nestjs/config';

@Module({
  providers: [RedisProvider, RedisLockService],
  exports: [RedisProvider, RedisLockService],
  imports: [ConfigModule],
})
export class RedisModule {}
