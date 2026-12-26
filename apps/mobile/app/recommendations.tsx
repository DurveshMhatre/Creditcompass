import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import type { RecommendationDto } from '@creditcompass/contracts';
import { Card, Header, Screen } from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchLayout, stitchColors } from '../src/theme/stitch';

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
    <Screen padded={false} contentStyle={styles.container}>
      <Header title="Recommendations" subtitle="Personalised tips" />
      <View style={styles.body}>
        {error ? (
          <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        {loading ? (
          <ActivityIndicator color={stitchColors.lightPrimaryDeep} style={{ marginTop: 16 }} />
        ) : items.length === 0 ? (
          <Text style={styles.empty}>No recommendations available yet.</Text>
        ) : (
          items.map((rec) => (
            <Card key={rec.key} style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.meta}>{rec.category}</Text>
                <Text style={styles.badge}>{rec.priority}</Text>
              </View>
              <Text style={styles.title}>{rec.title}</Text>
              <Text style={styles.bodyText}>{rec.summary}</Text>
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
            </Card>
          ))
        )}
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  container: { gap: 10, paddingBottom: 24 },
  body: { paddingHorizontal: stitchLayout.pageMargin, gap: 12 },
  error: { color: stitchColors.onDangerContainer, backgroundColor: stitchColors.dangerContainer, padding: 12, borderRadius: 10, fontSize: 13 },
  empty: { color: stitchColors.lightOnSurfaceVariant, textAlign: 'center', marginTop: 12, fontSize: 13 },
  card: { gap: 5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { color: stitchColors.tealText, fontSize: 12, fontWeight: '600' },
  badge: {
    backgroundColor: stitchColors.warningContainer,
    color: stitchColors.onWarningContainer,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  title: { color: stitchColors.lightOnSurface, fontSize: 16, fontWeight: '700' },
  bodyText: { color: stitchColors.lightOnSurfaceVariant, fontSize: 13, lineHeight: 18 },
  status: { color: stitchColors.lightOnSurface, fontSize: 12, fontWeight: '500', textTransform: 'capitalize' },
  btn: {
    marginTop: 4,
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: stitchColors.lightPrimaryDeep,
    minHeight: 44,
    justifyContent: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
}));
