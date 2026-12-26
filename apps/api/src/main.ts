// Import Sentry instrumentation first, before any other modules.
import './instrument.js';
import 'reflect-metadata';
import path from 'node:path';
import dotenv from 'dotenv';
import * as Sentry from '@sentry/nestjs';
import { HttpException, type ArgumentsHost, type LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { loadAndValidateEnv, type AppEnv } from './config/env.js';
import { ApiExceptionFilter } from './common/api-exception.filter.js';

const NEST_LOG_LEVELS: Record<AppEnv['LOG_LEVEL'], LogLevel[]> = {
  error: ['error'],
  warn: ['error', 'warn'],
  log: ['error', 'warn', 'log'],
  debug: ['error', 'warn', 'log', 'debug'],
  verbose: ['error', 'warn', 'log', 'debug', 'verbose'],
};

// Load apps/api/.env if present without overriding already-set process.env values.
dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

async function bootstrap() {
  const env = loadAndValidateEnv();
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.register(env),
    new FastifyAdapter(),
    { logger: NEST_LOG_LEVELS[env.LOG_LEVEL] },
  );

  const origins = (env.CORS_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origins.length > 0 ? origins : ['http://localhost:3000', 'http://127.0.0.1:3000'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
    exposedHeaders: ['X-Request-ID'],
  });
  const apiExceptionFilter = app.get(ApiExceptionFilter);
  // Preserve the API's safe error response contract while reporting unexpected/5xx
  // failures to Sentry; expected 4xx client errors are not sent as issues.
  app.useGlobalFilters({
    catch(exception: unknown, host: ArgumentsHost) {
      const status =
        exception instanceof HttpException ? exception.getStatus() : 500;
      if (status >= 500) {
        Sentry.captureException(exception);
      }
      apiExceptionFilter.catch(exception, host);
    },
  });
  app.enableShutdownHooks();

  await app.listen(env.PORT, env.HOST);
  console.log(`CreditCompass API listening on http://${env.HOST}:${env.PORT}`);
}

bootstrap().catch((err) => {
  console.error('Failed to start CreditCompass API:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
