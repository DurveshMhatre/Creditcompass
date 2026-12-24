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
  AggregateUtilisationDtoSchema,
  BalanceSnapshotDtoSchema,
  CreateBalanceSnapshotSchema,
  CreateCreditAccountSchema,
  CreditAccountDtoSchema,
  UpdateCreditAccountSchema,
  type AggregateUtilisationDto,
  type BalanceSnapshotDto,
  type CreditAccountDto,
} from '@creditcompass/contracts';
import {
  calculateAccountUtilisation,
  calculateAggregateUtilisation,
  type CreditAccountStatus,
  type CreditAccountType,
} from '@creditcompass/domain';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import {
  creditAccountBalanceSnapshots,
  creditAccounts,
  type BalanceSnapshotRow,
  type CreditAccountRow,
} from '../db/schema.js';

const UuidSchema = z.string().uuid();

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function serializeAccount(row: CreditAccountRow): CreditAccountDto {
  const util = calculateAccountUtilisation({
    accountType: row.accountType as CreditAccountType,
    status: row.accountStatus as CreditAccountStatus,
    isSample: row.isSample,
    outstandingBalancePaise: row.outstandingBalancePaise,
    creditLimitPaise: row.creditLimitPaise,
  });

  return CreditAccountDtoSchema.parse({
    id: row.id,
    accountType: row.accountType,
    providerName: row.providerName,
    displayName: row.displayName,
    creditLimitPaise: row.creditLimitPaise !== null ? row.creditLimitPaise.toString() : null,
    outstandingBalancePaise: row.outstandingBalancePaise.toString(),
    minimumDuePaise: row.minimumDuePaise !== null ? row.minimumDuePaise.toString() : null,
    emiAmountPaise: row.emiAmountPaise !== null ? row.emiAmountPaise.toString() : null,
    currency: row.currency,
    dueDay: row.dueDay,
    accountStatus: row.accountStatus,
    isSample: row.isSample,
    note: row.note,
    utilisationPercent: util.percentage,
    availableCreditPaise: util.availableCreditPaise !== null ? util.availableCreditPaise.toString() : null,
    isOverLimit: util.isOverLimit,
    version: row.version.toString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function serializeSnapshot(row: BalanceSnapshotRow): BalanceSnapshotDto {
  return BalanceSnapshotDtoSchema.parse({
    id: row.id,
    creditAccountId: row.creditAccountId,
    balancePaise: row.balancePaise.toString(),
    effectiveDate: row.effectiveDate,
    source: row.source === 'sample' ? 'sample' : 'user_provided',
    createdAt: row.createdAt.toISOString(),
  });
}

@Controller('api/v1/credit-accounts')
@UseGuards(JwtAuthGuard)
export class CreditAccountsController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get('utilisation')
  async getUtilisation(@CurrentUser() user: AuthUser): Promise<AggregateUtilisationDto> {
    const rows = await this.database.withUserContext(user.userId, async (tx) =>
      tx.select().from(creditAccounts).where(eq(creditAccounts.userId, user.userId)),
    );

    const agg = calculateAggregateUtilisation(
      rows.map((r) => ({
        accountType: r.accountType as CreditAccountType,
        status: r.accountStatus as CreditAccountStatus,
        isSample: r.isSample,
        outstandingBalancePaise: r.outstandingBalancePaise,
        creditLimitPaise: r.creditLimitPaise,
      })),
    );

    return AggregateUtilisationDtoSchema.parse({
      includedCount: agg.includedCount,
      excludedCount: agg.excludedCount,
      totalBalancePaise: agg.totalBalancePaise.toString(),
      totalLimitPaise: agg.totalLimitPaise.toString(),
      availableCreditPaise: agg.availableCreditPaise !== null ? agg.availableCreditPaise.toString() : null,
      percentage: agg.percentage,
      isOverLimit: agg.isOverLimit,
      band: agg.band,
      limitationNote: agg.limitationNote,
    });
  }

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query('includeArchived') includeArchived?: string,
  ): Promise<{ items: CreditAccountDto[] }> {
    const rows = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(creditAccounts)
        .where(eq(creditAccounts.userId, user.userId))
        .orderBy(desc(creditAccounts.updatedAt)),
    );

    const filtered =
      includeArchived === 'true'
        ? rows
        : rows.filter((r) => r.accountStatus !== 'archived');

    return { items: filtered.map(serializeAccount) };
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() body: unknown): Promise<CreditAccountDto> {
    const parsed = CreateCreditAccountSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid credit account payload',
          requestId: 'validation',
        },
      });
    }

    const effectiveDate = parsed.data.effectiveDate ?? todayIsoDate();
    const isSample = parsed.data.isSample ?? false;
    const balancePaise = BigInt(parsed.data.outstandingBalancePaise);

    const created = await this.database.withUserContext(user.userId, async (tx) => {
      const [row] = await tx
        .insert(creditAccounts)
        .values({
          userId: user.userId,
          accountType: parsed.data.accountType,
          providerName: parsed.data.providerName?.trim() || null,
          displayName: parsed.data.displayName,
          creditLimitPaise:
            parsed.data.creditLimitPaise !== undefined && parsed.data.creditLimitPaise !== null
              ? BigInt(parsed.data.creditLimitPaise)
              : null,
          outstandingBalancePaise: balancePaise,
          minimumDuePaise:
            parsed.data.minimumDuePaise !== undefined && parsed.data.minimumDuePaise !== null
              ? BigInt(parsed.data.minimumDuePaise)
              : null,
          emiAmountPaise:
            parsed.data.emiAmountPaise !== undefined && parsed.data.emiAmountPaise !== null
              ? BigInt(parsed.data.emiAmountPaise)
              : null,
          currency: 'INR',
          dueDay: parsed.data.dueDay ?? null,
          accountStatus: 'active',
          isSample,
          note: parsed.data.note?.trim() || null,
        })
        .returning();

      // Always record the initial balance snapshot from submitted balance and effective date.
      await tx
        .insert(creditAccountBalanceSnapshots)
        .values({
          userId: user.userId,
          creditAccountId: row.id,
          balancePaise,
          effectiveDate,
          source: isSample ? 'sample' : 'user_provided',
        })
        .onConflictDoUpdate({
          target: [
            creditAccountBalanceSnapshots.creditAccountId,
            creditAccountBalanceSnapshots.effectiveDate,
          ],
          set: { balancePaise },
        });

      return row;
    });

    return serializeAccount(created);
  }

  @Delete('samples/reset')
  async resetSamples(@CurrentUser() user: AuthUser): Promise<{ deletedCount: number }> {
    const deleted = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .delete(creditAccounts)
        .where(and(eq(creditAccounts.userId, user.userId), eq(creditAccounts.isSample, true)))
        .returning({ id: creditAccounts.id }),
    );
    return { deletedCount: deleted.length };
  }

  @Get(':id')
  async getById(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<CreditAccountDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Account not found', requestId: 'not-found' },
      });
    }

    const [row] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(creditAccounts)
        .where(and(eq(creditAccounts.id, id), eq(creditAccounts.userId, user.userId))),
    );

    if (!row) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Account not found', requestId: 'not-found' },
      });
    }

    return serializeAccount(row);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<CreditAccountDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Account not found', requestId: 'not-found' },
      });
    }

    const parsed = UpdateCreditAccountSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid credit account update payload',
          requestId: 'validation',
        },
      });
    }

    const expectedVersion = BigInt(parsed.data.expectedVersion);
    const effectiveDate = parsed.data.effectiveDate ?? todayIsoDate();

    const updated = await this.database.withUserContext(user.userId, async (tx) => {
      const updates: Partial<typeof creditAccounts.$inferInsert> = { updatedAt: new Date() };
      if (parsed.data.providerName !== undefined) updates.providerName = parsed.data.providerName;
      if (parsed.data.displayName !== undefined) updates.displayName = parsed.data.displayName;
      if (parsed.data.creditLimitPaise !== undefined) {
        updates.creditLimitPaise =
          parsed.data.creditLimitPaise !== null ? BigInt(parsed.data.creditLimitPaise) : null;
      }
      if (parsed.data.outstandingBalancePaise !== undefined) {
        updates.outstandingBalancePaise = BigInt(parsed.data.outstandingBalancePaise);
      }
      if (parsed.data.minimumDuePaise !== undefined) {
        updates.minimumDuePaise =
          parsed.data.minimumDuePaise !== null ? BigInt(parsed.data.minimumDuePaise) : null;
      }
      if (parsed.data.emiAmountPaise !== undefined) {
        updates.emiAmountPaise =
          parsed.data.emiAmountPaise !== null ? BigInt(parsed.data.emiAmountPaise) : null;
      }
      if (parsed.data.dueDay !== undefined) updates.dueDay = parsed.data.dueDay;
      if (parsed.data.accountStatus !== undefined) updates.accountStatus = parsed.data.accountStatus;
      if (parsed.data.note !== undefined) updates.note = parsed.data.note;

      const [row] = await tx
        .update(creditAccounts)
        .set({ ...updates, version: sql`${creditAccounts.version} + 1` })
        .where(
          and(
            eq(creditAccounts.id, id),
            eq(creditAccounts.userId, user.userId),
            eq(creditAccounts.version, expectedVersion),
          ),
        )
        .returning();

      if (!row) return null;

      // Preserve balance history: upsert snapshot for effectiveDate when balance is updated.
      if (parsed.data.outstandingBalancePaise !== undefined) {
        await tx
          .insert(creditAccountBalanceSnapshots)
          .values({
            userId: user.userId,
            creditAccountId: row.id,
            balancePaise: BigInt(parsed.data.outstandingBalancePaise),
            effectiveDate,
            source: row.isSample ? 'sample' : 'user_provided',
          })
          .onConflictDoUpdate({
            target: [
              creditAccountBalanceSnapshots.creditAccountId,
              creditAccountBalanceSnapshots.effectiveDate,
            ],
            set: { balancePaise: BigInt(parsed.data.outstandingBalancePaise) },
          });
      }

      return row;
    });

    if (!updated) {
      throw new ConflictException({
        error: {
          code: 'VERSION_CONFLICT',
          message: 'Account was modified elsewhere or does not exist.',
          requestId: 'conflict',
        },
      });
    }

    return serializeAccount(updated);
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<{ deleted: true }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Account not found', requestId: 'not-found' },
      });
    }

    const [deleted] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .delete(creditAccounts)
        .where(and(eq(creditAccounts.id, id), eq(creditAccounts.userId, user.userId)))
        .returning({ id: creditAccounts.id }),
    );

    if (!deleted) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Account not found', requestId: 'not-found' },
      });
    }

    return { deleted: true };
  }

  @Get(':id/snapshots')
  async listSnapshots(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ items: BalanceSnapshotDto[] }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Account not found', requestId: 'not-found' },
      });
    }

    const rows = await this.database.withUserContext(user.userId, async (tx) => {
      const [acct] = await tx
        .select({ id: creditAccounts.id })
        .from(creditAccounts)
        .where(and(eq(creditAccounts.id, id), eq(creditAccounts.userId, user.userId)));
      if (!acct) return null;

      return tx
        .select()
        .from(creditAccountBalanceSnapshots)
        .where(
          and(
            eq(creditAccountBalanceSnapshots.creditAccountId, id),
            eq(creditAccountBalanceSnapshots.userId, user.userId),
          ),
        )
        .orderBy(desc(creditAccountBalanceSnapshots.effectiveDate));
    });

    if (rows === null) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Account not found', requestId: 'not-found' },
      });
    }

    return { items: rows.map(serializeSnapshot) };
  }

  @Post(':id/snapshots')
  async upsertSnapshot(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<BalanceSnapshotDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Account not found', requestId: 'not-found' },
      });
    }

    const parsed = CreateBalanceSnapshotSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid balance snapshot payload',
          requestId: 'validation',
        },
      });
    }

    const snapshot = await this.database.withUserContext(user.userId, async (tx) => {
      const [acct] = await tx
        .select({ id: creditAccounts.id, isSample: creditAccounts.isSample })
        .from(creditAccounts)
        .where(and(eq(creditAccounts.id, id), eq(creditAccounts.userId, user.userId)));
      if (!acct) return null;

      const [row] = await tx
        .insert(creditAccountBalanceSnapshots)
        .values({
          userId: user.userId,
          creditAccountId: id,
          balancePaise: BigInt(parsed.data.balancePaise),
          effectiveDate: parsed.data.effectiveDate,
          source: acct.isSample ? 'sample' : 'user_provided',
        })
        .onConflictDoUpdate({
          target: [
            creditAccountBalanceSnapshots.creditAccountId,
            creditAccountBalanceSnapshots.effectiveDate,
          ],
          set: { balancePaise: BigInt(parsed.data.balancePaise) },
        })
        .returning();

      return row;
    });

    if (!snapshot) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Account not found', requestId: 'not-found' },
      });
    }

    return serializeSnapshot(snapshot);
  }
}
