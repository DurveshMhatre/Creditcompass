import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import type { AcademyArticleDetailDto } from '@creditcompass/contracts';
import { MarkdownText } from '../src/components/MarkdownText';
import { Card, Header, Screen } from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchLayout, stitchColors } from '../src/theme/stitch';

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
      <Screen padded={false}>
        <Header title="Guide" subtitle="Credit Academy" />
        <View style={styles.center}>
          <ActivityIndicator color={stitchColors.lightPrimaryDeep} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false} contentStyle={styles.container}>
      <Header title={article?.categoryName ?? 'Guide'} subtitle="Credit Academy" />
      <View style={styles.body}>
      {error && (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      {article && (
        <>
          <Card style={styles.card}>
            <Text style={styles.meta}>
              {article.categoryName} • {article.readTimeMinutes} min read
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
          </Card>

          <Card style={styles.card}>
            <MarkdownText content={article.bodyMarkdown} />
          </Card>

          <Text style={styles.disclaimer}>
            Educational content only. Not financial advice or official credit guidance.
          </Text>
        </>
      )}
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 48 },
  container: { gap: 10, paddingBottom: 24 },
  body: { paddingHorizontal: stitchLayout.pageMargin, gap: 12 },
  error: { color: stitchColors.onDangerContainer, backgroundColor: stitchColors.dangerContainer, padding: 10, borderRadius: 12, fontSize: 13 },
  card: { gap: 6 },
  meta: { color: stitchColors.tealText, fontSize: 12, fontWeight: '600' },
  title: { color: stitchColors.lightOnSurface, fontSize: 20, fontWeight: '700' },
  summary: { color: stitchColors.lightOnSurface, fontSize: 14, lineHeight: 20 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: stitchColors.border,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryBtnActive: { borderColor: stitchColors.lightPrimary, backgroundColor: stitchColors.successContainer },
  secondaryBtnText: { color: stitchColors.lightOnSurface, fontSize: 13, fontWeight: '600' },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    backgroundColor: stitchColors.lightPrimaryDeep,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  doneBtn: { backgroundColor: stitchColors.lightPrimaryContainer, borderWidth: 1, borderColor: stitchColors.glassBorder },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  doneBtnText: { color: stitchColors.lightPrimaryDeep },
  disclaimer: { color: stitchColors.lightOnSurfaceVariant, fontSize: 12, lineHeight: 17 },
}));
