import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { CacheService } from '../cache/cache.service'
import { RedisVerificationService } from '../cache/redis-verification.service'
import { Todo } from '../entities/todo.entity'
import { HealthController } from '../health/health.controller'
import { TodoController } from './todo.controller'
import { TodoService } from './todo.service'

@Module({
  imports: [TypeOrmModule.forFeature([Todo])],
  controllers: [TodoController, HealthController],
  providers: [TodoService, CacheService, RedisVerificationService],
})
export class TodoModule {}
