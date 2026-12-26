import { Inject, Injectable, Optional } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DatabaseService } from '../db/database.service.js';
import {
  academyBookmarks,
  academyProgress,
  aiConsents,
  aiConversations,
  aiMessageFeedback,
  aiMessages,
  aiPlans,
  aiUsageLogs,
  creditAccountBalanceSnapshots,
  creditAccounts,
  creditActionHistory,
  creditActions,
  creditHealthAssessments,
  creditScores,
  devicePushTokens,
  notificationDeliveries,
  notificationPreferences,
  notifications,
  onboardingResponses,
  recommendationStates,
  reminders,
  reportIssues,
  rlsProbeNotes,
  userGoals,
  userProfiles,
  userSessions,
} from '../db/schema.js';

export interface AccountAuthAdminConfig {
  supabaseUrl?: string;
  serviceRoleKey?: string;
}

/** Deletes only rows owned by the verified JWT principal in one RLS transaction. */
@Injectable()
export class AccountService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Optional() @Inject('ACCOUNT_DELETE_AUTH_CONFIG') private readonly authConfig?: AccountAuthAdminConfig,
  ) {}

  async removeAuthIdentity(userId: string): Promise<'removed' | 'founder_run_required'> {
    const baseUrl = this.authConfig?.supabaseUrl?.replace(/\/+$/, '');
    const serviceRoleKey = this.authConfig?.serviceRoleKey?.trim();
    if (!baseUrl || !serviceRoleKey) {
      return 'founder_run_required';
    }
    const response = await fetch(
      `${baseUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
      {
        method: 'DELETE',
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      },
    );
    if (response.ok || response.status === 404) {
      return 'removed';
    }
    throw new Error(`Supabase Auth identity removal failed with status ${response.status}.`);
  }

  async deleteUserAccount(userId: string): Promise<{ deleted: true; deletedTables: string[] }> {
    const deletedTables: string[] = [];

    await this.database.withUserContext(userId, async (tx) => {
      const recordDeletion = async (
        tableName: string,
        deletion: Promise<{ rowCount: number | null }>,
      ): Promise<void> => {
        const result = await deletion;
        if ((result.rowCount ?? 0) > 0) deletedTables.push(tableName);
      };

      // Delete dependent/owned records before their parent profile row.
      await recordDeletion('ai_message_feedback', tx.delete(aiMessageFeedback).where(eq(aiMessageFeedback.userId, userId)));
      await recordDeletion('ai_messages', tx.delete(aiMessages).where(eq(aiMessages.userId, userId)));
      await recordDeletion('ai_conversations', tx.delete(aiConversations).where(eq(aiConversations.userId, userId)));
      await recordDeletion('ai_plans', tx.delete(aiPlans).where(eq(aiPlans.userId, userId)));
      await recordDeletion('ai_usage_logs', tx.delete(aiUsageLogs).where(eq(aiUsageLogs.userId, userId)));
      await recordDeletion('ai_consents', tx.delete(aiConsents).where(eq(aiConsents.userId, userId)));

      await recordDeletion('notification_deliveries', tx.delete(notificationDeliveries).where(eq(notificationDeliveries.userId, userId)));
      await recordDeletion('device_push_tokens', tx.delete(devicePushTokens).where(eq(devicePushTokens.userId, userId)));
      await recordDeletion('notification_preferences', tx.delete(notificationPreferences).where(eq(notificationPreferences.userId, userId)));
      await recordDeletion('notifications', tx.delete(notifications).where(eq(notifications.userId, userId)));
      await recordDeletion('reminders', tx.delete(reminders).where(eq(reminders.userId, userId)));

      await recordDeletion('academy_bookmarks', tx.delete(academyBookmarks).where(eq(academyBookmarks.userId, userId)));
      await recordDeletion('academy_progress', tx.delete(academyProgress).where(eq(academyProgress.userId, userId)));
      await recordDeletion('credit_action_history', tx.delete(creditActionHistory).where(eq(creditActionHistory.userId, userId)));
      await recordDeletion('credit_actions', tx.delete(creditActions).where(eq(creditActions.userId, userId)));
      await recordDeletion('recommendation_states', tx.delete(recommendationStates).where(eq(recommendationStates.userId, userId)));
      await recordDeletion('credit_health_assessments', tx.delete(creditHealthAssessments).where(eq(creditHealthAssessments.userId, userId)));
      await recordDeletion('credit_account_balance_snapshots', tx.delete(creditAccountBalanceSnapshots).where(eq(creditAccountBalanceSnapshots.userId, userId)));
      await recordDeletion('credit_accounts', tx.delete(creditAccounts).where(eq(creditAccounts.userId, userId)));
      await recordDeletion('credit_scores', tx.delete(creditScores).where(eq(creditScores.userId, userId)));
      await recordDeletion('report_issues', tx.delete(reportIssues).where(eq(reportIssues.userId, userId)));
      await recordDeletion('onboarding_responses', tx.delete(onboardingResponses).where(eq(onboardingResponses.userId, userId)));
      await recordDeletion('user_goals', tx.delete(userGoals).where(eq(userGoals.userId, userId)));
      await recordDeletion('rls_probe_notes', tx.delete(rlsProbeNotes).where(eq(rlsProbeNotes.userId, userId)));
      await recordDeletion('user_sessions', tx.delete(userSessions).where(eq(userSessions.userId, userId)));

      const profile = await tx.delete(userProfiles).where(eq(userProfiles.id, userId));
      if ((profile.rowCount ?? 0) > 0) deletedTables.push('user_profiles');
    });

    return { deleted: true, deletedTables };
  }
}
