import { Test, TestingModule } from '@nestjs/testing'
import { getRepositoryToken } from '@nestjs/typeorm'
import { Repository } from 'typeorm'

import { CacheService } from '../cache/cache.service'
import { Todo } from '../entities/todo.entity'
import { CreateTodoDto } from './dto/create-todo.dto'
import { UpdateTodoDto } from './dto/update-todo.dto'
import { TodoService } from './todo.service'

describe('TodoService', () => {
  let service: TodoService;
  let todoRepository: jest.Mocked<Repository<Todo>>;
  let cacheService: jest.Mocked<CacheService>;

  const mockTodo: Todo = {
    id: 1,
    title: 'Test Todo',
    description: 'Test Description',
    completed: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockTodoRepository = {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const mockCacheService = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      generateKey: jest.fn(),
      generateListKey: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TodoService,
        {
          provide: getRepositoryToken(Todo),
          useValue: mockTodoRepository,
        },
        {
          provide: CacheService,
          useValue: mockCacheService,
        },
      ],
    }).compile();

    service = module.get<TodoService>(TodoService);
    todoRepository = module.get(getRepositoryToken(Todo)) as jest.Mocked<Repository<Todo>>;
    cacheService = module.get(CacheService) as jest.Mocked<CacheService>;

    // Setup default mock returns
    cacheService.generateKey.mockImplementation((prefix, id) => `${prefix}:${id}`);
    cacheService.generateListKey.mockImplementation((prefix) => `${prefix}:list`);
    cacheService.get.mockResolvedValue(undefined);
    cacheService.set.mockResolvedValue();
    cacheService.del.mockResolvedValue();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return cached todos on cache hit', async () => {
      const cachedTodos = [mockTodo];
      cacheService.get.mockResolvedValue(cachedTodos);

      const result = await service.findAll();

      expect(cacheService.generateListKey).toHaveBeenCalledWith('todo');
      expect(cacheService.get).toHaveBeenCalledWith('todo:list');
      expect(todoRepository.find).not.toHaveBeenCalled();
      expect(result).toEqual(cachedTodos);
    });

    it('should fetch from database on cache miss and cache result', async () => {
      const todos = [mockTodo];
      todoRepository.find.mockResolvedValue(todos);
      cacheService.get.mockResolvedValue(undefined);

      const result = await service.findAll();

      expect(cacheService.generateListKey).toHaveBeenCalledWith('todo');
      expect(cacheService.get).toHaveBeenCalledWith('todo:list');
      expect(todoRepository.find).toHaveBeenCalled();
      expect(cacheService.set).toHaveBeenCalledWith('todo:list', todos, 300);
      expect(result).toEqual(todos);
    });
  });

  describe('findOne', () => {
    it('should return cached todo on cache hit', async () => {
      cacheService.get.mockResolvedValue(mockTodo);

      const result = await service.findOne(1);

      expect(cacheService.generateKey).toHaveBeenCalledWith('todo', 1);
      expect(cacheService.get).toHaveBeenCalledWith('todo:1');
      expect(todoRepository.findOne).not.toHaveBeenCalled();
      expect(result).toEqual(mockTodo);
    });

    it('should fetch from database on cache miss and cache result', async () => {
      todoRepository.findOne.mockResolvedValue(mockTodo);
      cacheService.get.mockResolvedValue(undefined);

      const result = await service.findOne(1);

      expect(cacheService.generateKey).toHaveBeenCalledWith('todo', 1);
      expect(cacheService.get).toHaveBeenCalledWith('todo:1');
      expect(todoRepository.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(cacheService.set).toHaveBeenCalledWith('todo:1', mockTodo, 600);
      expect(result).toEqual(mockTodo);
    });

    it('should not cache null result', async () => {
      todoRepository.findOne.mockResolvedValue(null);
      cacheService.get.mockResolvedValue(undefined);

      const result = await service.findOne(1);

      expect(todoRepository.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(cacheService.set).not.toHaveBeenCalled();
      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create todo and invalidate caches', async () => {
      const createDto: CreateTodoDto = { title: 'New Todo' };
      todoRepository.create.mockReturnValue(mockTodo);
      todoRepository.save.mockResolvedValue(mockTodo);

      const result = await service.create(createDto);

      expect(todoRepository.create).toHaveBeenCalledWith(createDto);
      expect(todoRepository.save).toHaveBeenCalledWith(mockTodo);
      expect(cacheService.del).toHaveBeenCalledWith('todo:list');
      expect(cacheService.set).toHaveBeenCalledWith('todo:1', mockTodo, 600);
      expect(result).toEqual(mockTodo);
    });
  });

  describe('update', () => {
    it('should update todo and invalidate caches', async () => {
      const updateDto: UpdateTodoDto = { title: 'Updated Todo' };
      todoRepository.update.mockResolvedValue({ affected: 1, raw: {}, generatedMaps: [] });
      todoRepository.findOne.mockResolvedValue(mockTodo);
      cacheService.get.mockResolvedValue(undefined); // For the findOne call

      const result = await service.update(1, updateDto);

      expect(todoRepository.update).toHaveBeenCalledWith(1, updateDto);
      expect(cacheService.del).toHaveBeenCalledWith('todo:list');
      expect(cacheService.del).toHaveBeenCalledWith('todo:1');
      expect(result).toEqual(mockTodo);
    });

    it('should return null if todo not found', async () => {
      const updateDto: UpdateTodoDto = { title: 'Updated Todo' };
      todoRepository.update.mockResolvedValue({ affected: 0, raw: {}, generatedMaps: [] });

      const result = await service.update(1, updateDto);

      expect(todoRepository.update).toHaveBeenCalledWith(1, updateDto);
      expect(cacheService.del).not.toHaveBeenCalled();
      expect(result).toBeNull();
    });
  });

  describe('remove', () => {
    it('should remove todo and invalidate caches', async () => {
      todoRepository.findOne.mockResolvedValue(mockTodo);
      todoRepository.remove.mockResolvedValue(mockTodo);
      cacheService.get.mockResolvedValue(undefined); // For the findOne call

      const result = await service.remove(1);

      expect(todoRepository.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(todoRepository.remove).toHaveBeenCalledWith(mockTodo);
      expect(cacheService.del).toHaveBeenCalledWith('todo:list');
      expect(cacheService.del).toHaveBeenCalledWith('todo:1');
      expect(result).toEqual(mockTodo);
    });

    it('should return null if todo not found', async () => {
      todoRepository.findOne.mockResolvedValue(null);

      const result = await service.remove(1);

      expect(todoRepository.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(todoRepository.remove).not.toHaveBeenCalled();
      expect(cacheService.del).not.toHaveBeenCalled();
      expect(result).toBeNull();
    });
  });
});
