import { Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'

import { CacheService } from '../cache/cache.service'
import { Todo } from '../entities/todo.entity'
import { CreateTodoDto } from './dto/create-todo.dto'
import { UpdateTodoDto } from './dto/update-todo.dto'

@Injectable()
export class TodoService {
  private readonly logger = new Logger(TodoService.name);
  private readonly CACHE_PREFIX = 'todo';

  constructor(
    @InjectRepository(Todo)
    private readonly todoRepository: Repository<Todo>,
    private readonly cacheService: CacheService,
  ) {}

  async findAll(): Promise<Todo[]> {
    const cacheKey = this.cacheService.generateListKey(this.CACHE_PREFIX);

    // Try to get from cache first
    const cachedTodos = await this.cacheService.get<Todo[]>(cacheKey);
    if (cachedTodos) {
      return cachedTodos;
    }

    // Cache miss - fetch from database
    this.logger.log(`[DB] Fetching all todos from database`);
    const todos = await this.todoRepository.find();
    
    // Cache the result
    await this.cacheService.set(cacheKey, todos, 300); // 5 minutes TTL
    
    return todos;
  }

  async findOne(id: number): Promise<Todo | null> {
    const cacheKey = this.cacheService.generateKey(this.CACHE_PREFIX, id);
    
    // Try to get from cache first
    const cachedTodo = await this.cacheService.get<Todo>(cacheKey);
    if (cachedTodo) {
      return cachedTodo;
    }

    // Cache miss - fetch from database
    this.logger.log(`[DB] Fetching todo with id ${id} from database`);
    const todo = await this.todoRepository.findOne({ where: { id } });
    
    if (todo) {
      // Cache the result
      await this.cacheService.set(cacheKey, todo, 600); // 10 minutes TTL
    }
    
    return todo;
  }

  async create(createTodoDto: CreateTodoDto): Promise<Todo> {
    this.logger.log(`[DB] Creating new todo: ${createTodoDto.title}`);
    
    const todo = this.todoRepository.create(createTodoDto);
    const savedTodo = await this.todoRepository.save(todo);
    
    // Invalidate list cache since we added a new item
    await this.invalidateListCache();
    
    // Cache the new item
    const cacheKey = this.cacheService.generateKey(this.CACHE_PREFIX, savedTodo.id);
    await this.cacheService.set(cacheKey, savedTodo, 600);
    
    return savedTodo;
  }

  async update(id: number, updateTodoDto: UpdateTodoDto): Promise<Todo | null> {
    this.logger.log(`[DB] Updating todo with id ${id}`);
    
    // Update in database
    const updateResult = await this.todoRepository.update(id, updateTodoDto);
    
    if (updateResult.affected === 0) {
      return null;
    }
    
    // Invalidate caches
    await this.invalidateListCache();
    await this.invalidateItemCache(id);
    
    // Fetch and return updated item
    return await this.findOne(id);
  }

  async remove(id: number): Promise<Todo | null> {
    this.logger.log(`[DB] Deleting todo with id ${id}`);
    
    const todo = await this.findOne(id);
    if (!todo) {
      return null;
    }
    
    await this.todoRepository.remove(todo);
    
    // Invalidate caches
    await this.invalidateListCache();
    await this.invalidateItemCache(id);
    
    return todo;
  }

  private async invalidateListCache(): Promise<void> {
    const listCacheKey = this.cacheService.generateListKey(this.CACHE_PREFIX);
    await this.cacheService.del(listCacheKey);
    this.logger.log(`[CACHE] Invalidated list cache: ${listCacheKey}`);
  }

  private async invalidateItemCache(id: number): Promise<void> {
    const itemCacheKey = this.cacheService.generateKey(this.CACHE_PREFIX, id);
    await this.cacheService.del(itemCacheKey);
    this.logger.log(`[CACHE] Invalidated item cache: ${itemCacheKey}`);
  }
}
