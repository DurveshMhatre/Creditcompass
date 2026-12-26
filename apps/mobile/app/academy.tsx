import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import type { AcademyArticleSummaryDto, AcademyCategoryDto } from '@creditcompass/contracts';
import {
  Card,
  EmptyState,
  Header,
  Icon,
  InlineAlert,
  Pill,
  Screen,
  StitchText,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import {
  createThemedStyles,
  fontFamilies,
  stitchColors,
  stitchLayout,
  stitchRadius,
} from '../src/theme/stitch';

export default function AcademyScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [categories, setCategories] = useState<AcademyCategoryDto[]>([]);
  const [articles, setArticles] = useState<AcademyArticleSummaryDto[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyBookmarkId, setBusyBookmarkId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadSeq = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (isRefresh = false) => {
      const seq = ++loadSeq.current;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [cats, arts] = await Promise.all([
          client.listAcademyCategories(),
          client.listAcademyArticles({
            category: selectedCategory || undefined,
            q: debouncedSearch || undefined,
          }),
        ]);
        if (seq !== loadSeq.current) return;
        setCategories(cats);
        setArticles(arts);
      } catch (err) {
        if (seq !== loadSeq.current) return;
        setError(getApiErrorMessage(err, 'Unable to load Credit Academy.'));
      } finally {
        if (seq === loadSeq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [client, debouncedSearch, selectedCategory],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  async function toggleBookmark(article: AcademyArticleSummaryDto) {
    if (!session || busyBookmarkId) return;
    setBusyBookmarkId(article.id);
    setError(null);
    try {
      const result = await client.toggleAcademyBookmark(article.id);
      setArticles((prev) =>
        prev.map((item) =>
          item.id === article.id ? { ...item, bookmarked: result.bookmarked } : item,
        ),
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update bookmark.'));
    } finally {
      setBusyBookmarkId(null);
    }
  }

  const savedCount = useMemo(
    () => articles.filter((item) => item.bookmarked).length,
    [articles],
  );

  const featuredArticle = !loading && !debouncedSearch && selectedCategory === '' && articles.length > 0
    ? articles[0]
    : null;

  const listArticles = featuredArticle ? articles.slice(1) : articles;

  const openArticle = (slug: string) => {
    router.push({ pathname: '/article-details', params: { slug } });
  };

  return (
    <Screen
      bottomTab="profile"
      padded={false}
      refreshing={refreshing}
      onRefresh={() => void load(true)}
      contentStyle={styles.scrollContent}
    >
      <Header
        title="Credit Academy"
        subtitle="Learn & bookmarks"
        right={
          session ? (
            <Pill label={`${savedCount} saved`} tone="primary" />
          ) : undefined
        }
      />

      <View style={styles.body}>
        {/* Featured Guide (Frosted Ocean Glass) */}
        {featuredArticle ? (
          <Card
            variant="elevated"
            style={styles.featuredCard}
            onPress={() => openArticle(featuredArticle.slug)}
            accessibilityLabel={`Read featured guide: ${featuredArticle.title}`}
          >
            <View style={styles.featuredTopRow}>
              <Pill
                label="Recommended for you"
                tone="primary"
                icon={<Icon name="auto_stories" size={14} color={stitchColors.lightPrimaryDeep} />}
              />
              <StitchText variant="labelSm" color={stitchColors.lightOnSurfaceVariant} tabular>
                {featuredArticle.readTimeMinutes} min read
              </StitchText>
            </View>
            <StitchText variant="headlineMd" color={stitchColors.lightOnSurface}>
              {featuredArticle.title}
            </StitchText>
            <StitchText variant="bodyMd" color={stitchColors.lightOnSurface}>
              {featuredArticle.summary}
            </StitchText>
          </Card>
        ) : null}

        {/* Frosted Search Input */}
        <View style={styles.searchWrap}>
          <Icon name="search" size={18} color={stitchColors.lightOnSurfaceVariant} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search guides (utilisation, due date...)"
            placeholderTextColor={stitchColors.lightOnSurfaceVariant}
            style={styles.searchInput}
            accessibilityLabel="Search Credit Academy guides"
            returnKeyType="search"
            autoCorrect={false}
          />
          {search.length > 0 ? (
            <Pressable
              onPress={() => setSearch('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Icon name="close" size={18} color={stitchColors.lightOnSurfaceVariant} />
            </Pressable>
          ) : null}
        </View>

        {/* Horizontal Scrollable Topic Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          accessibilityRole="tablist"
        >
          <Pressable
            onPress={() => setSelectedCategory('')}
            style={({ pressed }) => [
              styles.filterPill,
              selectedCategory === '' && styles.filterPillActive,
              pressed && styles.pressed,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: selectedCategory === '' }}
          >
            <StitchText
              variant="labelMd"
              color={selectedCategory === '' ? stitchColors.lightPrimaryDeep : stitchColors.lightOnSurface}
            >
              All guides
            </StitchText>
          </Pressable>
          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <Pressable
                key={cat.slug}
                onPress={() => setSelectedCategory(cat.slug)}
                style={({ pressed }) => [
                  styles.filterPill,
                  active && styles.filterPillActive,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="tab"
                accessibilityLabel={cat.name}
                accessibilityState={{ selected: active }}
              >
                <StitchText
                  variant="labelMd"
                  color={active ? stitchColors.lightPrimaryDeep : stitchColors.lightOnSurface}
                >
                  {cat.name}
                </StitchText>
              </Pressable>
            );
          })}
        </ScrollView>

        {error ? (
          <InlineAlert
            tone="danger"
            message={error}
            actionLabel="Retry"
            onAction={() => void load(false)}
          />
        ) : null}

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={stitchColors.lightPrimaryDeep} />
            <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
              Loading guides...
            </StitchText>
          </View>
        ) : listArticles.length === 0 && !featuredArticle ? (
          <EmptyState
            icon="menu_book"
            title="No guides match your filter"
            description="Try a different topic pill or clear your search term."
          />
        ) : (
          <View style={styles.guideList}>
            {listArticles.map((article) => {
              const busy = busyBookmarkId === article.id;
              return (
                <Card
                  key={article.id}
                  style={styles.guideCard}
                  onPress={() => openArticle(article.slug)}
                  accessibilityLabel={`Read guide: ${article.title}`}
                >
                  <View style={styles.guideRow}>
                    <View style={styles.guideText}>
                      <View style={styles.guideMetaRow}>
                        <StitchText variant="labelSm" color={stitchColors.lightPrimaryDeep} tabular>
                          {article.categoryName} • {article.readTimeMinutes} min
                        </StitchText>
                        {article.completed ? <Pill label="Read" tone="primary" /> : null}
                      </View>
                      <StitchText variant="titleMd" color={stitchColors.lightOnSurface}>
                        {article.title}
                      </StitchText>
                      <StitchText variant="bodyMd" color={stitchColors.lightOnSurface}>
                        {article.summary}
                      </StitchText>
                    </View>
                    {session ? (
                      <Pressable
                        onPress={(event) => {
                          event.stopPropagation?.();
                          void toggleBookmark(article);
                        }}
                        disabled={busy}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={article.bookmarked ? 'Remove bookmark' : 'Bookmark guide'}
                        accessibilityState={{ selected: article.bookmarked, busy, disabled: busy }}
                        style={({ pressed }) => [styles.bookmarkIconBtn, pressed && styles.pressed]}
                      >
                        <Icon
                          name={article.bookmarked ? 'bookmark' : 'bookmark_border'}
                          size={22}
                          color={article.bookmarked ? stitchColors.lightPrimaryDeep : stitchColors.lightOnSurfaceVariant}
                        />
                      </Pressable>
                    ) : null}
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  scrollContent: { gap: 10 },
  body: { paddingHorizontal: stitchLayout.pageMargin, gap: 14 },
  featuredCard: { gap: 8 },
  featuredTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: stitchRadius.full,
    backgroundColor: colors.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  searchInput: {
    flex: 1,
    color: colors.lightOnSurface,
    fontFamily: fontFamilies.body,
    fontSize: 14,
    paddingVertical: 10,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: stitchRadius.full,
    backgroundColor: colors.glassSurface,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: colors.lightPrimaryContainer,
    borderColor: colors.lightPrimaryContainer,
  },
  pressed: { opacity: 0.78 },
  loadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 24,
  },
  guideList: { gap: 12 },
  guideCard: {},
  guideRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  guideText: { flex: 1, gap: 4, minWidth: 0 },
  guideMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  bookmarkIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
}));
