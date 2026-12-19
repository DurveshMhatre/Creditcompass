import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import { rlsProbeNotes } from '../db/schema.js';

const CreateProbeSchema = z.object({
  label: z.string().trim().min(1).max(120),
  amountPaise: z.number().int().min(0).default(0),
});

const UuidParamSchema = z.string().uuid();

function serializeNote(row: typeof rlsProbeNotes.$inferSelect) {
  return {
    id: row.id,
    label: row.label,
    amountPaise: row.amountPaise.toString(),
    currency: row.currency,
    version: row.version.toString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Controller('api/v1/rls-probe')
@UseGuards(JwtAuthGuard)
export class RlsProbeController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const rows = await this.database.withUserContext(user.userId, async (tx) => {
      return tx.select().from(rlsProbeNotes).where(eq(rlsProbeNotes.userId, user.userId));
    });
    return { items: rows.map(serializeNote) };
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const parsed = CreateProbeSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid probe note payload',
          requestId: 'validation',
        },
      });
    }

    const [created] = await this.database.withUserContext(user.userId, async (tx) => {
      return tx
        .insert(rlsProbeNotes)
        .values({
          userId: user.userId,
          label: parsed.data.label,
          amountPaise: BigInt(parsed.data.amountPaise),
          currency: 'INR',
        })
        .returning();
    });

    return serializeNote(created);
  }

  @Get(':id')
  async getById(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const parsedId = UuidParamSchema.safeParse(id);
    if (!parsedId.success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Record not found', requestId: 'not-found' },
      });
    }

    const [row] = await this.database.withUserContext(user.userId, async (tx) => {
      return tx.select().from(rlsProbeNotes).where(eq(rlsProbeNotes.id, parsedId.data));
    });

    // Returns 404 (not 403) when record belongs to another user or does not exist.
    if (!row) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Record not found', requestId: 'not-found' },
      });
    }

    return serializeNote(row);
  }
}
