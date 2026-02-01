# Redis Caching Implementation

This document provides a comprehensive overview of the Redis caching implementation for the NestJS Todo application.

## Architecture Overview

### Caching Strategy
- **Read-Through Caching**: Cache is populated on first read (cache miss)
- **Write-Through Caching**: Cache is updated on write operations
- **Cache Invalidation**: Relevant cache entries are invalidated on data changes

### Cache Key Patterns
- **List Cache**: `todo:list` - Contains all todos
- **Item Cache**: `todo:{id}` - Contains individual todo by ID
- **Health Check**: `health-check` - Used for cache connectivity tests

### TTL (Time To Live) Settings
- **List Cache**: 5 minutes (300 seconds)
- **Item Cache**: 10 minutes (600 seconds)
- **Health Check**: 10 seconds

## Implementation Details

### 1. Cache Module (`src/cache/cache.module.ts`)
- Global Redis cache configuration
- Environment-based Redis connection
- Async factory pattern for configuration

### 2. Cache Service (`src/cache/cache.service.ts`)
- Wrapper around NestJS cache manager
- Comprehensive logging for cache operations
- Performance monitoring (hit/miss timing)
- Error handling and graceful degradation
- Key generation utilities

### 3. Enhanced Todo Service (`src/todo/todo.service.ts`)
- Cache-first approach for read operations
- Automatic cache population on database queries
- Cache invalidation on write operations
- Detailed logging for debugging

### 4. Health Monitoring (`src/health/health.controller.ts`)
- Database connectivity check
- Cache connectivity check
- Response time monitoring
- Service health aggregation

## Database Migration & Setup

### TypeORM Configuration
```typescript
{
  type: 'postgres',
  host: url.hostname,
  port: parseInt(url.port) || 5432,
  username: url.username,
  password: url.password,
  database: url.pathname.substring(1),
  entities: [Todo],
  synchronize: true,        // Auto-migration for development
  logging: true,            // SQL query logging
}
```

### Entity Definition
The `Todo` entity includes:
- Auto-incrementing primary key
- Title (varchar, required)
- Description (text, optional)
- Completed status (boolean, default false)
- Timestamps (created_at, updated_at)

## Caching Implementation by Method

### findAll() - List Caching
```typescript
async findAll(): Promise<Todo[]> {
  const cacheKey = this.cacheService.generateListKey(this.CACHE_PREFIX);
  
  // Try cache first
  const cachedTodos = await this.cacheService.get<Todo[]>(cacheKey);
  if (cachedTodos) {
    return cachedTodos; // Cache hit
  }

  // Cache miss - fetch from database
  const todos = await this.todoRepository.find();
  
  // Cache the result
  await this.cacheService.set(cacheKey, todos, 300);
  return todos;
}
```

### findOne() - Item Caching
```typescript
async findOne(id: number): Promise<Todo | null> {
  const cacheKey = this.cacheService.generateKey(this.CACHE_PREFIX, id);
  
  // Try cache first
  const cachedTodo = await this.cacheService.get<Todo>(cacheKey);
  if (cachedTodo) {
    return cachedTodo; // Cache hit
  }

  // Cache miss - fetch from database
  const todo = await this.todoRepository.findOne({ where: { id } });
  
  if (todo) {
    // Cache the result
    await this.cacheService.set(cacheKey, todo, 600);
  }
  
  return todo;
}
```

### create() - Write-Through Caching
```typescript
async create(createTodoDto: CreateTodoDto): Promise<Todo> {
  // Save to database
  const todo = this.todoRepository.create(createTodoDto);
  const savedTodo = await this.todoRepository.save(todo);
  
  // Invalidate list cache (new item added)
  await this.invalidateListCache();
  
  // Cache the new item
  const cacheKey = this.cacheService.generateKey(this.CACHE_PREFIX, savedTodo.id);
  await this.cacheService.set(cacheKey, savedTodo, 600);
  
  return savedTodo;
}
```

### update() - Cache Invalidation
```typescript
async update(id: number, updateTodoDto: UpdateTodoDto): Promise<Todo | null> {
  // Update in database
  const updateResult = await this.todoRepository.update(id, updateTodoDto);
  
  if (updateResult.affected === 0) {
    return null;
  }
  
  // Invalidate caches
  await this.invalidateListCache();
  await this.invalidateItemCache(id);
  
  // Fetch and return updated item (will be cached)
  return await this.findOne(id);
}
```

