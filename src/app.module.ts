import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { RedisCacheModule } from './cache/cache.module'
import { Todo } from './entities/todo.entity'
import { TodoModule } from './todo/todo.module'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env.local',
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        const databaseUrl =
          process.env.DATABASE_URL ||
          'postgresql://postgres:postgres@localhost:5432/typeorm-todo';
        const url = new URL(databaseUrl);
        console.log(`[DB] Connecting to PostgreSQL at ${url.hostname}:${url.port}/${url.pathname.substring(1)}`);
        
        return {
          type: 'postgres',
          host: url.hostname,
          port: parseInt(url.port) || 5432,
          username: url.username,
          password: url.password,
          database: url.pathname.substring(1),
          entities: [Todo],
          synchronize: true,
          logging: true, // Enable SQL logging
        };
      },
    }),
    RedisCacheModule,
    TodoModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
