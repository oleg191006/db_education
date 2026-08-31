import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { env } from './config/env';
import { DatabaseExceptionFilter } from './database/database-exception.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.useGlobalFilters(new DatabaseExceptionFilter());

  // Фронтенд ходить з іншого порту dev-сервера Vite.
  app.enableCors({ origin: true });

  // Без цього onModuleDestroy не викликається і пул не закривається:
  // при перезапуску в базі лишаються висіти зʼєднання.
  app.enableShutdownHooks();

  await app.listen(env.API_PORT);

  new Logger('bootstrap').log(
    `Ticketa API слухає http://localhost:${env.API_PORT}/api (${env.NODE_ENV})`,
  );
}

void bootstrap();
