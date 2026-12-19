import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import {
  BootstrapProfileSchema,
  UpdateProfileSchema,
  UserProfileDtoSchema,
  type UserProfileDto,
} from '@creditcompass/contracts';
import { INDIA_DEFAULTS } from '@creditcompass/domain';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import { userProfiles, type UserProfile } from '../db/schema.js';

function serializeProfile(row: UserProfile): UserProfileDto {
  return UserProfileDtoSchema.parse({
    id: row.id,
    displayName: row.displayName,
    phone: row.phone,
    country: row.country,
    currency: row.currency,
    locale: row.locale,
    timezone: row.timezone,
    onboardingCompletedAt: row.onboardingCompletedAt ? row.onboardingCompletedAt.toISOString() : null,
    version: row.version.toString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

@Controller('api/v1/profile')
@UseGuards(JwtAuthGuard)
export class ProfileController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  /**
   * Idempotently initialises the authenticated user's profile row (ON CONFLICT DO NOTHING).
   * Always derives identity from verified JWT `sub` — never from client body fields.
   */
  @Post('bootstrap')
  async bootstrap(@CurrentUser() user: AuthUser, @Body() body: unknown): Promise<UserProfileDto> {
    const parsed = BootstrapProfileSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid profile bootstrap payload',
          requestId: 'validation',
        },
      });
    }

    const defaultName = parsed.data.displayName ?? 'CreditCompass Member';

    const row = await this.database.withUserContext(user.userId, async (tx) => {
      await tx
        .insert(userProfiles)
        .values({
          id: user.userId,
          displayName: defaultName,
          country: INDIA_DEFAULTS.country,
          currency: INDIA_DEFAULTS.currency,
          locale: INDIA_DEFAULTS.locale,
          timezone: INDIA_DEFAULTS.timezone,
        })
        .onConflictDoNothing({ target: userProfiles.id });

      const [existing] = await tx
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.id, user.userId));
      return existing;
    });

    if (!row) {
      throw new NotFoundException({
        error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found', requestId: 'not-found' },
      });
    }

    return serializeProfile(row);
  }

  @Get()
  async getProfile(@CurrentUser() user: AuthUser): Promise<UserProfileDto> {
    const [row] = await this.database.withUserContext(user.userId, async (tx) => {
      return tx.select().from(userProfiles).where(eq(userProfiles.id, user.userId));
    });

    if (!row) {
      throw new NotFoundException({
        error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found', requestId: 'not-found' },
      });
    }

    return serializeProfile(row);
  }

  /**
   * Updates mutable profile fields using optimistic concurrency control (`version`).
   * Returns 409 Conflict if `expectedVersion` is stale.
   */
  @Patch()
  async updateProfile(@CurrentUser() user: AuthUser, @Body() body: unknown): Promise<UserProfileDto> {
    const parsed = UpdateProfileSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid profile update payload',
          requestId: 'validation',
        },
      });
    }

    const expectedVersion = BigInt(parsed.data.expectedVersion);

    const updated = await this.database.withUserContext(user.userId, async (tx) => {
      const updates: Partial<typeof userProfiles.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (parsed.data.displayName !== undefined) {
        updates.displayName = parsed.data.displayName;
      }
      if (parsed.data.phone !== undefined) {
        updates.phone = parsed.data.phone;
      }

      const [row] = await tx
        .update(userProfiles)
        .set({
          ...updates,
          version: sql`${userProfiles.version} + 1`,
        })
        .where(and(eq(userProfiles.id, user.userId), eq(userProfiles.version, expectedVersion)))
        .returning();

      return row;
    });

    if (!updated) {
      throw new ConflictException({
        error: {
          code: 'VERSION_CONFLICT',
          message: 'Profile was modified elsewhere or does not exist. Please reload and try again.',
          requestId: 'conflict',
        },
      });
    }

    return serializeProfile(updated);
  }
}
