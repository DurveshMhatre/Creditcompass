import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { catchError, tap, throwError } from 'rxjs';
import { RedactedLogger } from './logger.service.js';

interface RequestWithId extends FastifyRequest {
  requestId?: string;
}

/** Structured request telemetry; never logs raw URLs, bodies, headers, or errors. */
@Injectable()
export class RequestLogInterceptor implements NestInterceptor {
  constructor(@Inject(RedactedLogger) private readonly logger: RedactedLogger) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    if (context.getType() !== 'http') return next.handle();

    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const reply = http.getResponse<FastifyReply>();
    const startedAt = Date.now();
    const method = /^[A-Z]{3,10}$/.test(request.method) ? request.method : 'UNKNOWN';
    const routeCandidate = request.routeOptions?.url;
    const route = typeof routeCandidate === 'string' && routeCandidate.startsWith('/') && routeCandidate.length <= 160
      ? routeCandidate
      : 'unmatched';
    const headerRequestId = request.headers['x-request-id'];
    const suppliedId = request.requestId ?? (typeof headerRequestId === 'string' ? headerRequestId : undefined);
    const requestId = typeof suppliedId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(suppliedId)
      ? suppliedId
      : 'untrusted';

    const logCompletion = (status: number): void => {
      this.logger.log('HTTP request completed', {
        method,
        route,
        status: Number.isInteger(status) && status >= 100 && status <= 599 ? status : 500,
        durationMs: Math.max(0, Date.now() - startedAt),
        requestId,
      });
    };

    return next.handle().pipe(
      tap({
        next: () => logCompletion(reply.statusCode),
      }),
      catchError((error: unknown) => {
        const status = error instanceof HttpException ? error.getStatus() : 500;
        logCompletion(status);
        return throwError(() => error);
      }),
    );
  }
}
