import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import type { AcademyArticleSummaryDto, AcademyCategoryDto } from '@creditcompass/contracts';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { stitchLayout } from '../src/theme/stitch';

export default function AcademyScreen() {
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [categories, setCategories] = useState<AcademyCategoryDto[]>([]);
  const [articles, setArticles] = useState<AcademyArticleSummaryDto[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyBookmarkId, setBusyBookmarkId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadSeq = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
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
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, debouncedSearch, selectedCategory]);

  useEffect(() => {
    void load();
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

  const header = (
    <View style={styles.header}>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search guides (e.g., utilisation, statement date)..."
        placeholderTextColor="#5E6C7F"
        style={styles.input}
        accessibilityLabel="Search Credit Academy guides"
        returnKeyType="search"
        autoCorrect={false}
      />

      <View style={styles.categories} accessibilityRole="tablist">
        <Pressable
          onPress={() => setSelectedCategory('')}
          style={[styles.categoryPill, selectedCategory === '' && styles.categoryPillActive]}
          accessibilityRole="tab"
          accessibilityState={{ selected: selectedCategory === '' }}
        >
          <Text
            style={[
              styles.categoryPillText,
              selectedCategory === '' && styles.categoryPillTextActive,
            ]}
          >
            All topics
          </Text>
        </Pressable>
        {categories.map((cat) => {
          const active = selectedCategory === cat.slug;
          return (
            <Pressable
              key={cat.slug}
              onPress={() => setSelectedCategory(cat.slug)}
              style={[styles.categoryPill, active && styles.categoryPillActive]}
              accessibilityRole="tab"
              accessibilityLabel={cat.name}
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.categoryPillText, active && styles.categoryPillTextActive]}>
                {cat.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {error && (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );

  return (
    <FlatList
      data={loading ? [] : articles}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color="#142B4A" style={{ marginTop: 8 }} />
        ) : (
          <Text style={styles.empty}>No published guides match your filter right now.</Text>
        )
      }
      renderItem={({ item: article }) => (
        <View style={styles.card}>
          <View style={styles.metaRow}>
            <Text style={styles.meta}>
              {article.categoryName} - {article.readTimeMinutes} min read
            </Text>
            {article.completed && <Text style={styles.readBadge}>Read</Text>}
          </View>
          <Text style={styles.title}>{article.title}</Text>
          <Text style={styles.body}>{article.summary}</Text>
          <View style={styles.cardActions}>
            <Link
              href={{ pathname: '/article-details', params: { slug: article.slug } }}
              asChild
            >
              <Pressable
                style={styles.btn}
                accessibilityRole="button"
                accessibilityLabel={`Read guide: ${article.title}`}
              >
                <Text style={styles.btnText}>Read Guide</Text>
              </Pressable>
            </Link>
            {session && (
              <Pressable
                onPress={() => void toggleBookmark(article)}
                disabled={busyBookmarkId === article.id}
                style={[styles.bookmarkBtn, article.bookmarked && styles.bookmarkBtnActive]}
                accessibilityRole="button"
                accessibilityLabel={article.bookmarked ? 'Remove bookmark' : 'Bookmark guide'}
                accessibilityState={{
                  selected: article.bookmarked,
                  disabled: busyBookmarkId === article.id,
                  busy: busyBookmarkId === article.id,
                }}
              >
                <Text
                  style={[
                    styles.bookmarkText,
                    article.bookmarked && styles.bookmarkTextActive,
                  ]}
                >
                  {article.bookmarked ? 'Bookmarked' : 'Bookmark'}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8, gap: 10, paddingBottom: 16 },
  header: { gap: 10, marginBottom: 4 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAF0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#182638',
    fontSize: 14,
  },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5EAF0',
    backgroundColor: '#FFFFFF',
  },
  categoryPillActive: { backgroundColor: '#142B4A', borderColor: '#142B4A' },
  categoryPillText: { color: '#182638', fontSize: 12, fontWeight: '600' },
  categoryPillTextActive: { color: '#FFFFFF' },
  error: { color: '#650713', backgroundColor: '#FFEDEB', padding: 10, borderRadius: 8, fontSize: 13 },
  empty: { color: '#5E6C7F', textAlign: 'center', marginTop: 8, fontSize: 13 },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAF0',
    borderRadius: 12,
    padding: 12,
    gap: 5,
  },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { color: '#006A66', fontSize: 12, fontWeight: '600' },
  readBadge: {
    color: '#003826',
    backgroundColor: '#DDF5EF',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontSize: 11,
    fontWeight: '700',
    overflow: 'hidden',
  },
  title: { color: '#142B4A', fontSize: 16, fontWeight: '700' },
  body: { color: '#5E6C7F', fontSize: 13, lineHeight: 18 },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  btn: {
    backgroundColor: '#142B4A',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  bookmarkBtn: {
    borderWidth: 1,
    borderColor: '#E5EAF0',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: 'center',
  },
  bookmarkBtnActive: { borderColor: '#16A6A1', backgroundColor: '#DDF5EF' },
  bookmarkText: { color: '#142B4A', fontSize: 12, fontWeight: '600' },
  bookmarkTextActive: { color: '#003735' },
});
