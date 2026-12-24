import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import type { AcademyArticleDetailDto } from '@creditcompass/contracts';
import { MarkdownText } from '../src/components/MarkdownText';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { stitchLayout } from '../src/theme/stitch';

const SLUG_PATTERN = /^[a-z0-9-]+$/;

export default function ArticleDetailsScreen() {
  const params = useLocalSearchParams<{ slug?: string | string[] }>();
  const slugParam = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const slug = typeof slugParam === 'string' ? slugParam.trim() : '';
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [article, setArticle] = useState<AcademyArticleDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<'bookmark' | 'complete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    if (!slug || !SLUG_PATTERN.test(slug)) {
      setArticle(null);
      setLoading(false);
      setError('Guide not found.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const loaded = await client.getAcademyArticle(slug);
      if (seq !== loadSeq.current) return;
      setArticle(loaded);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setArticle(null);
      setError(getApiErrorMessage(err, 'Unable to load guide.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleBookmark() {
    if (!article || !session || busyAction) return;
    setBusyAction('bookmark');
    setError(null);
    try {
      const result = await client.toggleAcademyBookmark(article.id);
      setArticle((prev) => (prev ? { ...prev, bookmarked: result.bookmarked } : prev));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update bookmark.'));
    } finally {
      setBusyAction(null);
    }
  }

  async function markRead() {
    if (!article || !session || article.completed || busyAction) return;
    setBusyAction('complete');
    setError(null);
    try {
      await client.markAcademyCompleted(article.id);
      setArticle((prev) => (prev ? { ...prev, completed: true } : prev));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to mark guide as read.'));
    } finally {
      setBusyAction(null);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#142B4A" />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {error && (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      {article && (
        <>
          <View style={styles.card}>
            <Text style={styles.meta}>
              {article.categoryName} - {article.readTimeMinutes} min read
            </Text>
            <Text style={styles.title} accessibilityRole="header">
              {article.title}
            </Text>
            <Text style={styles.summary}>{article.summary}</Text>

            {session && (
              <View style={styles.actionRow}>
                <Pressable
                  disabled={busyAction !== null}
                  onPress={() => void toggleBookmark()}
                  style={[styles.secondaryBtn, article.bookmarked && styles.secondaryBtnActive]}
                  accessibilityRole="button"
                  accessibilityLabel={article.bookmarked ? 'Remove bookmark' : 'Bookmark guide'}
                  accessibilityState={{
                    selected: article.bookmarked,
                    disabled: busyAction !== null,
                    busy: busyAction === 'bookmark',
                  }}
                >
                  <Text style={styles.secondaryBtnText}>
                    {article.bookmarked ? 'Bookmarked' : 'Bookmark'}
                  </Text>
                </Pressable>
                <Pressable
                  disabled={busyAction !== null || article.completed}
                  onPress={() => void markRead()}
                  style={[
                    styles.primaryBtn,
                    article.completed && styles.doneBtn,
                    busyAction !== null && !article.completed && styles.btnDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={article.completed ? 'Guide marked as read' : 'Mark guide as read'}
                  accessibilityState={{
                    disabled: busyAction !== null || article.completed,
                    busy: busyAction === 'complete',
                  }}
                >
                  <Text style={[styles.primaryBtnText, article.completed && styles.doneBtnText]}>
                    {article.completed ? 'Completed' : 'Mark as Read'}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>

          <View style={styles.card}>
            <MarkdownText content={article.bodyMarkdown} />
          </View>

          <Text style={styles.disclaimer}>
            Educational content only. Not financial advice or official credit bureau guidance.
          </Text>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F6F8FB' },
  container: { paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8, gap: 10, paddingBottom: 16 },
  error: { color: '#650713', backgroundColor: '#FFEDEB', padding: 10, borderRadius: 8, fontSize: 13 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAF0', borderRadius: 12, padding: 12, gap: 6 },
  meta: { color: '#006A66', fontSize: 12, fontWeight: '600' },
  title: { color: '#142B4A', fontSize: 20, fontWeight: '700' },
  summary: { color: '#182638', fontSize: 14, lineHeight: 20 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#E5EAF0',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryBtnActive: { borderColor: '#16A6A1', backgroundColor: '#DDF5EF' },
  secondaryBtnText: { color: '#142B4A', fontSize: 13, fontWeight: '600' },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    backgroundColor: '#142B4A',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  doneBtn: { backgroundColor: '#159B70' },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  doneBtnText: { color: '#FFFFFF' },
  disclaimer: { color: '#5E6C7F', fontSize: 12, lineHeight: 17 },
});
