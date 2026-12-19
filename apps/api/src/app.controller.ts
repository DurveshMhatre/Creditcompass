import { Controller, Get, Inject, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { PingResponseSchema, type PingResponse } from '@creditcompass/contracts';
import { INDIA_DEFAULTS, SCORE_RANGE } from '@creditcompass/domain';
import { DatabaseService } from './db/database.service.js';

@Controller()
export class AppController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  /**
   * Process liveness probe — returns 200 if the NestJS process is running.
   */
  @Get('healthz')
  health() {
    return { status: 'ok', service: 'creditcompass-api' };
  }

  /**
   * Database readiness probe — runs SELECT 1 under the restricted app role.
   * Returns 503 when PostgreSQL is unavailable so orchestrators never see a false positive.
   */
  @Get('healthz/ready')
  async readiness(@Res() reply: FastifyReply) {
    const database = await this.database.checkReadiness();
    const statusCode = database === 'ready' ? 200 : 503;
    return reply.status(statusCode).send({
      status: database === 'ready' ? 'ok' : 'degraded',
      service: 'creditcompass-api',
      database,
    });
  }

  @Get('api/v1/ping')
  async ping(): Promise<PingResponse> {
    const database = await this.database.checkReadiness();
    return PingResponseSchema.parse({
      status: 'ok',
      service: 'creditcompass-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
      database,
      scoreRange: {
        min: SCORE_RANGE.min,
        max: SCORE_RANGE.max,
      },
      defaults: {
        country: INDIA_DEFAULTS.country,
        currency: INDIA_DEFAULTS.currency,
        locale: INDIA_DEFAULTS.locale,
        timezone: INDIA_DEFAULTS.timezone,
      },
    });
  }
}
