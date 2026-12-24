import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { and, asc, desc, eq, gte, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  AcceptAiPlanActionsSchema,
  AiAvailabilityDtoSchema,
  AiConversationDtoSchema,
  AiMessageDtoSchema,
  AiMessageFeedbackSchema,
  AiPlanDtoSchema,
  CreateAiConversationSchema,
  GenerateAiPlanSchema,
  RenameAiConversationSchema,
  SendAiMessageSchema,
  UpdateAiConsentSchema,
  type AiAvailabilityDto,
  type AiConversationDto,
  type AiMessageDto,
  type AiPlanDto,
} from '@creditcompass/contracts';
import {
  createMoneyPaise,
  evaluateCreditHealth,
  formatINR,
  type ApproxUtilisationBand,
  type AssessmentGoal,
  type CardPaymentHabit,
  type CreditAccountStatus,
  type CreditAccountType,
  type EmiPaymentHabit,
  type OverduePaymentStatus,
  type RecentApplicationCount,
} from '@creditcompass/domain';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import type { AuthUser } from '../../auth/jwt.service.js';
import { DatabaseService } from '../../db/database.service.js';
import {
  academyArticles,
  academyCategories,
  aiConsents,
  aiConversations,
  aiMessageFeedback,
  aiMessages,
  aiPlans,
  aiUsageLogs,
  creditActionHistory,
  creditActions,
  creditAccounts,
  creditHealthAssessments,
  creditScores,
  reportIssues,
  type AiConversationRow,
  type AiMessageRow,
  type AiPlanRow,
} from '../../db/schema.js';
import { AiProviderError } from './ai-provider.interface.js';
import { ProviderRouterService } from './routing/provider-router.service.js';
import {
  AI_PROMPT_VERSION,
  buildCoachSystemPrompt,
  buildPlanSystemPrompt,
  buildProviderHistory,
  inspectUserMessageSafety,
  normalizeCoachReply,
  sanitizeRetrievedText,
} from './safety/ai-safety.service.js';

export interface AiRuntimeLimits {
  timeoutMs: number;
  maxOutputTokens: number;
  maxContextTokens: number;
  dailyUserLimit: number;
}

const UuidSchema = z.string().uuid();

