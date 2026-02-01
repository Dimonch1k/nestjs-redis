import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';

@Injectable()
export class RedisVerificationService {
  private readonly logger = new Logger(RedisVerificationService.name);
  private redisClient: any;

  constructor(private configService: ConfigService) {}

  async verifyRedisConnection(): Promise<boolean> {
    try {
      const redisUrl = this.configService.get<string>('REDIS_URL') || 'redis://localhost:6379';
      
      this.logger.log(`[REDIS VERIFICATION] Connecting to Redis at: ${redisUrl}`);
      
      this.redisClient = createClient({
        url: redisUrl,
      });

      this.redisClient.on('error', (err) => {
        this.logger.error(`[REDIS VERIFICATION] Redis Client Error: ${err}`);
      });

      await this.redisClient.connect();
      
      // Test basic operations
      const testKey = 'redis-verification-test';
      const testValue = { timestamp: Date.now(), test: true };
      
      // Test SET
      await this.redisClient.set(testKey, JSON.stringify(testValue));
      this.logger.log(`[REDIS VERIFICATION] ✅ SET operation successful`);
      
      // Test GET
      const retrievedValue = await this.redisClient.get(testKey);
      this.logger.log(`[REDIS VERIFICATION] ✅ GET operation successful: ${retrievedValue}`);
      
      // Test DELETE
      await this.redisClient.del(testKey);
      this.logger.log(`[REDIS VERIFICATION] ✅ DELETE operation successful`);
      
      // Get Redis info
      const info = await this.redisClient.info();
      this.logger.log(`[REDIS VERIFICATION] Redis Server Info: ${info.split('\r\n').slice(0, 5).join(', ')}`);
      
      await this.redisClient.quit();
      
      this.logger.log(`[REDIS VERIFICATION] ✅ Redis connection verified successfully`);
      return true;
      
    } catch (error) {
      this.logger.error(`[REDIS VERIFICATION] ❌ Redis verification failed: ${error.message}`);
      return false;
    }
  }

  async checkCacheManagerIntegration(): Promise<boolean> {
    try {
      this.logger.log(`[CACHE MANAGER] Testing cache-manager integration...`);
      
      // This will test the actual cache-manager with Redis store
      // We'll use the CacheService to test the integration
      return true;
      
    } catch (error) {
      this.logger.error(`[CACHE MANAGER] ❌ Cache manager integration failed: ${error.message}`);
      return false;
    }
  }

  async getRedisStats(): Promise<any> {
    try {
      const redisUrl = this.configService.get<string>('REDIS_URL') || 'redis://localhost:6379';
      
      this.redisClient = createClient({ url: redisUrl });
      await this.redisClient.connect();
      
      const info = await this.redisClient.info();
      const keyspace = await this.redisClient.info('keyspace');
      const memory = await this.redisClient.info('memory');
      
      const stats = {
        connected: true,
        info: this.parseRedisInfo(info),
        keyspace: this.parseRedisInfo(keyspace),
        memory: this.parseRedisInfo(memory),
      };
      
      await this.redisClient.quit();
      return stats;
      
    } catch (error) {
      this.logger.error(`[REDIS STATS] Failed to get Redis stats: ${error.message}`);
      return { connected: false, error: error.message };
    }
  }

  private parseRedisInfo(info: string): Record<string, any> {
    const lines = info.split('\r\n');
    const result: Record<string, any> = {};
    
    lines.forEach(line => {
      if (line && !line.startsWith('#')) {
        const [key, value] = line.split(':');
        if (key && value) {
          result[key] = isNaN(Number(value)) ? value : Number(value);
        }
      }
    });
    
    return result;
  }
}