## Logging & Monitoring

### Cache Operation Logs
```
[CACHE] Initializing Redis cache with URL: redis://localhost:6379, TTL: 300s
[CACHE MISS] Key: todo:list, Duration: 2ms
[CACHE HIT] Key: todo:list, Duration: 1ms
[CACHE SET] Key: todo:1, TTL: 600, Duration: 1ms
[CACHE DEL] Key: todo:list, Duration: 1ms
[CACHE] Invalidated list cache: todo:list
```

### Database Operation Logs
```
[DB] Connecting to PostgreSQL at localhost:5432/nestjs-redis
[DB] Fetching all todos from database
[DB] Fetching todo with id 1 from database
[DB] Creating new todo: Test Todo
[DB] Updating todo with id 1
[DB] Deleting todo with id 1
```

### SQL Query Logs (TypeORM)
```
query: SELECT * FROM "todos"
query: SELECT * FROM "todos" WHERE "id" = $1
query: INSERT INTO "todos"("title", "description", "completed") VALUES ($1, $2, $3) RETURNING "id"
query: UPDATE "todos" SET "title" = $1 WHERE "id" = $2
query: DELETE FROM "todos" WHERE "id" = $1
```

## Testing Strategy

### Unit Tests
- **Cache Service Tests**: Mock cache manager, test all operations
- **Todo Service Tests**: Mock repository and cache service, test caching logic

### Integration Tests
- **Cache Hit/Miss**: Verify cache behavior
- **Cache Invalidation**: Verify proper cache clearing
- **Error Handling**: Test graceful degradation

### Performance Tests
- **Response Time**: Compare cached vs non-cached requests
- **Database Load**: Measure reduction in database queries
- **Concurrent Requests**: Test cache performance under load

## Environment Configuration

### Required Environment Variables
```bash
# Database connection
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/nestjs-redis

# Redis connection  
REDIS_URL=redis://localhost:6379

# Cache TTL (seconds)
CACHE_TTL=300
```

### Development Setup
```bash
# Copy environment template
cp .env.example .env.local

# Install dependencies
npm install

# Start Redis server
redis-server

# Start application
npm run start:dev
```

## Performance Benefits

### Expected Improvements
- **Response Time**: 80-95% faster for cached requests
- **Database Load**: 70-90% reduction for cached operations
- **Concurrent Users**: Better handling of simultaneous requests
- **Scalability**: Reduced database bottleneck

### Metrics to Monitor
- **Cache Hit Ratio**: Target >80% for frequently accessed data
- **Average Response Time**: <10ms for cached requests
- **Database Query Count**: Should decrease significantly
- **Memory Usage**: Monitor Redis memory consumption

## Troubleshooting

### Common Issues
1. **Redis Connection Failed**
   - Check Redis server status
   - Verify REDIS_URL configuration
   - Check network connectivity

2. **Cache Not Working**
   - Verify Redis is accessible
   - Check cache initialization logs
   - Validate cache key generation

3. **Stale Cache Data**
   - Review TTL settings
   - Check cache invalidation logic
   - Verify write-through caching

### Debug Commands
```bash
# Redis CLI commands
redis-cli ping                    # Check connectivity
redis-cli keys "*"                # List all keys
redis-cli get "todo:list"        # Get specific key
redis-cli flushall               # Clear all cache
redis-cli monitor               # Watch operations

# Application logs
npm run start:dev                # Watch for cache logs
```

## Best Practices

### Cache Design
- Use appropriate TTL values
- Implement proper cache invalidation
- Monitor cache hit ratios
- Handle cache failures gracefully

### Performance Optimization
- Cache frequently accessed data
- Use cache warming strategies
- Implement cache hierarchies if needed
- Monitor memory usage

### Error Handling
- Graceful degradation when Redis is unavailable
- Fallback to database queries
- Comprehensive error logging
- Circuit breaker patterns for external dependencies

## Future Enhancements

### Advanced Caching Features
- Cache warming on application startup
- Multi-level caching (memory + Redis)
- Cache partitioning by user/tenant
- Intelligent cache preloading

### Monitoring & Analytics
- Real-time cache metrics dashboard
- Performance analytics and alerts
- Cache optimization recommendations
- Automated cache tuning

### Scalability Improvements
- Redis clustering for high availability
- Cache replication across regions
- Load balancing for cache servers
- Automatic cache scaling
