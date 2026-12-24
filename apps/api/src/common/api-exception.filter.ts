import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { ApiError } from '@creditcompass/contracts';

interface RequestWithId extends FastifyRequest {
  requestId?: string;
}

const STATUS_MESSAGES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'The request could not be processed.',
  [HttpStatus.UNAUTHORIZED]: 'Authentication is required.',
  [HttpStatus.FORBIDDEN]: 'The request is not permitted.',
  [HttpStatus.NOT_FOUND]: 'The requested resource was not found.',
  [HttpStatus.CONFLICT]: 'The request conflicts with the current resource state.',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Too many requests. Please retry later.',
};

function safeText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  let message = value
    .replace(/[\r\n\u0000-\u001f\u007f]/g, ' ')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted]')
    .replace(/(?:\+?\d[\d ()-]{8,}\d)/g, '[redacted]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/\s+/g, ' ')
    .trim();
  if (/\b(select|insert|update|delete|alter|drop|truncate)\b|\bat\s+.+:\d+:\d+/i.test(message)) {
    return undefined;
  }
  if (message.length > 240) message = `${message.slice(0, 237)}...`;
  return message || undefined;
}

/** Single safe API error response; never serializes exceptions or raw driver data. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<RequestWithId>();
    const reply = ctx.getResponse<FastifyReply>();
    const headerId = request.headers['x-request-id'];
    const rawRequestId = request.requestId ?? (typeof headerId === 'string' ? headerId : undefined);
    const requestId = rawRequestId
      ?.replace(/[\r\n\u0000-\u001f\u007f]/g, '')
      .trim()
      .slice(0, 128) || 'unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'Unexpected server error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const payload = exception.getResponse();
      const record = typeof payload === 'object' && payload !== null
        ? payload as Record<string, unknown>
        : undefined;
      const nested = record?.error && typeof record.error === 'object'
        ? record.error as Record<string, unknown>
        : record;

      if (status < HttpStatus.INTERNAL_SERVER_ERROR) {
        code = typeof nested?.code === 'string' && /^[A-Z0-9_]{1,80}$/.test(nested.code)
          ? nested.code
          : 'HTTP_ERROR';
        message = safeText(nested?.message) ?? STATUS_MESSAGES[status] ?? 'The request failed.';
      }
    }

    const body: ApiError = { error: { code, message, requestId } };
    reply.status(status).header('X-Request-ID', requestId).send(body);
  }
}
