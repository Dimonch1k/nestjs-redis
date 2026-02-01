import { CACHE_MANAGER } from '@nestjs/cache-manager'
import { Inject, Injectable, Logger } from '@nestjs/common'
import type { Cache } from 'cache-manager'

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);

  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}

  async get<T>(key: string): Promise<T | undefined> {
    const startTime = Date.now();
    this.logger.log(`[CACHE DEBUG] Attempting to get key: ${key}`);
    
    try {
      const value = await this.cacheManager.get<T>(key);
      const duration = Date.now() - startTime;
      
      this.logger.log(`[CACHE DEBUG] Got value for key ${key}: ${value ? 'found' : 'not found'}`);
      
      if (value !== undefined && value !== null) {
        this.logger.log(`[CACHE HIT] Key: ${key}, Duration: ${duration}ms`);
        return value;
      } else {
        this.logger.log(`[CACHE MISS] Key: ${key}, Duration: ${duration}ms`);
        return undefined;
      }
    } catch (error) {
      this.logger.error(`[CACHE ERROR] Get key: ${key}, Error: ${error.message}`);
      return undefined;
    }
  }

  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    const startTime = Date.now();
    try {
      await this.cacheManager.set(key, value, ttl);
      const duration = Date.now() - startTime;
      this.logger.log(`[CACHE SET] Key: ${key}, TTL: ${ttl || 'default'}, Duration: ${duration}ms`);
    } catch (error) {
      this.logger.error(`[CACHE ERROR] Set key: ${key}, Error: ${error.message}`);
    }
  }

  async del(key: string): Promise<void> {
    const startTime = Date.now();
    try {
      await this.cacheManager.del(key);
      const duration = Date.now() - startTime;
      this.logger.log(`[CACHE DEL] Key: ${key}, Duration: ${duration}ms`);
    } catch (error) {
      this.logger.error(`[CACHE ERROR] Delete key: ${key}, Error: ${error.message}`);
    }
  }

  // Generate cache keys with consistent pattern
  generateKey(prefix: string, identifier: string | number): string {
    return `${prefix}:${identifier}`;
  }

  // Generate list cache key
  generateListKey(prefix: string, filters?: Record<string, any>): string {
    const filterString = filters ? JSON.stringify(filters) : '';
    const filterHash = filterString ? Buffer.from(filterString).toString('base64').slice(0, 8) : '';
    return `${prefix}:list${filterHash ? ':' + filterHash : ''}`;
  }
}
