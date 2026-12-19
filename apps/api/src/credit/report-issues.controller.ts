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
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  CreateReportIssueSchema,
  ReportIssueDtoSchema,
  UpdateReportIssueSchema,
  type ReportIssueDto,
} from '@creditcompass/contracts';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import { reportIssues, type ReportIssueRow } from '../db/schema.js';

const UuidSchema = z.string().uuid();

function serializeIssue(row: ReportIssueRow): ReportIssueDto {
  return ReportIssueDtoSchema.parse({
    id: row.id,
    category: row.category,
    title: row.title,
    description: row.description,
    evidenceRef: row.evidenceRef,
    status: row.status,
    version: row.version.toString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

@Controller('api/v1/report-issues')
@UseGuards(JwtAuthGuard)
export class ReportIssuesController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser): Promise<{ items: ReportIssueDto[] }> {
    const rows = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(reportIssues)
        .where(eq(reportIssues.userId, user.userId))
        .orderBy(desc(reportIssues.createdAt)),
    );
    return { items: rows.map(serializeIssue) };
  }

  /**
   * Internal discrepancy tracking only — does NOT submit disputes to any credit bureau.
   */
  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() body: unknown): Promise<ReportIssueDto> {
    const parsed = CreateReportIssueSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid report issue payload',
          requestId: 'validation',
        },
      });
    }

    const [created] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .insert(reportIssues)
        .values({
          userId: user.userId,
          category: parsed.data.category,
          title: parsed.data.title,
          description: parsed.data.description,
          evidenceRef: parsed.data.evidenceRef ?? null,
          status: 'open',
        })
        .returning(),
    );

    return serializeIssue(created);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<ReportIssueDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Issue not found', requestId: 'not-found' },
      });
    }

    const parsed = UpdateReportIssueSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid issue update payload',
          requestId: 'validation',
        },
      });
    }

    const expectedVersion = BigInt(parsed.data.expectedVersion);

    const updated = await this.database.withUserContext(user.userId, async (tx) => {
      const updates: Partial<typeof reportIssues.$inferInsert> = { updatedAt: new Date() };
      if (parsed.data.status !== undefined) updates.status = parsed.data.status;
      if (parsed.data.title !== undefined) updates.title = parsed.data.title;
      if (parsed.data.description !== undefined) updates.description = parsed.data.description;
      if (parsed.data.evidenceRef !== undefined) updates.evidenceRef = parsed.data.evidenceRef;

      const [row] = await tx
        .update(reportIssues)
        .set({ ...updates, version: sql`${reportIssues.version} + 1` })
        .where(
          and(
            eq(reportIssues.id, id),
            eq(reportIssues.userId, user.userId),
            eq(reportIssues.version, expectedVersion),
          ),
        )
        .returning();
      return row;
    });

    if (!updated) {
      throw new ConflictException({
        error: {
          code: 'VERSION_CONFLICT',
          message: 'Issue was modified or does not exist.',
          requestId: 'conflict',
        },
      });
    }

    return serializeIssue(updated);
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<{ deleted: true }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Issue not found', requestId: 'not-found' },
      });
    }

    const [deleted] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .delete(reportIssues)
        .where(and(eq(reportIssues.id, id), eq(reportIssues.userId, user.userId)))
        .returning({ id: reportIssues.id }),
    );

    if (!deleted) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Issue not found', requestId: 'not-found' },
      });
    }

    return { deleted: true };
  }
}
