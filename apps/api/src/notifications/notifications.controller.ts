import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  RegisterPushTokenSchema,
  UnregisterPushTokenSchema,
  UpdateNotificationCategoryPreferencesSchema,
  type DevicePushTokenDto,
  type NotificationCategoryPreferences,
  type NotificationDeliveryDto,
} from '@creditcompass/contracts';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { sanitizeCategoryPreferences } from './notification-preferences.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Phase 5.2 endpoints layered alongside the existing notifications controller:
 * category preferences, delivery visibility, and push-token lifecycle.
 *
 * Backlog/health aggregates are intentionally not exposed here; they belong to
 * the Phase 5.5 operations surface, not to an end-user route.
 */
@Controller('api/v1/notifications')
@UseGuards(JwtAuthGuard)
export class NotificationDeliveryController {
  constructor(
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  @Get('preferences/categories')
  async getCategoryPreferences(
    @CurrentUser() user: AuthUser,
  ): Promise<{ categoryPreferences: NotificationCategoryPreferences }> {
    const prefs = await this.notifications.getPreferences(user.userId);
    return { categoryPreferences: prefs.categoryPreferences ?? {} };
  }

  @Put('preferences/categories')
  async updateCategoryPreferences(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<{ categoryPreferences: NotificationCategoryPreferences }> {
    const parsed = UpdateNotificationCategoryPreferencesSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_CATEGORY_PREFERENCES',
        message: 'Invalid notification category preferences',
        issues: parsed.error.issues,
      });
    }
    const sanitized = sanitizeCategoryPreferences(parsed.data.categoryPreferences);
    const saved = await this.notifications.updateCategoryPreferences(user.userId, sanitized);
    return { categoryPreferences: saved.categoryPreferences ?? {} };
  }

  @Get('deliveries')
  async listDeliveries(
    @CurrentUser() user: AuthUser,
  ): Promise<{ items: NotificationDeliveryDto[] }> {
    return { items: await this.notifications.listDeliveries(user.userId) };
  }

  @Post('push-tokens')
  async registerPushToken(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<DevicePushTokenDto> {
    const parsed = RegisterPushTokenSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_PUSH_TOKEN',
        message: 'Invalid push token registration',
        issues: parsed.error.issues,
      });
    }
    return this.notifications.registerPushToken(user.userId, parsed.data);
  }

  @Delete('push-tokens')
  async unregisterPushToken(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<{ removed: boolean }> {
    const parsed = UnregisterPushTokenSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_PUSH_TOKEN',
        message: 'Invalid push token payload',
        issues: parsed.error.issues,
      });
    }
    return this.notifications.unregisterPushToken(user.userId, parsed.data);
  }
}
