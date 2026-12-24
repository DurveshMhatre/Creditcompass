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
  Query,
  UseGuards,
} from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  ActionCountsDtoSchema,
  ActionHistoryEntryDtoSchema,
  CreateActionSchema,
  CreditActionDtoSchema,
  UpdateActionSchema,
  type ActionCountsDto,
  type ActionHistoryEntryDto,
  type CreditActionDto,
} from '@creditcompass/contracts';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import {
  creditActionHistory,
  creditActions,
  type CreditActionHistoryRow,
  type CreditActionRow,
} from '../db/schema.js';

const UuidSchema = z.string().uuid();

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function serializeAction(row: CreditActionRow): CreditActionDto {
  return CreditActionDtoSchema.parse({
    id: row.id,
    title: row.title,
    category: row.category,
    priority: row.priority,
    status: row.status,
    targetDate: row.targetDate,
    recommendationKey: row.recommendationKey,
    note: row.note,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    version: row.version.toString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function serializeHistory(row: CreditActionHistoryRow): ActionHistoryEntryDto {
  return ActionHistoryEntryDtoSchema.parse({
    id: row.id,
    actionId: row.actionId,
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  });
}

function computeCounts(rows: CreditActionRow[]): ActionCountsDto {
  const today = todayIsoDate();
  let open = 0;
  let completed = 0;
  let skipped = 0;
  let overdue = 0;

  for (const row of rows) {
    if (row.status === 'completed') {
      completed += 1;
    } else if (row.status === 'skipped') {
      skipped += 1;
    } else {
      open += 1;
      if (row.targetDate && row.targetDate < today) {
        overdue += 1;
      }
    }
  }

  return ActionCountsDtoSchema.parse({
    all: rows.length,
    open,
    completed,
    skipped,
    overdue,
  });
}

@Controller('api/v1/actions')
@UseGuards(JwtAuthGuard)
export class ActionsController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
  ): Promise<{ items: CreditActionDto[]; counts: ActionCountsDto }> {
    const rows = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(creditActions)
        .where(eq(creditActions.userId, user.userId))
        .orderBy(desc(creditActions.createdAt)),
    );

    const counts = computeCounts(rows);
    const filtered =
      !status || status === 'all'
        ? rows
        : status === 'open'
          ? rows.filter((r) => r.status === 'todo' || r.status === 'in_progress')
          : rows.filter((r) => r.status === status);

    return {
      items: filtered.map(serializeAction),
      counts,
    };
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() body: unknown): Promise<CreditActionDto> {
    const parsed = CreateActionSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_ACTION',
        message: 'Invalid action payload',
        issues: parsed.error.issues,
      });
    }
    const input = parsed.data;

    const created = await this.database.withUserContext(user.userId, async (tx) => {
      // Idempotent recommendation -> action conversion
      if (input.recommendationKey) {
        const [existing] = await tx
          .select()
          .from(creditActions)
          .where(
            and(
              eq(creditActions.userId, user.userId),
              eq(creditActions.recommendationKey, input.recommendationKey),
            ),
          )
          .limit(1);
        if (existing) {
          return existing;
        }
      }

      const [inserted] = await tx
        .insert(creditActions)
        .values({
          userId: user.userId,
          title: input.title,
          category: input.category,
          priority: input.priority,
          status: 'todo',
          targetDate: input.targetDate ?? null,
          recommendationKey: input.recommendationKey ?? null,
          note: input.note ?? null,
          version: 1n,
        })
        .returning();

      if (inserted) {
        await tx.insert(creditActionHistory).values({
          userId: user.userId,
          actionId: inserted.id,
          fromStatus: null,
          toStatus: 'todo',
          note: input.recommendationKey
            ? `Created from recommendation: ${input.recommendationKey}`
            : 'Created action',
        });
      }

      return inserted;
    });

    return serializeAction(created);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<CreditActionDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Action id must be a valid UUID' });
    }
    const parsed = UpdateActionSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_ACTION_UPDATE',
        message: 'Invalid action update payload',
        issues: parsed.error.issues,
      });
    }
    const input = parsed.data;

    const updated = await this.database.withUserContext(user.userId, async (tx) => {
      const [current] = await tx
        .select()
        .from(creditActions)
        .where(and(eq(creditActions.id, id), eq(creditActions.userId, user.userId)))
        .limit(1);

      if (!current) {
        throw new NotFoundException({ code: 'ACTION_NOT_FOUND', message: 'Action not found' });
      }
      if (current.version.toString() !== input.expectedVersion) {
        throw new ConflictException({
          code: 'VERSION_CONFLICT',
          message: 'This action was modified elsewhere. Refresh and try again.',
        });
      }

      const nextStatus = input.status ?? current.status;
      const now = new Date();
      const nextCompletedAt =
        nextStatus === 'completed'
          ? current.completedAt ?? now
          : input.status !== undefined
            ? null
            : current.completedAt;

      const [saved] = await tx
        .update(creditActions)
        .set({
          title: input.title ?? current.title,
          category: input.category ?? current.category,
          priority: input.priority ?? current.priority,
          status: nextStatus,
          targetDate: input.targetDate !== undefined ? input.targetDate : current.targetDate,
          note: input.note !== undefined ? input.note : current.note,
          completedAt: nextCompletedAt,
          version: sql`${creditActions.version} + 1`,
          updatedAt: now,
        })
        .where(and(eq(creditActions.id, id), eq(creditActions.userId, user.userId)))
        .returning();

      if (nextStatus !== current.status) {
        await tx.insert(creditActionHistory).values({
          userId: user.userId,
          actionId: id,
          fromStatus: current.status,
          toStatus: nextStatus,
          note: input.historyNote ?? null,
        });
      }

      return saved;
    });

    return serializeAction(updated);
  }

  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ deleted: true }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Action id must be a valid UUID' });
    }
    const [deleted] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .delete(creditActions)
        .where(and(eq(creditActions.id, id), eq(creditActions.userId, user.userId)))
        .returning({ id: creditActions.id }),
    );
    if (!deleted) {
      throw new NotFoundException({ code: 'ACTION_NOT_FOUND', message: 'Action not found' });
    }
    return { deleted: true };
  }

  @Get(':id/history')
  async getHistory(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ items: ActionHistoryEntryDto[] }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Action id must be a valid UUID' });
    }
    const rows = await this.database.withUserContext(user.userId, async (tx) => {
      const [owner] = await tx
        .select({ id: creditActions.id })
        .from(creditActions)
        .where(and(eq(creditActions.id, id), eq(creditActions.userId, user.userId)))
        .limit(1);
      if (!owner) {
        throw new NotFoundException({ code: 'ACTION_NOT_FOUND', message: 'Action not found' });
      }
      return tx
        .select()
        .from(creditActionHistory)
        .where(and(eq(creditActionHistory.actionId, id), eq(creditActionHistory.userId, user.userId)))
        .orderBy(desc(creditActionHistory.createdAt));
    });
    return { items: rows.map(serializeHistory) };
  }
}
