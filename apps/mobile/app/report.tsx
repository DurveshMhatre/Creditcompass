import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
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
import { stitchColors, stitchLayout } from '../src/theme/stitch';

/** Stitch 19 Credit Report overview; no bureau report fetch. */
export default function ReportScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [showSample, setShowSample] = useState(false);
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
      if (seq === loadSeq.current) setError(getApiErrorMessage(err, 'Unable to load report summary.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => { void load(); }, [load]);

  const openCount = issues.filter((issue) => issue.status !== 'resolved').length;
  const resolvedCount = issues.filter((issue) => issue.status === 'resolved').length;

  return (
    <Screen padded={false} refreshing={loading} onRefresh={() => void load()}>
      <Header title="Credit Report" />
      <View style={styles.body}>
        <InlineAlert
          tone="info"
          message="CreditCompass does not fetch official bureau reports or submit disputes. This workspace is educational and only tracks issues you enter."
        />
        {error ? <InlineAlert message={error} tone="danger" /> : null}

        <Card variant="primary">
          <View style={styles.reportHeader}>
            <View style={styles.reportText}>
              <StitchText variant="labelMd" color={stitchColors.primary90}>REPORT WORKSPACE</StitchText>
              <StitchText variant="headlineSm" color={stitchColors.lightOnPrimary}>No official report connected</StitchText>
              <StitchText variant="bodySm" color={stitchColors.primary90}>No bureau fetch is performed.</StitchText>
            </View>
            <Pill label="Illustrative" tone="accent" />
          </View>
        </Card>

        <View style={styles.toggleCard}>
          <View style={styles.toggleText}>
            <StitchText variant="titleMd">View sample report</StitchText>
            <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>Clearly labelled educational example only.</StitchText>
          </View>
          <Switch
            value={showSample}
            onValueChange={setShowSample}
            accessibilityRole="switch"
            accessibilityLabel="View illustrative sample report"
            accessibilityState={{ checked: showSample }}
            trackColor={{ false: stitchColors.border, true: stitchColors.secondary }}
            thumbColor={stitchColors.lightSurface}
          />
        </View>

        {showSample ? (
          <Card style={styles.sampleCard}>
            <View style={styles.cardHeader}>
              <StitchText variant="headlineSm">Illustrative report summary</StitchText>
              <Pill label="Sample only" tone="warning" />
            </View>
            <View style={styles.metricGrid}>
              <View style={styles.metric}><StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>Active accounts</StitchText><StitchText variant="headlineSm">4</StitchText></View>
              <View style={styles.metric}><StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>Recent enquiries</StitchText><StitchText variant="headlineSm">2</StitchText></View>
              <View style={styles.metric}><StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>Utilisation</StitchText><StitchText variant="headlineSm">32%</StitchText></View>
              <View style={styles.metric}><StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>Self-reported score</StitchText><StitchText variant="headlineSm">742*</StitchText></View>
            </View>
            <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>*Illustrative sample — not an official bureau score or real report.</StitchText>
          </Card>
        ) : null}

        {loading ? (
          <LoadingState label="Loading discrepancy summary…" rows={2} />
        ) : (
          <Card>
            <View style={styles.cardHeader}>
              <StitchText variant="headlineSm">Discrepancy tracker</StitchText>
              <Pill label={`${openCount} open`} tone={openCount > 0 ? 'warning' : 'success'} />
            </View>
            <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
              {issues.length === 0
                ? 'No discrepancies recorded yet.'
                : `${openCount} open and ${resolvedCount} resolved in your private tracker.`}
            </StitchText>
            <Button
              label="Open issue tracker"
              iconRight="arrow_forward"
              onPress={() => router.push('/report-issues')}
            />
          </Card>
        )}

        <Card>
          <StitchText variant="headlineSm">Next official step</StitchText>
          <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
            If you identify a real discrepancy, contact the relevant official bureau or lender and follow their dispute process. CreditCompass cannot verify or submit the dispute.
          </StitchText>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: 12, paddingHorizontal: stitchLayout.pageMargin, gap: 10 },
  reportHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  reportText: { flex: 1, gap: 4 },
  toggleCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: stitchColors.lightOutlineVariant, borderRadius: 12, backgroundColor: stitchColors.lightSurface, padding: 12 },
  toggleText: { flex: 1, gap: 3 },
  sampleCard: { gap: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { width: '48%', minHeight: 76, borderRadius: 12, backgroundColor: stitchColors.lightSurfaceVariant, padding: 12, gap: 4 },
});
