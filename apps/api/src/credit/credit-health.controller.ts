import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import {
  CreditHealthSummaryDtoSchema,
  RecommendationDtoSchema,
  SaveSelfAssessmentSchema,
  SelfAssessmentDtoSchema,
  UpdateRecommendationStateSchema,
  type CreditHealthSummaryDto,
  type RecommendationDto,
  type SelfAssessmentDto,
} from '@creditcompass/contracts';
import {
  evaluateCreditHealth,
  type ApproxUtilisationBand,
  type AssessmentGoal,
  type CardPaymentHabit,
  type CreditAccountStatus,
  type CreditAccountType,
  type CreditHealthEvaluation,
  type EmiPaymentHabit,
  type OverduePaymentStatus,
  type RecentApplicationCount,
  type RecommendationStatus,
  type SelfAssessmentInput,
} from '@creditcompass/domain';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import {
  creditAccounts,
  creditHealthAssessments,
  creditScores,
  recommendationStates,
  reportIssues,
  type CreditHealthAssessmentRow,
  type RecommendationStateRow,
} from '../db/schema.js';

function rowToAssessmentInput(row: CreditHealthAssessmentRow): SelfAssessmentInput {
  return {
    usesCreditCards: row.usesCreditCards,
    hasActiveLoans: row.hasActiveLoans,
    paysEmisOnTime: row.paysEmisOnTime as EmiPaymentHabit,
    paysCardInFull: row.paysCardInFull as CardPaymentHabit,
    approxUtilisationBand: row.approxUtilisationBand as ApproxUtilisationBand,
    hasOverduePayments: row.hasOverduePayments as OverduePaymentStatus,
    recentCreditApplications: row.recentCreditApplications as RecentApplicationCount,
    primaryGoal: row.primaryGoal as AssessmentGoal,
  };
}

