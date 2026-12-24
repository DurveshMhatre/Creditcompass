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
  Put,
  UseGuards,
} from '@nestjs/common';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  CreateReminderSchema,
  NotificationDtoSchema,
  NotificationPreferencesDtoSchema,
  ReminderDtoSchema,
  UpdateNotificationPreferencesSchema,
  UpdateReminderSchema,
  type NotificationDto,
  type NotificationPreferencesDto,
  type ReminderDto,
} from '@creditcompass/contracts';
import { createMoneyPaise, formatINR } from '@creditcompass/domain';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import {
  notificationPreferences,
  notifications,
  reminders,
  type NotificationPreferencesRow,
  type NotificationRow,
  type ReminderRow,
} from '../db/schema.js';

const UuidSchema = z.string().uuid();

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function advanceDueDate(isoDate: string, recurrence: 'once' | 'weekly' | 'monthly'): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  if (recurrence === 'weekly') {
    dt.setUTCDate(dt.getUTCDate() + 7);
  } else if (recurrence === 'monthly') {
    const targetDay = dt.getUTCDate();
    dt.setUTCDate(1);
    dt.setUTCMonth(dt.getUTCMonth() + 1);
    const maxDay = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
    dt.setUTCDate(Math.min(targetDay, maxDay));
  }
  return dt.toISOString().slice(0, 10);
}

function diffDaysUtc(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

function serializeReminder(row: ReminderRow): ReminderDto {
  return ReminderDtoSchema.parse({
    id: row.id,
    title: row.title,
    reminderType: row.reminderType,
    nextDueDate: row.nextDueDate,
    recurrence: row.recurrence,
    remindDaysBefore: row.remindDaysBefore,
    amountPaise: row.amountPaise !== null ? row.amountPaise.toString() : null,
    currency: row.currency,
    autopayEnabled: row.autopayEnabled,
    status: row.status,
    note: row.note,
    lastCompletedAt: row.lastCompletedAt ? row.lastCompletedAt.toISOString() : null,
    version: row.version.toString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function serializeNotification(row: NotificationRow): NotificationDto {
  return NotificationDtoSchema.parse({
    id: row.id,
    category: row.category,
    title: row.title,
    body: row.body,
    linkHref: row.linkHref,
    isRead: row.isRead,
    createdAt: row.createdAt.toISOString(),
  });
}

function serializePrefs(row: NotificationPreferencesRow | null): NotificationPreferencesDto {
  return NotificationPreferencesDtoSchema.parse({
    inAppEnabled: row ? row.inAppEnabled : true,
    emailEnabled: row ? row.emailEnabled : false,
    pushEnabled: row ? row.pushEnabled : false,
    defaultDaysBefore: row ? row.defaultDaysBefore : 5,
    updatedAt: row ? row.updatedAt.toISOString() : null,
  });
}

@Controller('api/v1/reminders')
@UseGuards(JwtAuthGuard)
export class RemindersController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser): Promise<{ items: ReminderDto[] }> {
    const rows = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(reminders)
        .where(eq(reminders.userId, user.userId))
        .orderBy(asc(reminders.nextDueDate), desc(reminders.createdAt)),
    );
    return { items: rows.map(serializeReminder) };
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() body: unknown): Promise<ReminderDto> {
    const parsed = CreateReminderSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_REMINDER',
        message: 'Invalid reminder payload',
        issues: parsed.error.issues,
      });
    }
    const input = parsed.data;
    const [created] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .insert(reminders)
        .values({
          userId: user.userId,
          title: input.title,
          reminderType: input.reminderType,
          nextDueDate: input.nextDueDate,
          recurrence: input.recurrence,
          remindDaysBefore: input.remindDaysBefore,
          amountPaise: input.amountPaise ? BigInt(input.amountPaise) : null,
          currency: 'INR',
          autopayEnabled: input.autopayEnabled,
          status: 'active',
          note: input.note ?? null,
          version: 1n,
        })
        .returning(),
    );
    return serializeReminder(created);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<ReminderDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Reminder id must be a valid UUID' });
    }
    const parsed = UpdateReminderSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_REMINDER_UPDATE',
        message: 'Invalid reminder update payload',
        issues: parsed.error.issues,
      });
    }
    const input = parsed.data;

    const updated = await this.database.withUserContext(user.userId, async (tx) => {
      const [current] = await tx
        .select()
        .from(reminders)
        .where(and(eq(reminders.id, id), eq(reminders.userId, user.userId)))
        .limit(1);

      if (!current) {
        throw new NotFoundException({ code: 'REMINDER_NOT_FOUND', message: 'Reminder not found' });
      }
      if (current.version.toString() !== input.expectedVersion) {
        throw new ConflictException({
          code: 'VERSION_CONFLICT',
          message: 'This reminder was updated elsewhere. Refresh and try again.',
        });
      }

      const now = new Date();
      let nextDueDate = input.nextDueDate ?? current.nextDueDate;
      let nextStatus = input.status ?? current.status;
      let lastCompletedAt = current.lastCompletedAt;

      if (input.markPaid) {
        lastCompletedAt = now;
        const rec = (input.recurrence ?? current.recurrence) as 'once' | 'weekly' | 'monthly';
        if (rec === 'once') {
          nextStatus = 'completed';
        } else {
          nextDueDate = advanceDueDate(current.nextDueDate, rec);
          nextStatus = 'active';
        }
      }

      const [saved] = await tx
        .update(reminders)
        .set({
          title: input.title ?? current.title,
          nextDueDate,
          recurrence: input.recurrence ?? current.recurrence,
          remindDaysBefore: input.remindDaysBefore ?? current.remindDaysBefore,
          amountPaise:
            input.amountPaise !== undefined
              ? input.amountPaise === null
                ? null
                : BigInt(input.amountPaise)
              : current.amountPaise,
          autopayEnabled: input.autopayEnabled ?? current.autopayEnabled,
          status: nextStatus,
          note: input.note !== undefined ? input.note : current.note,
          lastCompletedAt,
          version: sql`${reminders.version} + 1`,
          updatedAt: now,
        })
        .where(and(eq(reminders.id, id), eq(reminders.userId, user.userId)))
        .returning();

      return saved;
    });

    return serializeReminder(updated);
  }

  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ deleted: true }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Reminder id must be a valid UUID' });
    }
    const [deleted] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .delete(reminders)
        .where(and(eq(reminders.id, id), eq(reminders.userId, user.userId)))
        .returning({ id: reminders.id }),
    );
    if (!deleted) {
      throw new NotFoundException({ code: 'REMINDER_NOT_FOUND', message: 'Reminder not found' });
    }
    return { deleted: true };
  }
}

