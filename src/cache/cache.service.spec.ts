import { CACHE_MANAGER } from '@nestjs/cache-manager'
import { Test, TestingModule } from '@nestjs/testing'
import { Cache } from 'cache-manager'

import { CacheService } from './cache.service'

describe('CacheService', () => {
  let service: CacheService;
  let cacheManager: jest.Mocked<Cache>;

  beforeEach(async () => {
    const mockCacheManager = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheService,
        {
          provide: CACHE_MANAGER,
          useValue: mockCacheManager,
        },
      ],
    }).compile();

    service = module.get<CacheService>(CacheService);
    cacheManager = module.get(CACHE_MANAGER) as jest.Mocked<Cache>;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('get', () => {
    it('should return cached value on cache hit', async () => {
      const key = 'test-key';
      const value = { data: 'test' };

      cacheManager.get.mockResolvedValue(value);

      const result = await service.get(key);

      expect(cacheManager.get).toHaveBeenCalledWith(key);
      expect(result).toEqual(value);
    });

    it('should return undefined on cache miss', async () => {
      const key = 'test-key';

      cacheManager.get.mockResolvedValue(undefined);

      const result = await service.get(key);

      expect(cacheManager.get).toHaveBeenCalledWith(key);
      expect(result).toBeUndefined();
    });

    it('should handle cache errors gracefully', async () => {
      const key = 'test-key';
      const error = new Error('Cache error');

      cacheManager.get.mockRejectedValue(error);

      const result = await service.get(key);

      expect(cacheManager.get).toHaveBeenCalledWith(key);
      expect(result).toBeUndefined();
    });
  });

  describe('set', () => {
    it('should set cache value', async () => {
      const key = 'test-key';
      const value = { data: 'test' };
      const ttl = 300;

      cacheManager.set.mockResolvedValue(true);

      await service.set(key, value, ttl);

      expect(cacheManager.set).toHaveBeenCalledWith(key, value, ttl);
    });

    it('should set cache value without TTL', async () => {
      const key = 'test-key';
      const value = { data: 'test' };

      cacheManager.set.mockResolvedValue(true);

      await service.set(key, value);

      expect(cacheManager.set).toHaveBeenCalledWith(key, value, undefined);
    });

    it('should handle cache errors gracefully', async () => {
      const key = 'test-key';
      const value = { data: 'test' };
      const error = new Error('Cache error');

      cacheManager.set.mockRejectedValue(error);

      await service.set(key, value);

      expect(cacheManager.set).toHaveBeenCalledWith(key, value, undefined);
    });
  });

  describe('del', () => {
    it('should delete cache key', async () => {
      const key = 'test-key';

      cacheManager.del.mockResolvedValue(true);

      await service.del(key);

      expect(cacheManager.del).toHaveBeenCalledWith(key);
    });

    it('should handle cache errors gracefully', async () => {
      const key = 'test-key';
      const error = new Error('Cache error');

      cacheManager.del.mockRejectedValue(error);

      await service.del(key);

      expect(cacheManager.del).toHaveBeenCalledWith(key);
    });
  });

  describe('generateKey', () => {
    it('should generate key with prefix and identifier', () => {
      const prefix = 'todo';
      const identifier = 123;

      const result = service.generateKey(prefix, identifier);

      expect(result).toBe('todo:123');
    });

    it('should generate key with string identifier', () => {
      const prefix = 'todo';
      const identifier = 'abc';

      const result = service.generateKey(prefix, identifier);

      expect(result).toBe('todo:abc');
    });
  });

  describe('generateListKey', () => {
    it('should generate list key without filters', () => {
      const prefix = 'todo';

      const result = service.generateListKey(prefix);

      expect(result).toBe('todo:list');
    });

    it('should generate list key with filters', () => {
      const prefix = 'todo';
      const filters = { completed: true };

      const result = service.generateListKey(prefix, filters);

      expect(result).toMatch(/^todo:list:[a-zA-Z0-9+/]+={0,2}$/);
    });
  });
});
