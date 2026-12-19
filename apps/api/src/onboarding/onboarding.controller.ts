import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Put,
  UseGuards,
} from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import {
  OnboardingStateDtoSchema,
  SaveOnboardingGoalsSchema,
  SaveOnboardingSituationSchema,
  type OnboardingStateDto,
} from '@creditcompass/contracts';
import { INDIA_DEFAULTS } from '@creditcompass/domain';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import { onboardingResponses, userGoals, userProfiles } from '../db/schema.js';

@Controller('api/v1/onboarding')
@UseGuards(JwtAuthGuard)
export class OnboardingController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  async getState(@CurrentUser() user: AuthUser): Promise<OnboardingStateDto> {
    return this.database.withUserContext(user.userId, async (tx) => {
      const goals = await tx.select().from(userGoals).where(eq(userGoals.userId, user.userId));
      const [response] = await tx
        .select()
        .from(onboardingResponses)
        .where(eq(onboardingResponses.userId, user.userId));
      const [profile] = await tx
        .select({ onboardingCompletedAt: userProfiles.onboardingCompletedAt })
        .from(userProfiles)
        .where(eq(userProfiles.id, user.userId));

      return OnboardingStateDtoSchema.parse({
        goals: goals.map((g) => g.goalCode),
        creditSituation: response?.creditSituation ?? null,
        completedAt: profile?.onboardingCompletedAt
          ? profile.onboardingCompletedAt.toISOString()
          : null,
      });
    });
  }

  /**
   * Idempotently replaces the authenticated user's onboarding goals inside a transaction.
   */
  @Put('goals')
  async saveGoals(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const parsed = SaveOnboardingGoalsSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Select at least one valid credit goal',
          requestId: 'validation',
        },
      });
    }

    const uniqueGoals = [...new Set(parsed.data.goals)];
    await this.database.withUserContext(user.userId, async (tx) => {
      await tx.delete(userGoals).where(eq(userGoals.userId, user.userId));
      await tx.insert(userGoals).values(
        uniqueGoals.map((goalCode) => ({
          userId: user.userId,
          goalCode,
        })),
      );
    });

    return { goals: uniqueGoals };
  }

  /**
   * Idempotently saves the authenticated user's current credit situation.
   */
  @Put('situation')
  async saveSituation(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const parsed = SaveOnboardingSituationSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid credit situation selection',
          requestId: 'validation',
        },
      });
    }

    await this.database.withUserContext(user.userId, async (tx) => {
      await tx
        .insert(onboardingResponses)
        .values({
          userId: user.userId,
          creditSituation: parsed.data.creditSituation,
        })
        .onConflictDoUpdate({
          target: onboardingResponses.userId,
          set: {
            creditSituation: parsed.data.creditSituation,
            updatedAt: new Date(),
          },
        });
    });

    return { creditSituation: parsed.data.creditSituation };
  }

  /**
   * Marks onboarding complete idempotently (preserves initial completion timestamp).
   */
  @Patch('complete')
  async complete(@CurrentUser() user: AuthUser) {
    const completedAt = await this.database.withUserContext(user.userId, async (tx) => {
      await tx
        .insert(userProfiles)
        .values({
          id: user.userId,
          displayName: 'CreditCompass Member',
          country: INDIA_DEFAULTS.country,
          currency: INDIA_DEFAULTS.currency,
          locale: INDIA_DEFAULTS.locale,
          timezone: INDIA_DEFAULTS.timezone,
        })
        .onConflictDoNothing({ target: userProfiles.id });

      const [updated] = await tx
        .update(userProfiles)
        .set({
          onboardingCompletedAt: sql`COALESCE(${userProfiles.onboardingCompletedAt}, now())`,
          updatedAt: new Date(),
        })
        .where(eq(userProfiles.id, user.userId))
        .returning({ onboardingCompletedAt: userProfiles.onboardingCompletedAt });

      return updated?.onboardingCompletedAt ?? new Date();
    });

    return { completedAt: completedAt.toISOString() };
  }
}
