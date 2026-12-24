import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DatabaseService } from '../db/database.service.js';
import { userProfiles } from '../db/schema.js';
import type { AuthenticatedFastifyRequest } from './jwt-auth.guard.js';

/**
 * Verifies server-side `user_profiles.app_role === 'admin'` inside transaction-scoped RLS context.
 * Never trusts client-supplied role headers, body fields, or JWT metadata claims.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    const user = request.authUser;
    if (!user?.userId) {
      throw new UnauthorizedException({
        code: 'AUTH_REQUIRED',
        message: 'Authentication required',
      });
    }

    const [profile] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select({ appRole: userProfiles.appRole })
        .from(userProfiles)
        .where(eq(userProfiles.id, user.userId))
        .limit(1),
    );

    if (!profile || profile.appRole !== 'admin') {
      throw new ForbiddenException({
        code: 'ADMIN_REQUIRED',
        message: 'Administrator access is required for Credit Academy CMS management.',
      });
    }

    return true;
  }
}
