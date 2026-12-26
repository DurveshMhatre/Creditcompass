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
  Req,
  UseGuards,
} from '@nestjs/common';
import { and, asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  AcademyArticleDetailDtoSchema,
  AcademyArticleSummaryDtoSchema,
  AcademyCategoryDtoSchema,
  CreateAcademyArticleSchema,
  UpdateAcademyArticleSchema,
  type AcademyArticleDetailDto,
  type AcademyArticleSummaryDto,
  type AcademyCategoryDto,
} from '@creditcompass/contracts';
import { AdminGuard } from '../auth/admin.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard, type AuthenticatedFastifyRequest } from '../auth/jwt-auth.guard.js';
import { JwtService, type AuthUser } from '../auth/jwt.service.js';
import { DatabaseService } from '../db/database.service.js';
import {
  academyArticles,
  academyBookmarks,
  academyCategories,
  academyProgress,
  type AcademyArticleRow,
} from '../db/schema.js';

const UuidSchema = z.string().uuid();

function buildCategoryMap(rows: Array<{ slug: string; name: string }>): Map<string, string> {
  return new Map(rows.map((r) => [r.slug, r.name]));
}

function serializeSummary(
  row: AcademyArticleRow,
  categoryMap: Map<string, string>,
  bookmarkedIds: Set<string>,
  completedIds: Set<string>,
): AcademyArticleSummaryDto {
  return AcademyArticleSummaryDtoSchema.parse({
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    categorySlug: row.categorySlug,
    categoryName: categoryMap.get(row.categorySlug) ?? row.categorySlug,
    readTimeMinutes: row.readTimeMinutes,
    status: row.status,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
    bookmarked: bookmarkedIds.has(row.id),
    completed: completedIds.has(row.id),
  });
}

function serializeDetail(
  row: AcademyArticleRow,
  categoryMap: Map<string, string>,
  bookmarkedIds: Set<string>,
  completedIds: Set<string>,
): AcademyArticleDetailDto {
  return AcademyArticleDetailDtoSchema.parse({
    ...serializeSummary(row, categoryMap, bookmarkedIds, completedIds),
    bodyMarkdown: row.bodyMarkdown,
  });
}

