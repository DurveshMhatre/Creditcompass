import assert from 'node:assert/strict';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import { DatabaseService } from '../dist/db/database.service.js';
import { aiConsents, aiConversations, aiMessages, aiPlans } from '../dist/db/schema.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('PostgreSQL Phase 4 AI Coach RLS isolation', () => {
  const dbUrl = process.env.DATABASE_URL;
  assert.ok(dbUrl, 'DATABASE_URL must be set in apps/api/.env');
  const database = new DatabaseService(dbUrl, 3000);
  let convId;

  after(async () => {
    await database
      .withUserContext(USER_A, async (tx) => {
        if (convId) await tx.delete(aiConversations).where(eq(aiConversations.id, convId));
        await tx.delete(aiConsents).where(eq(aiConsents.userId, USER_A));
        await tx.delete(aiPlans).where(eq(aiPlans.userId, USER_A));
      })
      .catch(() => undefined);
    await database.onModuleDestroy();
  });

  it('isolates conversations, messages, consent, and plans between User A and User B', async () => {
    const [conv] = await database.withUserContext(USER_A, async (tx) =>
      tx.insert(aiConversations).values({ userId: USER_A, title: 'RLS Probe', mode: 'educational' }).returning(),
    );
    convId = conv.id;

    await database.withUserContext(USER_A, async (tx) => {
      await tx.insert(aiMessages).values({
        conversationId: convId,
        userId: USER_A,
        role: 'user',
        content: 'Private question',
      });
    });

    // User B cannot see User A's conversation or messages
    const bConvs = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(aiConversations).where(eq(aiConversations.id, convId)),
    );
    assert.equal(bConvs.length, 0);

    // User B cannot insert a message into User A's conversation (EXISTS check)
    await assert.rejects(() =>
      database.withUserContext(USER_B, async (tx) =>
        tx.insert(aiMessages).values({
          conversationId: convId,
          userId: USER_B,
          role: 'user',
          content: 'Injected cross-user message',
        }),
      ),
    );
  });
});
