import crypto from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { JwtService, type AuthUser } from './jwt.service.js';

export interface AuthenticatedFastifyRequest extends FastifyRequest {
  authUser?: AuthUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(JwtService) private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    const requestId =
      typeof request.headers['x-request-id'] === 'string'
        ? request.headers['x-request-id']
        : crypto.randomUUID();

    const authHeader = request.headers.authorization;
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        error: {
          code: 'AUTH_MISSING_TOKEN',
          message: 'Missing or malformed Bearer authorization header',
          requestId,
        },
      });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedException({
        error: {
          code: 'AUTH_MISSING_TOKEN',
          message: 'Missing Bearer access token',
          requestId,
        },
      });
    }

    try {
      request.authUser = await this.jwtService.verifyAccessToken(token);
      return true;
    } catch {
      throw new UnauthorizedException({
        error: {
          code: 'AUTH_INVALID_TOKEN',
          message: 'Invalid or expired access token',
          requestId,
        },
      });
    }
  }
}
