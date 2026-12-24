import type { NestMiddleware } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';

interface RequestWithId extends IncomingMessage {
  requestId?: string;
}

/** Generates a safe request id for guards, filters, response headers, and logs. */
export class RequestIdMiddleware implements NestMiddleware {
  use(request: IncomingMessage, response: ServerResponse, next: () => void): void {
    const requestWithId = request as RequestWithId;
    const header = request.headers['x-request-id'];
    const supplied = Array.isArray(header) ? header[0] : header;
    const sanitized = typeof supplied === 'string'
      ? supplied.replace(/[\r\n\u0000-\u001f\u007f]/g, '').trim().slice(0, 128)
      : '';
    const requestId = sanitized || crypto.randomUUID();

    requestWithId.requestId = requestId;
    request.headers['x-request-id'] = requestId;
    response.setHeader('X-Request-ID', requestId);
    next();
  }
}
