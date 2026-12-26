import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { ReportIssueDto } from '@creditcompass/contracts';
import {
  Button,
  Card,
  Header,
  InlineAlert,
  LoadingState,
  Pill,
  Screen,
  StitchText,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchColors, stitchLayout, stitchShadows } from '../src/theme/stitch';

/** Internal Report Issue Tracker overview; no credit-report integration. */
export default function ReportScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [issues, setIssues] = useState<ReportIssueDto[]>([]);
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
      const loaded = await client.listReportIssues();
      if (seq === loadSeq.current) setIssues(loaded);
    } catch (err) {
      if (seq === loadSeq.current) setError(getApiErrorMessage(err, 'Unable to load report issues.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => { void load(); }, [load]);

  const openCount = issues.filter((issue) => issue.status !== 'resolved').length;
  const resolvedCount = issues.filter((issue) => issue.status === 'resolved').length;

  return (
    <Screen padded={false} refreshing={loading} onRefresh={() => void load()}>
      <Header title="Report Issue Tracker" />
      <View style={styles.body}>
        <InlineAlert
          tone="info"
          message="A private workspace for noting suspected credit-profile discrepancies. Nothing is fetched from a credit reporting agency or submitted to a lender."
        />
        {error ? <InlineAlert message={error} tone="danger" /> : null}

        <Card variant="primary" style={styles.heroCard}>
          <View style={styles.reportHeader}>
            <View style={styles.reportText}>
              <StitchText variant="labelMd" color={stitchColors.primary90}>REPORT ISSUE TRACKER</StitchText>
              <StitchText variant="headlineSm" color={stitchColors.lightOnPrimary}>Track discrepancies privately</StitchText>
              <StitchText variant="bodySm" color={stitchColors.primary90}>Your notes stay in your account until you delete them.</StitchText>
            </View>
            <Pill label="Internal notes" tone="accent" />
          </View>
        </Card>

        {loading ? (
          <LoadingState label="Loading discrepancy summary…" rows={2} />
        ) : (
          <Card style={styles.card}>
            <View style={styles.cardHeader}>
              <StitchText variant="headlineSm">Your tracker</StitchText>
              <Pill label={`${openCount} open`} tone={openCount > 0 ? 'warning' : 'success'} />
            </View>
            <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
              {issues.length === 0
                ? 'No discrepancies recorded yet.'
                : `${openCount} open and ${resolvedCount} resolved in your private tracker.`}
            </StitchText>
            <Button
              label="Open Report Issue Tracker"
              iconRight="arrow_forward"
              onPress={() => router.push('/report-issues')}
            />
          </Card>
        )}

        <Card style={styles.card}>
          <StitchText variant="headlineSm">Next step</StitchText>
          <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
            If you identify a real discrepancy, contact the relevant lender or credit reporting agency directly and follow their dispute process. CreditCompass cannot verify or submit a dispute.
          </StitchText>
        </Card>
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingBottom: 12, paddingHorizontal: stitchLayout.pageMargin, gap: 10 },
  heroCard: { gap: 8, ...stitchShadows.card },
  reportHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  reportText: { flex: 1, gap: 4 },
  card: { gap: 10, ...stitchShadows.card },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
}));