@Controller('api/v1/notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser): Promise<{ items: NotificationDto[]; unreadCount: number }> {
    const today = todayIsoDate();

    const rows = await this.database.withUserContext(user.userId, async (tx) => {
      const [prefs] = await tx
        .select()
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, user.userId))
        .limit(1);

      const inAppEnabled = prefs ? prefs.inAppEnabled : true;
      if (inAppEnabled) {
        // Idempotently generate in-app notifications for due/upcoming active reminders
        const activeReminders = await tx
          .select()
          .from(reminders)
          .where(and(eq(reminders.userId, user.userId), eq(reminders.status, 'active')));

        for (const rem of activeReminders) {
          const daysAway = diffDaysUtc(today, rem.nextDueDate);
          if (daysAway <= rem.remindDaysBefore) {
            const isDueOrPast = daysAway <= 0;
            const dedupeKey = `rem:${rem.id}:${rem.nextDueDate}:${isDueOrPast ? 'due' : 'upcoming'}`;
            const amtPart =
              rem.amountPaise !== null
                ? ` · ${formatINR(createMoneyPaise(rem.amountPaise))}`
                : '';
            const title = isDueOrPast ? `Reminder due: ${rem.title}` : `Upcoming: ${rem.title}`;
            const body = isDueOrPast
              ? `Due date ${rem.nextDueDate}${amtPart}.${rem.autopayEnabled ? ' Autopay is marked enabled.' : ''}`
              : `Scheduled in ${daysAway} day${daysAway === 1 ? '' : 's'} (${rem.nextDueDate})${amtPart}.`;

            await tx
              .insert(notifications)
              .values({
                userId: user.userId,
                dedupeKey,
                category: isDueOrPast ? 'reminder_due' : 'reminder_upcoming',
                title,
                body,
                linkHref: '/reminders',
                isRead: false,
              })
              .onConflictDoNothing();
          }
        }
      }

      return tx
        .select()
        .from(notifications)
        .where(eq(notifications.userId, user.userId))
        .orderBy(desc(notifications.createdAt))
        .limit(50);
    });

    const items = rows.map(serializeNotification);
    const unreadCount = items.filter((n) => !n.isRead).length;
    return { items, unreadCount };
  }

  @Patch(':id/read')
  async markRead(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<NotificationDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Notification id must be a valid UUID' });
    }
    const [updated] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, id), eq(notifications.userId, user.userId)))
        .returning(),
    );
    if (!updated) {
      throw new NotFoundException({ code: 'NOTIFICATION_NOT_FOUND', message: 'Notification not found' });
    }
    return serializeNotification(updated);
  }

  @Post('read-all')
  async markAllRead(@CurrentUser() user: AuthUser): Promise<{ updatedCount: number }> {
    const updated = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.userId, user.userId), eq(notifications.isRead, false)))
        .returning({ id: notifications.id }),
    );
    return { updatedCount: updated.length };
  }

  @Get('preferences')
  async getPreferences(@CurrentUser() user: AuthUser): Promise<NotificationPreferencesDto> {
    const [row] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .select()
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, user.userId))
        .limit(1),
    );
    return serializePrefs(row ?? null);
  }

  @Put('preferences')
  async updatePreferences(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<NotificationPreferencesDto> {
    const parsed = UpdateNotificationPreferencesSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_PREFERENCES',
        message: 'Invalid notification preferences',
        issues: parsed.error.issues,
      });
    }
    const input = parsed.data;
    const now = new Date();

    const [saved] = await this.database.withUserContext(user.userId, async (tx) =>
      tx
        .insert(notificationPreferences)
        .values({
          userId: user.userId,
          inAppEnabled: input.inAppEnabled ?? true,
          emailEnabled: input.emailEnabled ?? false,
          pushEnabled: input.pushEnabled ?? false,
          defaultDaysBefore: input.defaultDaysBefore ?? 5,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: notificationPreferences.userId,
          set: {
            inAppEnabled: input.inAppEnabled ?? sql`${notificationPreferences.inAppEnabled}`,
            emailEnabled: input.emailEnabled ?? sql`${notificationPreferences.emailEnabled}`,
            pushEnabled: input.pushEnabled ?? sql`${notificationPreferences.pushEnabled}`,
            defaultDaysBefore: input.defaultDaysBefore ?? sql`${notificationPreferences.defaultDaysBefore}`,
            updatedAt: now,
          },
        })
        .returning(),
    );

    return serializePrefs(saved ?? null);
  }
}
