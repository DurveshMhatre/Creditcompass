import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  ActiveSessionDtoSchema,
  SessionHeartbeatInputSchema,
  type ActiveSessionDto,
} from '@creditcompass/contracts';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import { userSessions, type UserSessionRow } from '../db/schema.js';

const UuidSchema = z.string().uuid();

function serializeSession(row: UserSessionRow): ActiveSessionDto {
  return ActiveSessionDtoSchema.parse({
    id: row.id,
    deviceKey: row.deviceKey,
    platform: row.platform,
    deviceLabel: row.deviceLabel,
    lastActiveAt: row.lastActiveAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  });
}

@Controller('api/v1/sessions')
@UseGuards(JwtAuthGuard)
export class SessionsController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser): Promise<{ items: ActiveSessionDto[] }> {
    const rows = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(userSessions)
        .where(eq(userSessions.userId, user.userId))
        .orderBy(desc(userSessions.lastActiveAt)),
    );
    return { items: rows.map(serializeSession) };
  }

  @Post('heartbeat')
  async heartbeat(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<{ items: ActiveSessionDto[] }> {
    const parsed = SessionHeartbeatInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid session heartbeat payload',
          requestId: 'validation',
        },
      });
    }

    const now = new Date();
    const rows = await this.database.withUserContext(user.userId, async (tx) => {
      await tx
        .insert(userSessions)
        .values({
          userId: user.userId,
          deviceKey: parsed.data.deviceKey,
          platform: parsed.data.platform,
          deviceLabel: parsed.data.deviceLabel,
          lastActiveAt: now,
        })
        .onConflictDoUpdate({
          target: [userSessions.userId, userSessions.deviceKey],
          set: {
            platform: parsed.data.platform,
            deviceLabel: parsed.data.deviceLabel,
            lastActiveAt: now,
          },
        });

      return tx
        .select()
        .from(userSessions)
        .where(eq(userSessions.userId, user.userId))
        .orderBy(desc(userSessions.lastActiveAt));
    });

    return { items: rows.map(serializeSession) };
  }

  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ deleted: true }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Session not found', requestId: 'not-found' },
      });
    }

    const [deleted] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .delete(userSessions)
        .where(and(eq(userSessions.id, id), eq(userSessions.userId, user.userId)))
        .returning({ id: userSessions.id }),
    );

    if (!deleted) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Session not found', requestId: 'not-found' },
      });
    }

    return { deleted: true };
  }
}
