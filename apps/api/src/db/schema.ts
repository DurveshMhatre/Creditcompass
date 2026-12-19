import { bigint, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Minimal Phase 1 fixture table used to verify Drizzle queries, integer paise storage,
 * and PostgreSQL RLS isolation (Phase 1.7). Full product schema begins in Phase 2+.
 */
export const rlsProbeNotes = pgTable('rls_probe_notes', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  label: text('label').notNull(),
  amountPaise: bigint('amount_paise', { mode: 'bigint' }).notNull().default(0n),
  currency: text('currency').notNull().default('INR'),
  version: bigint('version', { mode: 'bigint' }).notNull().default(1n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type RlsProbeNote = typeof rlsProbeNotes.$inferSelect;
export type NewRlsProbeNote = typeof rlsProbeNotes.$inferInsert;