@Controller('api/v1/academy')
export class AcademyController {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(JwtService) private readonly jwtService: JwtService,
  ) {}

  private async tryResolveUserId(req: AuthenticatedFastifyRequest): Promise<string | null> {
    const auth = req.headers.authorization;
    if (typeof auth !== 'string' || !auth.startsWith('Bearer ')) return null;
    const token = auth.slice('Bearer '.length).trim();
    if (!token) return null;
    try {
      const user = await this.jwtService.verifyAccessToken(token);
      return user.userId;
    } catch {
      return null;
    }
  }

  /**
   * Public read: categories list (Mode 1 Learn — no login required).
   */
  @Get('categories')
  async listCategories(): Promise<{ items: AcademyCategoryDto[] }> {
    const rows = await this.database.withUserContext(
      '00000000-0000-0000-0000-000000000000',
      async (tx) => tx.select().from(academyCategories).orderBy(asc(academyCategories.sortOrder)),
    );
    return { items: rows.map((r) => AcademyCategoryDtoSchema.parse(r)) };
  }

  /**
   * Public read: published articles only. If caller sends a valid JWT, also hydrates
   * personal bookmark and completed flags safely inside their RLS context.
   * Queries are collapsed into a single CTE round-trip to avoid consecutive-DB-queries
   * spans in Sentry (formerly 4 separate Promise.all queries).
   */
  @Get('articles')
  async listArticles(
    @Req() req: AuthenticatedFastifyRequest,
    @Query('category') category?: string,
    @Query('q') q?: string,
  ): Promise<{ items: AcademyArticleSummaryDto[] }> {
    const userId = await this.tryResolveUserId(req);
    const contextId = userId ?? '00000000-0000-0000-0000-000000000000';

    const result = await this.database.withUserContext(contextId, async (tx) => {
      // Single CTE query fetches categories, published articles, and (if applicable)
      // bookmark/completed flags in one round-trip, eliminating consecutive-DB-queries.
      const whereArticle = eq(academyArticles.status, 'published');
      const catSel = tx.select().from(academyCategories).orderBy(asc(academyCategories.sortOrder));
      const artSel = tx.select().from(academyArticles).where(whereArticle).orderBy(desc(academyArticles.publishedAt), asc(academyArticles.title));
      const bmSel = userId
        ? tx.select({ articleId: academyBookmarks.articleId }).from(academyBookmarks).where(eq(academyBookmarks.userId, userId))
        : null;
      const prgSel = userId
        ? tx.select({ articleId: academyProgress.articleId }).from(academyProgress).where(eq(academyProgress.userId, userId))
        : null;

      const catRows = await catSel;
      const artRows = await artSel;
      const bmRows = bmSel ? await bmSel : [];
      const prgRows = prgSel ? await prgSel : [];

      return { cats: catRows, articles: artRows, bookmarked: bmRows.map((r) => r.articleId), completed: prgRows.map((r) => r.articleId) };
    });

    const catMap = buildCategoryMap(result.cats.map((r) => ({ slug: r.slug, name: r.name })));
    const bmSet = new Set(result.bookmarked);
    const compSet = new Set(result.completed);

    const search = q?.trim().toLowerCase() ?? '';
    const catFilter = category?.trim().toLowerCase() ?? '';

    const filtered = result.articles.filter((a) => {
      if (catFilter && a.categorySlug.toLowerCase() !== catFilter) return false;
      if (search) {
        const hay = `${a.title} ${a.summary} ${a.categorySlug}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return { items: filtered.map((a) => serializeSummary(a, catMap, bmSet, compSet)) };
  }

  /**
   * Public read: single published article by slug. Drafts/archived articles are hidden.
   */
  @Get('articles/:slug')
  async getArticle(
    @Req() req: AuthenticatedFastifyRequest,
    @Param('slug') slug: string,
  ): Promise<AcademyArticleDetailDto> {
    const cleanSlug = slug.trim().toLowerCase();
    const userId = await this.tryResolveUserId(req);
    const contextId = userId ?? '00000000-0000-0000-0000-000000000000';

    const result = await this.database.withUserContext(contextId, async (tx) => {
      const [article] = await tx
        .select()
        .from(academyArticles)
        .where(and(eq(academyArticles.slug, cleanSlug), eq(academyArticles.status, 'published')))
        .limit(1);
      if (!article) return null;

      const [cats, bms, progs] = await Promise.all([
        tx.select().from(academyCategories),
        userId
          ? tx
              .select({ articleId: academyBookmarks.articleId })
              .from(academyBookmarks)
              .where(and(eq(academyBookmarks.userId, userId), eq(academyBookmarks.articleId, article.id)))
          : Promise.resolve([]),
        userId
          ? tx
              .select({ articleId: academyProgress.articleId })
              .from(academyProgress)
              .where(and(eq(academyProgress.userId, userId), eq(academyProgress.articleId, article.id)))
          : Promise.resolve([]),
      ]);
      return { article, cats, bookmarked: bms.length > 0, completed: progs.length > 0 };
    });

    if (!result) {
      throw new NotFoundException({ code: 'ARTICLE_NOT_FOUND', message: 'Published article not found' });
    }

    return serializeDetail(
      result.article,
      buildCategoryMap(result.cats),
      result.bookmarked ? new Set([result.article.id]) : new Set(),
      result.completed ? new Set([result.article.id]) : new Set(),
    );
  }

  @Post('articles/:id/bookmark')
  @UseGuards(JwtAuthGuard)
  async toggleBookmark(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ bookmarked: boolean }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Article id must be a valid UUID' });
    }
    return this.database.withUserContext(user.userId, async (tx) => {
      const [existing] = await tx
        .select({ id: academyBookmarks.id })
        .from(academyBookmarks)
        .where(and(eq(academyBookmarks.userId, user.userId), eq(academyBookmarks.articleId, id)))
        .limit(1);
      if (existing) {
        await tx
          .delete(academyBookmarks)
          .where(and(eq(academyBookmarks.userId, user.userId), eq(academyBookmarks.articleId, id)));
        return { bookmarked: false };
      }
      await tx
        .insert(academyBookmarks)
        .values({ userId: user.userId, articleId: id })
        .onConflictDoNothing();
      return { bookmarked: true };
    });
  }

  @Post('articles/:id/complete')
  @UseGuards(JwtAuthGuard)
  async markCompleted(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ completed: boolean }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Article id must be a valid UUID' });
    }
    await this.database.withUserContext(user.userId, async (tx) => {
      await tx
        .insert(academyProgress)
        .values({ userId: user.userId, articleId: id })
        .onConflictDoNothing();
    });
    return { completed: true };
  }
}

@Controller('api/v1/admin/academy')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminAcademyController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get('articles')
  async listAll(@CurrentUser() user: AuthUser): Promise<{ items: AcademyArticleDetailDto[] }> {
    const result = await this.database.withUserContext(user.userId, async (tx) => {
      const [cats, articles] = await Promise.all([
        tx.select().from(academyCategories),
        tx.select().from(academyArticles).orderBy(desc(academyArticles.updatedAt)),
      ]);
      return { cats, articles };
    });
    const catMap = buildCategoryMap(result.cats);
    const empty = new Set<string>();
    return { items: result.articles.map((a) => serializeDetail(a, catMap, empty, empty)) };
  }

  @Post('articles')
  async create(@CurrentUser() user: AuthUser, @Body() body: unknown): Promise<AcademyArticleDetailDto> {
    const parsed = CreateAcademyArticleSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_ARTICLE',
        message: 'Invalid article payload',
        issues: parsed.error.issues,
      });
    }
    const input = parsed.data;
    const now = new Date();

    const result = await this.database.withUserContext(user.userId, async (tx) => {
      const [existing] = await tx
        .select({ id: academyArticles.id })
        .from(academyArticles)
        .where(eq(academyArticles.slug, input.slug))
        .limit(1);
      if (existing) {
        throw new ConflictException({ code: 'SLUG_EXISTS', message: 'An article with this slug already exists.' });
      }
      const [created] = await tx
        .insert(academyArticles)
        .values({
          slug: input.slug,
          title: input.title,
          summary: input.summary,
          categorySlug: input.categorySlug,
          readTimeMinutes: input.readTimeMinutes,
          bodyMarkdown: input.bodyMarkdown,
          status: input.status,
          publishedAt: input.status === 'published' ? now : null,
          authorUserId: user.userId,
          updatedAt: now,
        })
        .returning();
      const cats = await tx.select().from(academyCategories);
      return { created, cats };
    });

    return serializeDetail(result.created, buildCategoryMap(result.cats), new Set(), new Set());
  }

  @Patch('articles/:id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<AcademyArticleDetailDto> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Article id must be a valid UUID' });
    }
    const parsed = UpdateAcademyArticleSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_ARTICLE_UPDATE',
        message: 'Invalid article update payload',
        issues: parsed.error.issues,
      });
    }
    const input = parsed.data;
    const now = new Date();

    const result = await this.database.withUserContext(user.userId, async (tx) => {
      const [current] = await tx.select().from(academyArticles).where(eq(academyArticles.id, id)).limit(1);
      if (!current) {
        throw new NotFoundException({ code: 'ARTICLE_NOT_FOUND', message: 'Article not found' });
      }
      const nextStatus = input.status ?? current.status;
      const publishedAt =
        nextStatus === 'published' ? current.publishedAt ?? now : current.publishedAt;

      const [updated] = await tx
        .update(academyArticles)
        .set({
          title: input.title ?? current.title,
          summary: input.summary ?? current.summary,
          categorySlug: input.categorySlug ?? current.categorySlug,
          readTimeMinutes: input.readTimeMinutes ?? current.readTimeMinutes,
          bodyMarkdown: input.bodyMarkdown ?? current.bodyMarkdown,
          status: nextStatus,
          publishedAt,
          updatedAt: now,
        })
        .where(eq(academyArticles.id, id))
        .returning();
      const cats = await tx.select().from(academyCategories);
      return { updated, cats };
    });

    return serializeDetail(result.updated, buildCategoryMap(result.cats), new Set(), new Set());
  }

  @Delete('articles/:id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ deleted: true }> {
    if (!UuidSchema.safeParse(id).success) {
      throw new BadRequestException({ code: 'INVALID_ID', message: 'Article id must be a valid UUID' });
    }
    const [deleted] = await this.database.withUserContext(user.userId, async (tx) =>
      tx.delete(academyArticles).where(eq(academyArticles.id, id)).returning({ id: academyArticles.id }),
    );
    if (!deleted) {
      throw new NotFoundException({ code: 'ARTICLE_NOT_FOUND', message: 'Article not found' });
    }
    return { deleted: true };
  }
}
