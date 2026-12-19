import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { AuthUser } from './jwt.service.js';
import type { AuthenticatedFastifyRequest } from './jwt-auth.guard.js';

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
  if (!req.authUser) {
    throw new UnauthorizedException({
      error: {
        code: 'AUTH_MISSING_USER',
        message: 'Authenticated user context missing',
        requestId: 'unknown',
      },
    });
  }
  return req.authUser;
});
