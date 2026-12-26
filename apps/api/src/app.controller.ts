import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Optional,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { PingResponseSchema, type PingResponse } from '@creditcompass/contracts';
import { INDIA_DEFAULTS, SCORE_RANGE } from '@creditcompass/domain';
import { AdminGuard } from './auth/admin.guard.js';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { DatabaseService } from './db/database.service.js';
import { MetricsService } from './common/metrics.service.js';

const ClientErrorEventSchema = z.object({
  source: z.enum(['web', 'mobile']),
  eventCode: z.enum(['route_boundary', 'global_boundary', 'runtime', 'unhandled_rejection']),
}).strict();

@Controller()
export class AppController {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Optional() @Inject(MetricsService) private readonly metrics?: MetricsService,
  ) {}

  /** Process liveness: deliberately independent of DB, AI, and notification state. */
  @Get('healthz')
  health() {
    return { status: 'ok', service: 'creditcompass-api' };
  }

  /** DB readiness only. AI/provider failures never make this probe unhealthy. */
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

  /** Public, rate-limited intake accepts only fixed codes; it never receives error content. */
  @Post('api/v1/client-errors')
  reportClientError(@Body() body: unknown): { accepted: boolean } {
    const parsed = ClientErrorEventSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_CLIENT_ERROR_EVENT',
        message: 'Client error event is invalid',
      });
    }
    return { accepted: this.metrics?.recordClientError(parsed.data.source, parsed.data.eventCode) ?? false };
  }

  /** Temporary Sentry verification endpoint (removed after confirming delivery). */
  @Get('api/v1/sentry-test-error')
  sentryTestError(): never {
    throw new Error(`Sentry test error creditcompass-api ${Date.now()}`);
  }

  /** Operational counters are limited to verified administrators and contain no event payloads. */
  @Get('api/v1/ops/observability')
  @UseGuards(JwtAuthGuard, AdminGuard)
  getObservabilitySummary() {
    return this.metrics?.snapshot() ?? { status: 'unavailable' };
  }
}
