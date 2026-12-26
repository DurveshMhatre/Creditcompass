import crypto from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { JwtService, type AuthUser } from './jwt.service.js';

export interface AuthenticatedFastifyRequest extends FastifyRequest {
  authUser?: AuthUser;
  requestId?: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(JwtService) private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    const headerRequestId = request.headers['x-request-id'];
    const requestId = request.requestId ??
      (typeof headerRequestId === 'string'
        ? headerRequestId.replace(/[\\r\\n\\u0000-\\u001f\\u007f]/g, '').slice(0, 128)
        : crypto.randomUUID());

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
      const verified = await this.jwtService.verifyAccessToken(token);

      // Accounts with a verified authenticator-app factor must present an AAL2
      // token. AAL1 sessions are rejected so a password alone cannot call APIs
      // after 2FA has been enabled. If enforcement is configured but the factor
      // lookup fails, fail closed instead of silently trusting the token.
      if (verified.aal !== 'aal2') {
        let hasVerifiedTotp: boolean | null;
        try {
          hasVerifiedTotp = await this.jwtService.hasVerifiedTotpFactor(verified.userId);
        } catch {
          throw new ServiceUnavailableException({
            error: {
              code: 'AUTH_MFA_STATUS_UNAVAILABLE',
              message: 'Unable to verify two-factor authentication status. Please try again.',
              requestId,
            },
          });
        }
        if (hasVerifiedTotp) {
          throw new UnauthorizedException({
            error: {
              code: 'AUTH_MFA_REQUIRED',
              message: 'Two-factor authentication verification is required',
              requestId,
            },
          });
        }
      }

      request.authUser = verified;
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException || error instanceof ServiceUnavailableException) {
        throw error;
      }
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
