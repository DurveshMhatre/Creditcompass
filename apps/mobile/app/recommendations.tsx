import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import type { RecommendationDto } from '@creditcompass/contracts';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { stitchLayout } from '../src/theme/stitch';

export default function RecommendationsScreen() {
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [items, setItems] = useState<RecommendationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const loaded = await client.listRecommendations();
      if (seq !== loadSeq.current) return;
      setItems(loaded);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load recommendations.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <FlatList
      data={loading ? [] : items}
      keyExtractor={(item) => item.key}
      contentContainerStyle={styles.container}
      ListHeaderComponent={
        error ? (
          <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null
      }
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color="#142B4A" style={{ marginTop: 8 }} />
        ) : (
          <Text style={styles.empty}>No recommendations available yet.</Text>
        )
      }
      renderItem={({ item: rec }) => (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.meta}>{rec.category}</Text>
            <Text style={styles.badge}>{rec.priority}</Text>
          </View>
          <Text style={styles.title}>{rec.title}</Text>
          <Text style={styles.body}>{rec.summary}</Text>
          <Text style={styles.status}>Status: {rec.status}</Text>
          <Link
            href={{ pathname: '/recommendation-details', params: { key: rec.key } }}
            asChild
          >
            <Pressable
              style={styles.btn}
              accessibilityRole="button"
              accessibilityLabel={`View details for ${rec.title}`}
            >
              <Text style={styles.btnText}>View Details</Text>
            </Pressable>
          </Link>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8, gap: 10, paddingBottom: 16 },
  error: { color: '#650713', backgroundColor: '#FFEDEB', padding: 12, borderRadius: 8, fontSize: 13 },
  empty: { color: '#5E6C7F', textAlign: 'center', marginTop: 8, fontSize: 13 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAF0', borderRadius: 12, padding: 12, gap: 5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { color: '#006A66', fontSize: 12, fontWeight: '600' },
  badge: {
    backgroundColor: '#FFEEDD',
    color: '#462B00',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  title: { color: '#142B4A', fontSize: 16, fontWeight: '700' },
  body: { color: '#5E6C7F', fontSize: 13, lineHeight: 18 },
  status: { color: '#182638', fontSize: 12, fontWeight: '500', textTransform: 'capitalize' },
  btn: {
    marginTop: 4,
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#142B4A',
    minHeight: 44,
    justifyContent: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
});
