import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { JwtService } from '../auth/jwt.service.js';
import type { AuthenticatedFastifyRequest } from '../auth/jwt-auth.guard.js';

interface Bucket {
  count: number;
  resetAt: number;
}

type RateCategory = 'auth' | 'ai' | 'feedback' | 'notifications' | 'mutation';

/**
 * Process-local, fixed-window limiter for abuse-sensitive routes. Both IP and
 * verified-user buckets are checked independently; ordinary reads are not
 * throttled, while notification writes retain a generous ceiling.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();
  private checks = 0;

  constructor(@Inject(JwtService) private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    const category = this.categoryFor(request);
    if (!category) return true;

    const userId = await this.verifiedUserId(request);
    const keys = [`${category}:ip:${request.ip || 'unknown'}`];
    if (userId) keys.push(`${category}:user:${userId}`);

    const now = Date.now();
    const limit = this.limitFor(category);
    for (const key of keys) {
      const bucket = this.buckets.get(key);
      if (bucket && bucket.resetAt > now && bucket.count >= limit) {
        const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
        throw new HttpException(
          {
            code: 'RATE_LIMITED',
            message: 'Too many requests. Please retry later.',
            retryAfterSeconds,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    for (const key of keys) {
      const bucket = this.buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        this.buckets.set(key, { count: 1, resetAt: now + 60_000 });
      } else {
        bucket.count += 1;
      }
    }

    // Bound stale memory during sustained traffic without imposing per-request scans.
    if (++this.checks % 256 === 0) {
      for (const [key, bucket] of this.buckets) {
        if (bucket.resetAt <= now) this.buckets.delete(key);
      }
    }
    return true;
  }

  private categoryFor(request: FastifyRequest): RateCategory | null {
    const path = request.url.split('?', 1)[0] ?? request.url;
    const method = request.method.toUpperCase();
    if (path === '/api/v1/me' || path.startsWith('/api/v1/auth/')) return 'auth';
    if (path.startsWith('/api/v1/ai/')) {
      return path.includes('/feedback') ? 'feedback' : 'ai';
    }
    if (path.startsWith('/api/v1/notifications/') && method !== 'GET' && method !== 'HEAD') {
      return 'notifications';
    }
    if (path.startsWith('/api/v1/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return 'mutation';
    }
    return null;
  }

  private async verifiedUserId(request: AuthenticatedFastifyRequest): Promise<string | undefined> {
    if (request.authUser?.userId) return request.authUser.userId;
    const authorization = request.headers.authorization;
    if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) return undefined;
    try {
      const verified = await this.jwtService.verifyAccessToken(authorization.slice(7).trim());
      request.authUser = verified;
      return verified.userId;
    } catch {
      // Authentication remains the responsibility of JwtAuthGuard; rate limit by IP here.
      return undefined;
    }
  }

  private limitFor(category: RateCategory): number {
    const configured = Number(process.env.API_RATE_LIMIT_PER_MINUTE);
    const base = Number.isInteger(configured) && configured > 0 ? configured : 60;
    if (category === 'auth') return Math.min(base, 30);
    if (category === 'ai') return Math.min(base, 20);
    if (category === 'feedback') return Math.min(base, 30);
    if (category === 'notifications') return Math.max(base, 120);
    return base;
  }
}