function serializeAssessment(row: CreditHealthAssessmentRow): SelfAssessmentDto {
  return SelfAssessmentDtoSchema.parse({
    id: row.id,
    ...rowToAssessmentInput(row),
    rulesVersion: row.rulesVersion,
    overallBand: row.overallBand,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function mergeRecommendations(
  evaluation: CreditHealthEvaluation,
  stateRows: RecommendationStateRow[],
): RecommendationDto[] {
  const byKey = new Map(stateRows.map((row) => [row.recommendationKey, row]));
  return evaluation.recommendations.map((rec) => {
    const state = byKey.get(rec.key);
    const status = (state?.status ?? 'active') as RecommendationStatus;
    const completedSteps = Array.isArray(state?.completedSteps)
      ? state.completedSteps.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < rec.steps.length)
      : [];
    return RecommendationDtoSchema.parse({
      ...rec,
      status,
      completedSteps,
      updatedAt: state ? state.updatedAt.toISOString() : null,
    });
  });
}

async function loadUserHealthContext(database: DatabaseService, userId: string) {
  return database.withUserContext(userId, async (tx) => {
    const [assessmentRows, accountRows, issueRows, scoreRows, stateRows] = await Promise.all([
      tx
        .select()
        .from(creditHealthAssessments)
        .where(eq(creditHealthAssessments.userId, userId))
        .limit(1),
      tx.select().from(creditAccounts).where(eq(creditAccounts.userId, userId)),
      tx
        .select({ id: reportIssues.id, status: reportIssues.status })
        .from(reportIssues)
        .where(eq(reportIssues.userId, userId)),
      tx
        .select({ score: creditScores.score, scoreSource: creditScores.scoreSource })
        .from(creditScores)
        .where(eq(creditScores.userId, userId))
        .orderBy(desc(creditScores.recordedAt))
        .limit(1),
      tx.select().from(recommendationStates).where(eq(recommendationStates.userId, userId)),
    ]);

    const assessmentRow = assessmentRows[0] ?? null;
    const openIssueCount = issueRows.filter((i) => i.status === 'open' || i.status === 'in_progress').length;
    const latestScoreRow = scoreRows[0] ?? null;

    const evaluation = evaluateCreditHealth({
      assessment: assessmentRow ? rowToAssessmentInput(assessmentRow) : null,
      accounts: accountRows.map((r) => ({
        accountType: r.accountType as CreditAccountType,
        status: r.accountStatus as CreditAccountStatus,
        isSample: r.isSample,
        outstandingBalancePaise: r.outstandingBalancePaise,
        creditLimitPaise: r.creditLimitPaise,
      })),
      openIssueCount,
      hasLoggedScore: latestScoreRow !== null,
    });

    const summary = CreditHealthSummaryDtoSchema.parse({
      rulesVersion: evaluation.rulesVersion,
      overallBand: evaluation.overallBand,
      overallLabel: evaluation.overallLabel,
      overallSummary: evaluation.overallSummary,
      dataSourceSummary: evaluation.dataSourceSummary,
      factors: evaluation.factors,
      attentionItems: evaluation.attentionItems,
      trackedRevolvingCount: evaluation.trackedRevolvingCount,
      trackedLoanCount: evaluation.trackedLoanCount,
      sampleAccountCount: evaluation.sampleAccountCount,
      openIssueCount,
      latestScore: latestScoreRow ? latestScoreRow.score : null,
      latestScoreSource: latestScoreRow ? latestScoreRow.scoreSource : null,
      aggregateUtilisationPercent: evaluation.aggregateUtilisationPercent,
      totalRevolvingBalancePaise: evaluation.totalRevolvingBalancePaise.toString(),
      totalRevolvingLimitPaise: evaluation.totalRevolvingLimitPaise.toString(),
      assessment: assessmentRow ? serializeAssessment(assessmentRow) : null,
      disclaimer: evaluation.disclaimer,
      recommendationsCount: evaluation.recommendations.length,
      highPriorityCount: evaluation.recommendations.filter((r) => r.priority === 'high').length,
    });

    return {
      summary,
      recommendations: mergeRecommendations(evaluation, stateRows),
    };
  });
}

@Controller('api/v1/credit-health')
@UseGuards(JwtAuthGuard)
export class CreditHealthController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  async getSummary(@CurrentUser() user: AuthUser): Promise<CreditHealthSummaryDto> {
    const ctx = await loadUserHealthContext(this.database, user.userId);
    return ctx.summary;
  }

  @Get('assessment')
  async getAssessment(@CurrentUser() user: AuthUser): Promise<{ assessment: SelfAssessmentDto | null }> {
    const [row] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(creditHealthAssessments)
        .where(eq(creditHealthAssessments.userId, user.userId))
        .limit(1),
    );
    return { assessment: row ? serializeAssessment(row) : null };
  }

  @Post('assessment')
  async saveAssessment(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<CreditHealthSummaryDto> {
    const parsed = SaveSelfAssessmentSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_ASSESSMENT',
        message: 'Invalid self-assessment submission',
        issues: parsed.error.issues,
      });
    }
    const input = parsed.data;

    await this.database.withUserContext(user.userId, async (tx) => {
      const [accountRows, issueRows, scoreRows] = await Promise.all([
        tx.select().from(creditAccounts).where(eq(creditAccounts.userId, user.userId)),
        tx
          .select({ id: reportIssues.id, status: reportIssues.status })
          .from(reportIssues)
          .where(eq(reportIssues.userId, user.userId)),
        tx
          .select({ id: creditScores.id })
          .from(creditScores)
          .where(eq(creditScores.userId, user.userId))
          .limit(1),
      ]);

      const openIssueCount = issueRows.filter((i) => i.status === 'open' || i.status === 'in_progress').length;
      const evalPreview = evaluateCreditHealth({
        assessment: input,
        accounts: accountRows.map((r) => ({
          accountType: r.accountType as CreditAccountType,
          status: r.accountStatus as CreditAccountStatus,
          isSample: r.isSample,
          outstandingBalancePaise: r.outstandingBalancePaise,
          creditLimitPaise: r.creditLimitPaise,
        })),
        openIssueCount,
        hasLoggedScore: scoreRows.length > 0,
      });

      const now = new Date();
      await tx
        .insert(creditHealthAssessments)
        .values({
          userId: user.userId,
          usesCreditCards: input.usesCreditCards,
          hasActiveLoans: input.hasActiveLoans,
          paysEmisOnTime: input.paysEmisOnTime,
          paysCardInFull: input.paysCardInFull,
          approxUtilisationBand: input.approxUtilisationBand,
          hasOverduePayments: input.hasOverduePayments,
          recentCreditApplications: input.recentCreditApplications,
          primaryGoal: input.primaryGoal,
          rulesVersion: evalPreview.rulesVersion,
          overallBand: evalPreview.overallBand,
          version: 1n,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: creditHealthAssessments.userId,
          set: {
            usesCreditCards: input.usesCreditCards,
            hasActiveLoans: input.hasActiveLoans,
            paysEmisOnTime: input.paysEmisOnTime,
            paysCardInFull: input.paysCardInFull,
            approxUtilisationBand: input.approxUtilisationBand,
            hasOverduePayments: input.hasOverduePayments,
            recentCreditApplications: input.recentCreditApplications,
            primaryGoal: input.primaryGoal,
            rulesVersion: evalPreview.rulesVersion,
            overallBand: evalPreview.overallBand,
            version: sql`${creditHealthAssessments.version} + 1`,
            updatedAt: now,
          },
        });
    });

    const updated = await loadUserHealthContext(this.database, user.userId);
    return updated.summary;
  }
}

