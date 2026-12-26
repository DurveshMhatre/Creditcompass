import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  CreateCreditScoreSchema,
  CreditScoreEntryDtoSchema,
  UpdateCreditScoreSchema,
  type CreditScoreEntryDto,
} from '@creditcompass/contracts';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import { creditScores, type CreditScoreRow } from '../db/schema.js';

const UuidSchema = z.string().uuid();

function serializeScore(row: CreditScoreRow): CreditScoreEntryDto {
  return CreditScoreEntryDtoSchema.parse({
    id: row.id,
    score: row.score,
    provider: row.provider,
    source: row.scoreSource,
    isOfficialBureauScore: row.scoreSource === 'bureau_provided',
    recordedAt: row.recordedAt.toISOString(),
    note: row.note,
    version: row.version.toString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function istDayBounds(iso: string): { dayLabel: string; start: Date; end: Date } {
  const istMs = new Date(iso).getTime() + 5.5 * 60 * 60 * 1000;
  const dayLabel = new Date(istMs).toISOString().slice(0, 10);
  const start = new Date(`${dayLabel}T00:00:00+05:30`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { dayLabel, start, end };
}

@Controller('api/v1/credit-scores')
@UseGuards(JwtAuthGuard)
export class CreditScoresController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser): Promise<{ items: CreditScoreEntryDto[] }> {
    const rows = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(creditScores)
        .where(eq(creditScores.userId, user.userId))
        .orderBy(desc(creditScores.recordedAt), desc(creditScores.createdAt)),
    );
    return { items: rows.map(serializeScore) };
  }

  /**
   * Preserves historical score records by always inserting a new row marked `user_provided`.
   */
  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() body: unknown): Promise<CreditScoreEntryDto> {
    const parsed = CreateCreditScoreSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid credit score payload',
          requestId: 'validation',
        },
      });
    }

    const { dayLabel, start, end } = istDayBounds(parsed.data.recordedAt);

    const created = await this.database.withUserContext(user.userId, async (tx) => {
      const existing = await tx
        .select({ id: creditScores.id })
        .from(creditScores)
        .where(
          and(
            eq(creditScores.userId, user.userId),
            eq(creditScores.provider, parsed.data.provider),
            gte(creditScores.recordedAt, start),
            lt(creditScores.recordedAt, end),
          ),
        )
        .limit(1);

      if (existing.length > 0) {
        throw new ConflictException({
          error: {
            code: 'DAILY_SCORE_LIMIT',
            message: `You already logged a ${parsed.data.provider} score for ${dayLabel}. Edit that entry instead of adding another one today.`,
            requestId: 'daily-limit',
          },
        });
      }

      const [row] = await tx
        .insert(creditScores)
        .values({
          userId: user.userId,
          score: parsed.data.score,
          provider: parsed.data.provider,
          scoreSource: 'user_provided',
          recordedAt: new Date(parsed.data.recordedAt),
          note: parsed.data.note ?? null,
        })
        .returning();
      return row;
    });

    return serializeScore(created);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<CreditScoreEntryDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Score entry not found', requestId: 'not-found' },
      });
    }

    const parsed = UpdateCreditScoreSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid score update payload',
          requestId: 'validation',
        },
      });
    }

    const expectedVersion = BigInt(parsed.data.expectedVersion);

    const updated = await this.database.withUserContext(user.userId, async (tx) => {
      const updates: Partial<typeof creditScores.$inferInsert> = { updatedAt: new Date() };
      if (parsed.data.score !== undefined) updates.score = parsed.data.score;
      if (parsed.data.provider !== undefined) updates.provider = parsed.data.provider;
      if (parsed.data.recordedAt !== undefined) updates.recordedAt = new Date(parsed.data.recordedAt);
      if (parsed.data.note !== undefined) updates.note = parsed.data.note;

      const [row] = await tx
        .update(creditScores)
        .set({ ...updates, version: sql`${creditScores.version} + 1` })
        .where(
          and(
            eq(creditScores.id, id),
            eq(creditScores.userId, user.userId),
            eq(creditScores.version, expectedVersion),
          ),
        )
        .returning();
      return row;
    });

    if (!updated) {
      throw new ConflictException({
        error: {
          code: 'VERSION_CONFLICT',
          message: 'Score entry was modified or does not exist.',
          requestId: 'conflict',
        },
      });
    }

    return serializeScore(updated);
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<{ deleted: true }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Score entry not found', requestId: 'not-found' },
      });
    }

    const [deleted] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .delete(creditScores)
        .where(and(eq(creditScores.id, id), eq(creditScores.userId, user.userId)))
        .returning({ id: creditScores.id }),
    );

    if (!deleted) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Score entry not found', requestId: 'not-found' },
      });
    }

    return { deleted: true };
  }
}
