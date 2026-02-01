import { Controller, Get } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { CacheService } from '../cache/cache.service'
import { RedisVerificationService } from '../cache/redis-verification.service'
import { Todo } from '../entities/todo.entity'

@Controller('health')
export class HealthController {
  constructor(
    @InjectRepository(Todo)
    private readonly todoRepository: Repository<Todo>,
    private readonly cacheService: CacheService,
    private readonly redisVerificationService: RedisVerificationService,
  ) {}

  @Get()
  async check() {
    const health = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        database: await this.checkDatabase(),
        cache: await this.checkCache(),
        redis: await this.checkRedisDirect(),
      },
    };

    // If any service is down, set overall status to error
    if (health.services.database.status !== 'ok' || 
        health.services.cache.status !== 'ok' || 
        health.services.redis.status !== 'ok') {
      health.status = 'error';
    }

    return health;
  }

  private async checkDatabase() {
    try {
      const startTime = Date.now();
      await this.todoRepository.query('SELECT 1');
      const responseTime = Date.now() - startTime;

      return {
        status: 'ok',
        responseTime: `${responseTime}ms`,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: 'error',
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  private async checkCache() {
    try {
      const startTime = Date.now();
      const testKey = 'health-check';
      const testValue = { timestamp: Date.now() };

      // Test cache write
      await this.cacheService.set(testKey, testValue, 10);

      // Test cache read
      const cachedValue = await this.cacheService.get<{ timestamp: number }>(testKey);

      // Clean up test key
      await this.cacheService.del(testKey);

      const responseTime = Date.now() - startTime;

      if (cachedValue && cachedValue.timestamp === testValue.timestamp) {
        return {
          status: 'ok',
          responseTime: `${responseTime}ms`,
          timestamp: new Date().toISOString(),
        };
      } else {
        return {
          status: 'error',
          error: 'Cache read/write test failed',
          timestamp: new Date().toISOString(),
        };
      }
    } catch (error) {
      return {
        status: 'error',
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  private async checkRedisDirect() {
    try {
      const isConnected = await this.redisVerificationService.verifyRedisConnection();
      
      if (isConnected) {
        return {
          status: 'ok',
          message: 'Redis connection verified',
          timestamp: new Date().toISOString(),
        };
      } else {
        return {
          status: 'error',
          error: 'Redis connection failed',
          timestamp: new Date().toISOString(),
        };
      }
    } catch (error) {
      return {
        status: 'error',
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get('redis-stats')
  async getRedisStats() {
    try {
      const stats = await this.redisVerificationService.getRedisStats();
      return {
        message: 'Redis statistics',
        stats,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get('cache-stats')
  async getCacheStats() {
    return {
      message: 'Cache statistics endpoint',
      note: 'Redis-specific stats would require additional Redis client configuration',
      availableOperations: [
        'Cache hit/miss logging is enabled',
        'Cache operations are logged in application logs',
        'Use /health endpoint for cache connectivity status',
        'Use /health/redis-stats for detailed Redis statistics',
      ],
    };
  }
}
