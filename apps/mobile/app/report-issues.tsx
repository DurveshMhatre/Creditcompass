import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import type { ReportIssueCategory, ReportIssueDto, ReportIssueStatus } from '@creditcompass/contracts';
import {
  Button,
  Card,
  Header,
  InlineAlert,
  LoadingState,
  Pill,
  Screen,
  SegmentedControl,
  StitchText,
  TextField,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchColors, stitchLayout } from '../src/theme/stitch';

const CATEGORIES: Array<{ value: ReportIssueCategory; label: string }> = [
  { value: 'wrong_balance', label: 'Wrong balance' },
  { value: 'unknown_account', label: 'Unknown account' },
  { value: 'late_payment_error', label: 'Late payment error' },
  { value: 'personal_info_error', label: 'Personal info' },
  { value: 'duplicate_entry', label: 'Duplicate entry' },
  { value: 'other', label: 'Other' },
];

const STATUSES: Array<{ value: ReportIssueStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'under_review', label: 'Under review' },
  { value: 'resolved', label: 'Resolved' },
];

export default function ReportIssuesScreen() {
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [issues, setIssues] = useState<ReportIssueDto[]>([]);
  const [category, setCategory] = useState<ReportIssueCategory>('wrong_balance');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<ReportIssueStatus>('open');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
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
      if (seq === loadSeq.current) setError(getApiErrorMessage(err, 'Unable to load issues.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => { void load(); }, [load]);

  async function createIssue() {
    setError(null);
    if (title.trim().length < 2 || description.trim().length < 2) {
      setError('Enter a title and description (at least 2 characters).');
      return;
    }
    setSaving(true);
    try {
      await client.createReportIssue({ category, title: title.trim(), description: description.trim() });
      setTitle('');
      setDescription('');
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save issue.'));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(issue: ReportIssueDto) {
    setEditingId(issue.id);
    setEditTitle(issue.title);
    setEditDescription(issue.description);
    setEditStatus(issue.status);
  }

  async function saveEdit(issue: ReportIssueDto) {
    if (editTitle.trim().length < 2 || editDescription.trim().length < 2) {
      setError('Enter a title and description (at least 2 characters).');
      return;
    }
    setBusyId(issue.id);
    setError(null);
    try {
      await client.updateReportIssue(issue.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        status: editStatus,
        expectedVersion: issue.version,
      });
      setEditingId(null);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update issue.'));
    } finally {
      setBusyId(null);
    }
  }

  async function deleteIssue(issue: ReportIssueDto) {
    setBusyId(issue.id);
    setError(null);
    try {
      await client.deleteReportIssue(issue.id);
      if (editingId === issue.id) setEditingId(null);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to delete issue.'));
    } finally {
      setBusyId(null);
    }
  }

  function confirmDelete(issue: ReportIssueDto) {
    Alert.alert('Delete tracked issue?', `Remove "${issue.title}" from your tracker?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteIssue(issue) },
    ]);
  }

  return (
    <Screen padded={false} refreshing={loading} onRefresh={() => void load()}>
      <Header title="Report Issue Tracker" subtitle={`${issues.length} recorded`} />
      <View style={styles.body}>
        <InlineAlert tone="info" message="This private tracker keeps your notes only. CreditCompass does not access credit reports or submit disputes. Contact the relevant lender or credit reporting agency directly." />
        {error ? <InlineAlert message={error} tone="danger" /> : null}
        <Card style={styles.formCard}>
          <StitchText variant="headlineSm">Log a discrepancy</StitchText>
          <SegmentedControl options={CATEGORIES} value={category} onChange={setCategory} scrollable accessibilityLabel="Issue category" />
          <TextField label="Title" value={title} onChangeText={setTitle} placeholder="Brief summary" required />
          <TextField label="Description" value={description} onChangeText={setDescription} placeholder="What looks incorrect?" multiline required />
          <Button label={saving ? 'Saving…' : 'Save issue'} icon="add" onPress={() => void createIssue()} loading={saving} />
        </Card>

        {loading ? <LoadingState label="Loading report issues…" /> : issues.length === 0 ? (
          <Card style={styles.empty}>
            <StitchText variant="headlineSm" align="center">No tracked issues yet</StitchText>
            <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant} align="center">
              Add a discrepancy above if you want to track it in CreditCompass.
            </StitchText>
          </Card>
        ) : issues.map((issue) => (
          <Card key={issue.id}>
            {editingId === issue.id ? (
              <View style={styles.edit}>
                <TextField label="Title" value={editTitle} onChangeText={setEditTitle} required />
                <TextField label="Description" value={editDescription} onChangeText={setEditDescription} multiline required />
                <SegmentedControl options={STATUSES} value={editStatus} onChange={setEditStatus} scrollable accessibilityLabel="Issue status" />
                <View style={styles.rowButtons}>
                  <Button label="Cancel" variant="secondary" onPress={() => setEditingId(null)} style={styles.half} />
                  <Button label="Save" onPress={() => void saveEdit(issue)} loading={busyId === issue.id} style={styles.half} />
                </View>
              </View>
            ) : (
              <View style={styles.issue}>
                <View style={styles.issueHeader}>
                  <StitchText variant="titleMd" style={styles.issueTitle}>{issue.title}</StitchText>
                  <Pill label={issue.status.replace('_', ' ')} tone={issue.status === 'resolved' ? 'success' : issue.status === 'under_review' ? 'warning' : 'neutral'} />
                </View>
                <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>{issue.category.replace(/_/g, ' ')}</StitchText>
                <StitchText variant="bodyMd">{issue.description}</StitchText>
                <View style={styles.rowButtons}>
                  <Button label="Edit" variant="secondary" icon="edit" size="sm" onPress={() => startEdit(issue)} style={styles.half} />
                  <Button label="Delete" variant="danger" size="sm" onPress={() => confirmDelete(issue)} style={styles.half} />
                </View>
              </View>
            )}
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingBottom: 12, paddingHorizontal: stitchLayout.pageMargin, gap: 10 },
  formCard: { gap: 12 },
  empty: { gap: 6 },
  edit: { gap: 12 },
  issue: { gap: 8 },
  issueHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  issueTitle: { flex: 1 },
  rowButtons: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
}));