function serializeConversation(row: AiConversationRow): AiConversationDto {
  return AiConversationDtoSchema.parse({
    id: row.id,
    title: row.title,
    mode: row.mode,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function serializeMessage(row: AiMessageRow): AiMessageDto {
  const content = row.role === 'assistant' ? normalizeCoachReply(row.content) : row.content;
  return AiMessageDtoSchema.parse({
    id: row.id,
    conversationId: row.conversationId,
    role: row.role,
    content,
    status: row.status,
    provider: row.provider,
    model: row.model,
    contextSummary: row.contextSummary,
    academyRefs: Array.isArray(row.academyRefs) ? row.academyRefs : [],
    createdAt: row.createdAt.toISOString(),
  });
}

function serializePlan(row: AiPlanRow): AiPlanDto {
  return AiPlanDtoSchema.parse({
    id: row.id,
    title: row.title,
    goal: row.goal,
    summary: row.summary,
    observations: Array.isArray(row.observations) ? row.observations : [],
    proposedActions: Array.isArray(row.proposedActions) ? row.proposedActions : [],
    status: row.status,
    provider: row.provider,
    model: row.model,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function startOfTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

@Controller('api/v1/ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(ProviderRouterService) private readonly router: ProviderRouterService,
    @Inject('AI_RUNTIME_LIMITS') private readonly limits: AiRuntimeLimits,
  ) {}

  private async getDailyUsed(userId: string): Promise<number> {
    const rows = await this.database.withUserContext(userId, async (tx) =>
      tx
        .select({ id: aiUsageLogs.id })
        .from(aiUsageLogs)
        .where(and(eq(aiUsageLogs.userId, userId), gte(aiUsageLogs.createdAt, startOfTodayUtc()))),
    );
    return rows.length;
  }

  private async retrieveAcademyRefs(query: string) {
    const words = query
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4)
      .slice(0, 6);

    const rows = await this.database.withUserContext(
      '00000000-0000-0000-0000-000000000000',
      async (tx) => {
        const [cats, articles] = await Promise.all([
          tx.select().from(academyCategories),
          tx.select().from(academyArticles).where(eq(academyArticles.status, 'published')),
        ]);
        const catMap = new Map(cats.map((c) => [c.slug, c.name]));
        const scored = articles
          .map((a) => {
            const hay = `${a.title} ${a.summary} ${a.categorySlug}`.toLowerCase();
            const hits = words.reduce((acc, w) => acc + (hay.includes(w) ? 1 : 0), 0);
            return { article: a, hits };
          })
          .filter((item) => item.hits > 0 || words.length === 0)
          .sort((a, b) => b.hits - a.hits)
          .slice(0, 2);

        return scored.map(({ article }) => ({
          slug: article.slug,
          title: article.title,
          categoryName: catMap.get(article.categorySlug) ?? article.categorySlug,
          snippet: sanitizeRetrievedText(article.summary, 280),
        }));
      },
    );
    return rows;
  }

  private async assemblePersonalizedContext(userId: string): Promise<{
    contextText: string;
    contextSummary: string;
  }> {
    return this.database.withUserContext(userId, async (tx) => {
      const [assessmentRows, accountRows, issueRows, scoreRows, actionRows] = await Promise.all([
        tx.select().from(creditHealthAssessments).where(eq(creditHealthAssessments.userId, userId)).limit(1),
        tx.select().from(creditAccounts).where(eq(creditAccounts.userId, userId)),
        tx.select({ status: reportIssues.status }).from(reportIssues).where(eq(reportIssues.userId, userId)),
        tx
          .select({ score: creditScores.score, scoreSource: creditScores.scoreSource })
          .from(creditScores)
          .where(eq(creditScores.userId, userId))
          .orderBy(desc(creditScores.recordedAt))
          .limit(1),
        tx
          .select({ status: creditActions.status })
          .from(creditActions)
          .where(eq(creditActions.userId, userId)),
      ]);

      const aRow = assessmentRows[0] ?? null;
      const openIssues = issueRows.filter((i) => i.status === 'open' || i.status === 'in_progress').length;
      const latestScore = scoreRows[0] ?? null;
      const openActions = actionRows.filter((a) => a.status === 'todo' || a.status === 'in_progress').length;

      // Deterministic domain calculation remains strictly authoritative (sample accounts excluded)
      const evalResult = evaluateCreditHealth({
        assessment: aRow
          ? {
              usesCreditCards: aRow.usesCreditCards,
              hasActiveLoans: aRow.hasActiveLoans,
              paysEmisOnTime: aRow.paysEmisOnTime as EmiPaymentHabit,
              paysCardInFull: aRow.paysCardInFull as CardPaymentHabit,
              approxUtilisationBand: aRow.approxUtilisationBand as ApproxUtilisationBand,
              hasOverduePayments: aRow.hasOverduePayments as OverduePaymentStatus,
              recentCreditApplications: aRow.recentCreditApplications as RecentApplicationCount,
              primaryGoal: aRow.primaryGoal as AssessmentGoal,
            }
          : null,
        accounts: accountRows.map((r) => ({
          accountType: r.accountType as CreditAccountType,
          status: r.accountStatus as CreditAccountStatus,
          isSample: r.isSample,
          outstandingBalancePaise: r.outstandingBalancePaise,
          creditLimitPaise: r.creditLimitPaise,
        })),
        openIssueCount: openIssues,
        hasLoggedScore: latestScore !== null,
      });

      const lines: string[] = [
        `Credit Health Band (authoritative deterministic result, NOT a 300-900 score): ${evalResult.overallLabel}`,
        `Rules version: ${evalResult.rulesVersion}`,
        `Tracked non-sample accounts: ${evalResult.trackedRevolvingCount} revolving, ${evalResult.trackedLoanCount} instalment loan(s).`,
      ];
      if (evalResult.aggregateUtilisationPercent !== null) {
        lines.push(
          `Aggregate revolving utilisation (non-sample): ${evalResult.aggregateUtilisationPercent.toFixed(1)}% (${formatINR(createMoneyPaise(evalResult.totalRevolvingBalancePaise))} of ${formatINR(createMoneyPaise(evalResult.totalRevolvingLimitPaise))}).`,
        );
      }
      if (latestScore) {
        lines.push(`User-entered latest score (${latestScore.scoreSource}, NOT verified bureau): ${latestScore.score}.`);
      }
      if (openIssues > 0) {
        lines.push(`Open internal report discrepancies: ${openIssues}.`);
      }
      if (openActions > 0) {
        lines.push(`Open Action Tracker items: ${openActions}.`);
      }
      if (evalResult.attentionItems.length > 0) {
        lines.push(`Flagged attention items: ${evalResult.attentionItems.join(' | ')}`);
      }

      return {
        contextText: lines.join('\n'),
        contextSummary: `Based on your Credit Health band (${evalResult.overallLabel}), ${evalResult.trackedRevolvingCount + evalResult.trackedLoanCount} non-sample account(s), and ${openActions} open action(s).`,
      };
    });
  }

  @Get('status')
  async getStatus(@CurrentUser() user: AuthUser): Promise<AiAvailabilityDto> {
    const availability = this.router.getAvailability();
    const [consentRow] = await this.database.withUserContext(user.userId, async (tx) =>
      tx.select().from(aiConsents).where(eq(aiConsents.userId, user.userId)).limit(1),
    );
    const dailyUsed = await this.getDailyUsed(user.userId);

    return AiAvailabilityDtoSchema.parse({
      available: availability.available,
      personalizedAvailable: availability.personalizedAvailable,
      primaryProvider: availability.primaryProvider,
      fallbackProvider: availability.fallbackProvider,
      consentEnabled: consentRow ? consentRow.personalizedContextEnabled : false,
      consentUpdatedAt: consentRow ? consentRow.updatedAt.toISOString() : null,
      dailyLimit: this.limits.dailyUserLimit,
      dailyUsed,
    });
  }

  @Put('consent')
  async updateConsent(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<{ personalizedContextEnabled: boolean; updatedAt: string }> {
    const parsed = UpdateAiConsentSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({ code: 'INVALID_CONSENT', message: 'Invalid consent payload' });
    }
    const now = new Date();
    const [saved] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .insert(aiConsents)
        .values({
          userId: user.userId,
          personalizedContextEnabled: parsed.data.personalizedContextEnabled,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: aiConsents.userId,
          set: {
            personalizedContextEnabled: parsed.data.personalizedContextEnabled,
            updatedAt: now,
          },
        })
        .returning(),
    );
    return {
      personalizedContextEnabled: saved.personalizedContextEnabled,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  @Get('conversations')
  async listConversations(@CurrentUser() user: AuthUser): Promise<{ items: AiConversationDto[] }> {
    const rows = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(aiConversations)
        .where(eq(aiConversations.userId, user.userId))
        .orderBy(desc(aiConversations.updatedAt)),
    );
    return { items: rows.map(serializeConversation) };
  }

  @Post('conversations')
  async createConversation(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<AiConversationDto> {
    const parsed = CreateAiConversationSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({ code: 'INVALID_CONVERSATION', message: 'Invalid conversation payload' });
    }
    const [created] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .insert(aiConversations)
        .values({
          userId: user.userId,
          title: parsed.data.title ?? 'New conversation',
          mode: parsed.data.mode,
        })
        .returning(),
    );
    return serializeConversation(created);
  }

  @Patch('conversations/:id')
  async renameConversation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<AiConversationDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Conversation id must be a valid UUID' });
    }
    const parsed = RenameAiConversationSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({ code: 'INVALID_TITLE', message: 'Invalid title' });
    }
    const [updated] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .update(aiConversations)
        .set({ title: parsed.data.title, updatedAt: new Date() })
        .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, user.userId)))
        .returning(),
    );
    if (!updated) {
      throw new NotFoundException({ code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found' });
    }
    return serializeConversation(updated);
  }

  @Delete('conversations/:id')
  async deleteConversation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ deleted: true }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Conversation id must be a valid UUID' });
    }
    const [deleted] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .delete(aiConversations)
        .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, user.userId)))
        .returning({ id: aiConversations.id }),
    );
    if (!deleted) {
      throw new NotFoundException({ code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found' });
    }
    return { deleted: true };
  }

  @Get('conversations/:id/messages')
  async getMessages(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ items: AiMessageDto[] }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Conversation id must be a valid UUID' });
    }
    const rows = await this.database.withUserContext(user.userId, async (tx) => {
      const [conv] = await tx
        .select({ id: aiConversations.id })
        .from(aiConversations)
        .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, user.userId)))
        .limit(1);
      if (!conv) {
        throw new NotFoundException({ code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found' });
      }
      return tx
        .select()
        .from(aiMessages)
        .where(and(eq(aiMessages.conversationId, id), eq(aiMessages.userId, user.userId)))
        .orderBy(asc(aiMessages.createdAt));
    });
    return { items: rows.map(serializeMessage) };
  }

  @Post('conversations/:id/messages')
  async sendMessage(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ userMessage: AiMessageDto; assistantMessage: AiMessageDto }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Conversation id must be a valid UUID' });
    }
    const parsed = SendAiMessageSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_MESSAGE',
        message: 'Message must be between 1 and 2000 characters',
      });
    }

    const conv = await this.database.withUserContext(user.userId, async (tx) => {
      const [row] = await tx
        .select()
        .from(aiConversations)
        .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, user.userId)))
        .limit(1);
      return row ?? null;
    });
    if (!conv) {
      throw new NotFoundException({ code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found' });
    }

    const dailyUsed = await this.getDailyUsed(user.userId);
    if (dailyUsed >= this.limits.dailyUserLimit) {
      throw new HttpException(
        { code: 'AI_QUOTA_EXCEEDED', message: 'Daily AI Coach message limit reached. Please try again tomorrow.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Backend-enforced consent gate
    const [consentRow] = await this.database.withUserContext(user.userId, async (tx) =>
      tx.select().from(aiConsents).where(eq(aiConsents.userId, user.userId)).limit(1),
    );
    const requestedMode = parsed.data.mode ?? (conv.mode as 'educational' | 'personalized');
    const usePersonalized =
      requestedMode === 'personalized' && Boolean(consentRow?.personalizedContextEnabled);

    const safety = inspectUserMessageSafety(parsed.data.content);
    const safeUserContent = safety.allowed ? safety.sanitizedText : '[Message blocked by safety filter]';

    const userMsgRow = await this.database.withUserContext(user.userId, async (tx) => {
      const [inserted] = await tx
        .insert(aiMessages)
        .values({
          conversationId: id,
          userId: user.userId,
          role: 'user',
          content: safeUserContent,
          status: safety.allowed ? 'completed' : 'safety_blocked',
        })
        .returning();
      return inserted;
    });

    if (!safety.allowed) {
      const blockedRow = await this.database.withUserContext(user.userId, async (tx) => {
        const [inserted] = await tx
          .insert(aiMessages)
          .values({
            conversationId: id,
            userId: user.userId,
            role: 'assistant',
            content: safety.reason ?? 'I cannot process that request.',
            status: 'safety_blocked',
            promptVersion: AI_PROMPT_VERSION,
          })
          .returning();
        await tx
          .update(aiConversations)
          .set({ updatedAt: new Date() })
          .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, user.userId)));
        return inserted;
      });
      return {
        userMessage: serializeMessage(userMsgRow),
        assistantMessage: serializeMessage(blockedRow),
      };
    }

    const academyRefs = await this.retrieveAcademyRefs(safeUserContent);
    const contextBundle = usePersonalized ? await this.assemblePersonalizedContext(user.userId) : null;

    const historyRows = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(aiMessages)
        .where(and(eq(aiMessages.conversationId, id), eq(aiMessages.userId, user.userId)))
        .orderBy(desc(aiMessages.createdAt))
        .limit(8),
    );
    const recentHistory = buildProviderHistory(historyRows, {
      usePersonalized,
      previousConversationMode: conv.mode === 'personalized' ? 'personalized' : 'educational',
      currentUserMessageId: userMsgRow.id,
    });

    const systemParts = [
      buildCoachSystemPrompt({ mode: usePersonalized ? 'personalized' : 'educational', hasContext: Boolean(contextBundle) }),
    ];
    if (contextBundle) {
      systemParts.push(`\n<user_context>\n${contextBundle.contextText}\n</user_context>`);
    }
    if (academyRefs.length > 0) {
      const refText = academyRefs
        .map((r) => `- "${r.title}" (${r.categoryName}): ${r.snippet}`)
        .join('\n');
      systemParts.push(`\n<credit_academy_references>\n${refText}\n</credit_academy_references>`);
    }

    try {
      const routed = await this.router.complete(
        {
          messages: [
            { role: 'system', content: systemParts.join('\n') },
            ...recentHistory,
          ],
          maxOutputTokens: this.limits.maxOutputTokens,
          timeoutMs: this.limits.timeoutMs,
          temperature: 0.3,
        },
        { requiresPersonalizedData: usePersonalized },
      );

      const savedAssistant = await this.database.withUserContext(user.userId, async (tx) => {
        const [inserted] = await tx
          .insert(aiMessages)
          .values({
            conversationId: id,
            userId: user.userId,
            role: 'assistant',
            content: normalizeCoachReply(routed.content),
            status: 'completed',
            provider: routed.provider,
            model: routed.model,
            contextSummary: contextBundle ? contextBundle.contextSummary : 'Educational mode (no personal data used).',
            academyRefs: academyRefs.map(({ slug, title, categoryName }) => ({ slug, title, categoryName })),
            promptVersion: AI_PROMPT_VERSION,
          })
          .returning();

        await tx.insert(aiUsageLogs).values({
          userId: user.userId,
          feature: 'coach_chat',
          provider: routed.provider,
          model: routed.model,
          status: 'success',
          fallbackUsed: routed.fallbackUsed,
          latencyMs: routed.latencyMs,
          promptTokens: routed.usage.promptTokens,
          completionTokens: routed.usage.completionTokens,
          promptVersion: AI_PROMPT_VERSION,
        });

        await tx
          .update(aiConversations)
          .set({
            title:
              conv.title === 'New conversation'
                ? safeUserContent.slice(0, 60)
                : conv.title,
            mode: usePersonalized ? 'personalized' : 'educational',
            updatedAt: new Date(),
          })
          .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, user.userId)));

        return inserted;
      });

      return {
        userMessage: serializeMessage(userMsgRow),
        assistantMessage: serializeMessage(savedAssistant),
      };
    } catch (err) {
      const category = err instanceof AiProviderError ? err.category : 'server_error';
      const provider = err instanceof AiProviderError ? err.provider : 'router';
      const status = err instanceof AiProviderError ? err.status : undefined;
      console.warn('[AI Coach] Request failed', {
        provider,
        category,
        status,
        message: err instanceof Error ? err.message : 'Unknown error',
      });
      const failedRow = await this.database.withUserContext(user.userId, async (tx) => {
        const [inserted] = await tx
          .insert(aiMessages)
          .values({
            conversationId: id,
            userId: user.userId,
            role: 'assistant',
            content:
              category === 'unconfigured'
                ? 'AI Credit Coach is not configured with a provider API key yet (or no provider is approved for personalised context). Your message is saved so you can retry once configured.'
                : 'AI Credit Coach is temporarily unavailable. Your message has been saved — please try again shortly.',
            status: 'failed',
            promptVersion: AI_PROMPT_VERSION,
          })
          .returning();

        await tx.insert(aiUsageLogs).values({
          userId: user.userId,
          feature: 'coach_chat',
          provider: err instanceof AiProviderError ? err.provider : 'router',
          model: 'unavailable',
          status: 'failed',
          errorCategory: category,
          fallbackUsed: false,
          latencyMs: 0,
          promptVersion: AI_PROMPT_VERSION,
        });

        return inserted;
      });

      return {
        userMessage: serializeMessage(userMsgRow),
        assistantMessage: serializeMessage(failedRow),
      };
    }
  }

  @Post('messages/:id/feedback')
  async submitFeedback(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ saved: true }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Message id must be a valid UUID' });
    }
    const parsed = AiMessageFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({ code: 'INVALID_FEEDBACK', message: 'Invalid feedback payload' });
    }
    await this.database.withUserContext(user.userId, async (tx) => {
      const [msg] = await tx
        .select({ id: aiMessages.id })
        .from(aiMessages)
        .where(and(eq(aiMessages.id, id), eq(aiMessages.userId, user.userId)))
        .limit(1);
      if (!msg) {
        throw new NotFoundException({ code: 'MESSAGE_NOT_FOUND', message: 'Message not found' });
      }
      await tx
        .insert(aiMessageFeedback)
        .values({
          userId: user.userId,
          messageId: id,
          rating: parsed.data.rating,
          comment: parsed.data.comment ?? null,
        })
        .onConflictDoUpdate({
          target: [aiMessageFeedback.userId, aiMessageFeedback.messageId],
          set: { rating: parsed.data.rating, comment: parsed.data.comment ?? null },
        });
    });
    return { saved: true };
  }

  @Get('plans')
  async listPlans(@CurrentUser() user: AuthUser): Promise<{ items: AiPlanDto[] }> {
    const rows = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(aiPlans)
        .where(eq(aiPlans.userId, user.userId))
        .orderBy(desc(aiPlans.createdAt)),
    );
    return { items: rows.map(serializePlan) };
  }

  @Post('plans/generate')
  async generatePlan(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<AiPlanDto> {
    const parsed = GenerateAiPlanSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({ code: 'INVALID_PLAN_REQUEST', message: 'Please provide a clear goal.' });
    }

    const [consentRow] = await this.database.withUserContext(user.userId, async (tx) =>
      tx.select().from(aiConsents).where(eq(aiConsents.userId, user.userId)).limit(1),
    );
    const usePersonalized =
      parsed.data.usePersonalizedContext && Boolean(consentRow?.personalizedContextEnabled);
    const contextBundle = usePersonalized ? await this.assemblePersonalizedContext(user.userId) : null;

    const systemPrompt = [
      buildPlanSystemPrompt(),
      contextBundle ? `\n<user_context>\n${contextBundle.contextText}\n</user_context>` : '',
    ].join('\n');

    try {
      const routed = await this.router.complete(
        {
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Create a practical educational credit-improvement plan for goal: ${parsed.data.goal}` },
          ],
          maxOutputTokens: this.limits.maxOutputTokens,
          timeoutMs: this.limits.timeoutMs,
          responseFormat: 'json_object',
          temperature: 0.2,
        },
        { requiresPersonalizedData: usePersonalized },
      );

      const raw = JSON.parse(routed.content) as {
        title?: string;
        summary?: string;
        observations?: string[];
        actions?: Array<{
          title?: string;
          description?: string;
          priority?: 'high' | 'medium' | 'low';
          timeframe?: string;
          category?: string;
        }>;
      };

      const proposedActions = (Array.isArray(raw.actions) ? raw.actions : []).slice(0, 5).map((a) => ({
        title: String(a.title ?? 'Review credit habit').slice(0, 160),
        description: String(a.description ?? 'Educational step').slice(0, 500),
        priority: (a.priority === 'high' || a.priority === 'low' ? a.priority : 'medium') as 'high' | 'medium' | 'low',
        timeframe: String(a.timeframe ?? 'This month').slice(0, 60),
        category: String(a.category ?? 'general'),
        accepted: false,
        actionId: null,
      }));

      const [saved] = await this.database.withUserContext(user.userId, async (tx) =>
        tx
          .insert(aiPlans)
          .values({
            userId: user.userId,
            title: String(raw.title ?? `Plan: ${parsed.data.goal}`).slice(0, 160),
            goal: parsed.data.goal,
            summary: String(raw.summary ?? 'Educational habit plan generated for your review.').slice(0, 600),
            observations: (Array.isArray(raw.observations) ? raw.observations : []).slice(0, 6).map(String),
            proposedActions,
            status: 'draft',
            provider: routed.provider,
            model: routed.model,
          })
          .returning(),
      );

      return serializePlan(saved);
    } catch (err) {
      throw new ServiceUnavailableException({
        code: 'AI_PLAN_UNAVAILABLE',
        message:
          err instanceof AiProviderError && err.category === 'unconfigured'
            ? 'AI provider is not configured yet (or not approved for personalised context). You can still use deterministic Recommendations and Action Tracker.'
            : 'Unable to generate an AI plan right now. Please try again later.',
      });
    }
  }

  @Post('plans/:id/accept')
  async acceptPlanActions(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<AiPlanDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Plan id must be a valid UUID' });
    }
    const parsed = AcceptAiPlanActionsSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({ code: 'INVALID_ACTION_INDEXES', message: 'Select at least one action to accept.' });
    }

    const updated = await this.database.withUserContext(user.userId, async (tx) => {
      const [plan] = await tx
        .select()
        .from(aiPlans)
        .where(and(eq(aiPlans.id, id), eq(aiPlans.userId, user.userId)))
        .limit(1);
      if (!plan) {
        throw new NotFoundException({ code: 'PLAN_NOT_FOUND', message: 'Plan not found' });
      }

      const nextActions = [...plan.proposedActions];
      for (const idx of parsed.data.actionIndexes) {
        const item = nextActions[idx];
        if (!item || item.accepted) continue;

        const [createdAction] = await tx
          .insert(creditActions)
          .values({
            userId: user.userId,
            title: item.title,
            category: item.category,
            priority: item.priority,
            status: 'todo',
            note: `${item.description} (${item.timeframe})`.slice(0, 500),
          })
          .returning();

        if (createdAction) {
          await tx.insert(creditActionHistory).values({
            userId: user.userId,
            actionId: createdAction.id,
            fromStatus: null,
            toStatus: 'todo',
            note: `Accepted from AI Plan: ${plan.title}`,
          });
          nextActions[idx] = { ...item, accepted: true, actionId: createdAction.id };
        }
      }

      const [saved] = await tx
        .update(aiPlans)
        .set({
          proposedActions: nextActions,
          status: 'active',
          updatedAt: new Date(),
        })
        .where(and(eq(aiPlans.id, id), eq(aiPlans.userId, user.userId)))
        .returning();
      return saved;
    });

    return serializePlan(updated);
  }
}