@Controller('api/v1/recommendations')
@UseGuards(JwtAuthGuard)
export class RecommendationsController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser): Promise<{ items: RecommendationDto[] }> {
    const ctx = await loadUserHealthContext(this.database, user.userId);
    return { items: ctx.recommendations };
  }

  @Get(':key')
  async getOne(
    @CurrentUser() user: AuthUser,
    @Param('key') key: string,
  ): Promise<RecommendationDto> {
    const cleanKey = key.trim();
    if (!cleanKey || cleanKey.length > 80) {
      throw new BadRequestException({ code: 'INVALID_KEY', message: 'Invalid recommendation key' });
    }
    const ctx = await loadUserHealthContext(this.database, user.userId);
    const found = ctx.recommendations.find((r) => r.key === cleanKey);
    if (!found) {
      throw new NotFoundException({ code: 'RECOMMENDATION_NOT_FOUND', message: 'Recommendation not found' });
    }
    return found;
  }

  @Patch(':key')
  async updateState(
    @CurrentUser() user: AuthUser,
    @Param('key') key: string,
    @Body() body: unknown,
  ): Promise<RecommendationDto> {
    const cleanKey = key.trim();
    if (!cleanKey || cleanKey.length > 80) {
      throw new BadRequestException({ code: 'INVALID_KEY', message: 'Invalid recommendation key' });
    }

    const parsed = UpdateRecommendationStateSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_RECOMMENDATION_STATE',
        message: 'Invalid recommendation update payload',
        issues: parsed.error.issues,
      });
    }

    const ctx = await loadUserHealthContext(this.database, user.userId);
    const target = ctx.recommendations.find((r) => r.key === cleanKey);
    if (!target) {
      throw new NotFoundException({ code: 'RECOMMENDATION_NOT_FOUND', message: 'Recommendation not found' });
    }

    const nextStatus = parsed.data.status ?? target.status;
    const rawSteps = parsed.data.completedSteps ?? target.completedSteps;
    const uniqueSortedSteps = Array.from(
      new Set(rawSteps.filter((n) => n >= 0 && n < target.steps.length)),
    ).sort((a, b) => a - b);

    const now = new Date();
    const [saved] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .insert(recommendationStates)
        .values({
          userId: user.userId,
          recommendationKey: cleanKey,
          status: nextStatus,
          completedSteps: uniqueSortedSteps,
          version: 1n,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [recommendationStates.userId, recommendationStates.recommendationKey],
          set: {
            status: nextStatus,
            completedSteps: uniqueSortedSteps,
            version: sql`${recommendationStates.version} + 1`,
            updatedAt: now,
          },
        })
        .returning(),
    );

    // Ensure row is visible & returned
    if (!saved) {
      const [fallback] = await this.database.withUserContext(user.userId, async (tx) =>
        tx
          .select()
          .from(recommendationStates)
          .where(
            and(
              eq(recommendationStates.userId, user.userId),
              eq(recommendationStates.recommendationKey, cleanKey),
            ),
          )
          .limit(1),
      );
      return RecommendationDtoSchema.parse({
        ...target,
        status: (fallback?.status ?? nextStatus) as RecommendationStatus,
        completedSteps: fallback?.completedSteps ?? uniqueSortedSteps,
        updatedAt: fallback ? fallback.updatedAt.toISOString() : now.toISOString(),
      });
    }

    return RecommendationDtoSchema.parse({
      ...target,
      status: saved.status as RecommendationStatus,
      completedSteps: saved.completedSteps,
      updatedAt: saved.updatedAt.toISOString(),
    });
  }
}
