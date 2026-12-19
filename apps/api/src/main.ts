import 'reflect-metadata';
import path from 'node:path';
import dotenv from 'dotenv';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { loadAndValidateEnv } from './config/env.js';

// Load apps/api/.env if present without overriding already-set process.env values.
dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

async function bootstrap() {
  const env = loadAndValidateEnv();
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.register(env),
    new FastifyAdapter(),
  );

  app.enableCors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
  });
  app.enableShutdownHooks();

  await app.listen(env.PORT, env.HOST);
  console.log(`CreditCompass API listening on http://${env.HOST}:${env.PORT}`);
}

bootstrap().catch((err) => {
  console.error('Failed to start CreditCompass API:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
