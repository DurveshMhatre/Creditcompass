import assert from 'node:assert/strict';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import { DatabaseService } from '../dist/db/database.service.js';
import { academyArticles, academyBookmarks, userProfiles } from '../dist/db/schema.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('PostgreSQL Credit Academy CMS & bookmark RLS isolation', () => {
  const dbUrl = process.env.DATABASE_URL;
  assert.ok(dbUrl, 'DATABASE_URL must be set in apps/api/.env');
  const database = new DatabaseService(dbUrl, 3000);

  after(async () => {
    await database
      .withUserContext(USER_A, async (tx) => {
        await tx.delete(academyBookmarks).where(eq(academyBookmarks.userId, USER_A));
      })
      .catch(() => undefined);
    await database.onModuleDestroy();
  });

  it('allows public read of published articles and blocks non-admin article writes', async () => {
    // Ensure USER_B has a normal profile (app_role = 'user')
    await database.withUserContext(USER_B, async (tx) => {
      await tx
        .insert(userProfiles)
        .values({ id: USER_B, displayName: 'Regular User B' })
        .onConflictDoNothing({ target: userProfiles.id });
    });

    // Public/regular user can read published seeded articles
    const published = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(academyArticles).where(eq(academyArticles.status, 'published')),
    );
    assert.ok(published.length >= 1, 'Expected seeded published Academy articles');

    // Non-admin user MUST be blocked by RLS from inserting CMS articles
    await assert.rejects(() =>
      database.withUserContext(USER_B, async (tx) =>
        tx.insert(academyArticles).values({
          slug: 'unauthorized-rls-probe',
          title: 'Unauthorized',
          summary: 'Should fail RLS',
          categorySlug: 'utilisation',
          bodyMarkdown: 'Blocked by app_role check',
          status: 'published',
        }),
      ),
    );

    // Bookmark isolation: User A bookmarks an article, User B cannot see it
    const targetArticleId = published[0].id;
    await database.withUserContext(USER_A, async (tx) => {
      await tx
        .insert(academyBookmarks)
        .values({ userId: USER_A, articleId: targetArticleId })
        .onConflictDoNothing();
    });
    const bBookmarks = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(academyBookmarks).where(eq(academyBookmarks.userId, USER_A)),
    );
    assert.equal(bBookmarks.length, 0);
  });
});
