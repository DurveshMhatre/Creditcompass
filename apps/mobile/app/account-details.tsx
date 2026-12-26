import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { BalanceSnapshotDto, CreditAccountDto } from '@creditcompass/contracts';
import {
  createMoneyPaise,
  formatINR,
  formatIndianDate,
  isRevolvingAccount,
} from '@creditcompass/domain';
import {
  Button,
  Card,
  ErrorState,
  Header,
  IconButton,
  InlineAlert,
  ListRow,
  LoadingState,
  Pill,
  ProgressBar,
  Screen,
  SectionHeader,
  StitchText,
  TextField,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchColors, stitchLayout, stitchSpacing } from '../src/theme/stitch';

function rupeesToPaiseString(input: string): string | null {
  const t = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const [w, f = ''] = t.split('.');
  return (BigInt(w) * 100n + BigInt(f.padEnd(2, '0'))).toString();
}

function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function formatPaise(paise: string): string {
  return formatINR(createMoneyPaise(BigInt(paise)));
}

function typeLabel(accountType: CreditAccountDto['accountType']): string {
  return accountType.replace(/_/g, ' ');
}

function accountStatusLabel(status: CreditAccountDto['accountStatus']): string {
  if (status === 'active') return 'Active';
  if (status === 'closed') return 'Closed';
  return 'Archived';
}

function utilisationColor(percent: number): string {
  if (percent >= 75) return stitchColors.danger;
  if (percent >= 50) return stitchColors.warning;
  if (percent >= 30) return stitchColors.secondary;
  return stitchColors.success;
}

/** Stitch 15 Account Details. */
export default function AccountDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const idParam = Array.isArray(params.id) ? params.id[0] : params.id;
  const accountId = typeof idParam === 'string' ? idParam : '';
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [account, setAccount] = useState<CreditAccountDto | null>(null);
  const [snapshots, setSnapshots] = useState<BalanceSnapshotDto[]>([]);
  const [newBalance, setNewBalance] = useState('');
  const [balanceEffectiveDate, setBalanceEffectiveDate] = useState(todayDateInput);
  const [newLimit, setNewLimit] = useState('');
  const [limitEffectiveDate, setLimitEffectiveDate] = useState(todayDateInput);
  const [snapshotBalance, setSnapshotBalance] = useState('');
  const [snapshotDate, setSnapshotDate] = useState(todayDateInput);
  const [showLimitForm, setShowLimitForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<'balance' | 'limit' | 'snapshot' | 'status' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    if (!session || !accountId) {
      setLoading(false);
      return;
    }
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const [acct, snaps] = await Promise.all([
        client.getCreditAccount(accountId),
        client.listAccountSnapshots(accountId),
      ]);
      if (seq !== loadSeq.current) return;
      setAccount(acct);
      setSnapshots(snaps);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load account.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [accountId, client, session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleUpdateBalance() {
    if (!account || saving) return;
    setMessage(null);
    setError(null);
    const bal = rupeesToPaiseString(newBalance);
    if (!bal) {
      setError('Enter a valid INR balance.');
      return;
    }
    const eff = balanceEffectiveDate.trim();
    if (!isValidIsoDate(eff)) {
      setError('Enter a valid effective date as YYYY-MM-DD.');
      return;
    }
    setSaving('balance');
    try {
      await client.updateCreditAccount(account.id, {
        outstandingBalancePaise: bal,
        effectiveDate: eff,
        expectedVersion: account.version,
      });
      setNewBalance('');
      setMessage('Balance updated and snapshot recorded.');
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Update failed.'));
    } finally {
      setSaving(null);
    }
  }

  async function handleUpdateLimit() {
    if (!account || saving) return;
    setMessage(null);
    setError(null);
    const lim = rupeesToPaiseString(newLimit);
    if (!lim) {
      setError('Enter a valid credit limit in INR.');
      return;
    }
    const eff = limitEffectiveDate.trim();
    if (!isValidIsoDate(eff)) {
      setError('Enter a valid effective date as YYYY-MM-DD.');
      return;
    }
    setSaving('limit');
    try {
      await client.updateCreditAccount(account.id, {
        creditLimitPaise: lim,
        effectiveDate: eff,
        expectedVersion: account.version,
      });
      setNewLimit('');
      setShowLimitForm(false);
      setMessage('Credit limit updated.');
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Limit update failed.'));
    } finally {
      setSaving(null);
    }
  }

  async function handleAddSnapshot() {
    if (!account || saving) return;
    setMessage(null);
    setError(null);
    const bal = rupeesToPaiseString(snapshotBalance);
    if (!bal) {
      setError('Enter a valid INR balance for the snapshot.');
      return;
    }
    const eff = snapshotDate.trim();
    if (!isValidIsoDate(eff)) {
      setError('Enter a valid snapshot date as YYYY-MM-DD.');
      return;
    }
    setSaving('snapshot');
    try {
      await client.upsertAccountSnapshot(account.id, { balancePaise: bal, effectiveDate: eff });
      setSnapshotBalance('');
      setMessage('Balance snapshot saved.');
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save snapshot.'));
    } finally {
      setSaving(null);
    }
  }

  function confirmSetArchived(archived: boolean) {
    if (!account || saving) return;
    const nextStatus = archived ? 'archived' : 'active';
    Alert.alert(
      archived ? 'Archive account?' : 'Restore account?',
      archived
        ? `${account.displayName} will be hidden from the default accounts list and excluded from utilisation where applicable.`
        : `${account.displayName} will return to active tracking.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: archived ? 'Archive' : 'Restore',
          style: archived ? 'destructive' : 'default',
          onPress: () => {
            void (async () => {
              setSaving('status');
              setMessage(null);
              setError(null);
              try {
                await client.updateCreditAccount(account.id, {
                  accountStatus: nextStatus,
                  expectedVersion: account.version,
                });
                setMessage(archived ? 'Account archived.' : 'Account restored.');
                await load();
              } catch (err) {
                setError(getApiErrorMessage(err, 'Unable to update account status.'));
              } finally {
                setSaving(null);
              }
            })();
          },
        },
      ],
    );
  }

  async function deleteAccount() {
    if (!account || saving) return;
    setSaving('delete');
    setMessage(null);
    setError(null);
    try {
      await client.deleteCreditAccount(account.id);
      router.replace('/accounts');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to delete account.'));
      setSaving(null);
    }
  }

  function confirmDelete() {
    if (!account || saving) return;
    Alert.alert('Delete account?', `Remove ${account.displayName} and its history?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void deleteAccount();
        },
      },
    ]);
  }

  const header = (
    <Header
      title="Account Details"
      style={styles.header}
      right={
        <IconButton
          icon="alarm_add"
          variant="outline"
          accessibilityLabel="Set payment reminder"
          onPress={() => router.push('/create-reminder')}
        />
      }
    />
  );

  if (loading) {
    return (
      <Screen padded={false}>
        {header}
        <View style={styles.stateWrap}>
          <LoadingState label="Loading account…" rows={2} />
        </View>
      </Screen>
    );
  }

  if (!account) {
    return (
      <Screen padded={false}>
        {header}
        <View style={styles.stateWrap}>
          <ErrorState
            kind="generic"
            title="Account not found"
            message={error ?? 'Account not found.'}
            actionLabel="Try again"
            onAction={() => void load()}
          />
        </View>
      </Screen>
    );
  }

  const revolving = isRevolvingAccount(account.accountType);
  const archived = account.accountStatus === 'archived';
  const balanceText = formatPaise(account.outstandingBalancePaise);
  const limitText =
    account.creditLimitPaise !== null ? formatPaise(account.creditLimitPaise) : '--';
  const availableText =
    account.availableCreditPaise !== null ? formatPaise(account.availableCreditPaise) : '--';
  const utilPct = account.utilisationPercent;

  return (
    <Screen padded={false} keyboardAvoiding>
      {header}
      <View style={styles.content}>
        <Card style={styles.summaryCard}>
          <View style={styles.titleRow}>
            <View style={styles.titleWrap}>
              <StitchText variant="headlineMd" accessibilityRole="header" numberOfLines={2}>
                {account.displayName}
              </StitchText>
              <StitchText variant="monoMd" color={stitchColors.secondaryText}>
                {account.providerName ?? typeLabel(account.accountType)} ·{' '}
                {typeLabel(account.accountType)} · v{account.version}
              </StitchText>
            </View>
            <View style={styles.badgeCol}>
              {account.isSample ? <Pill label="Sample" tone="warning" /> : null}
              {account.isOverLimit ? <Pill label="Over credit limit" tone="danger" /> : null}
              <Pill
                label={archived ? 'Archived' : accountStatusLabel(account.accountStatus)}
                tone={account.accountStatus === 'active' ? 'success' : 'neutral'}
              />
            </View>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statCol}>
              <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                Balance
              </StitchText>
              <StitchText variant="titleMd" tabular numberOfLines={1}>
                {balanceText}
              </StitchText>
            </View>
            <View style={styles.statCol}>
              <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                Limit
              </StitchText>
              <StitchText variant="titleMd" tabular numberOfLines={1}>
                {limitText}
              </StitchText>
            </View>
            <View style={styles.statCol}>
              <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                Utilisation
              </StitchText>
              <StitchText
                variant="titleMd"
                color={utilPct !== null ? stitchColors.tealText : stitchColors.lightOnSurfaceVariant}
                tabular
                numberOfLines={1}
              >
                {utilPct !== null ? `${utilPct}%` : '--'}
              </StitchText>
            </View>
          </View>

          {utilPct !== null ? (
            <ProgressBar
              progress={utilPct / 100}
              color={utilisationColor(utilPct)}
              height={10}
              accessibilityLabel={`Revolving utilisation ${utilPct}%`}
            />
          ) : null}

          {account.creditLimitPaise !== null ? (
            <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} tabular>
              Credit limit {limitText} · Available {availableText}
            </StitchText>
          ) : null}
          {account.dueDay !== null ? (
            <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} tabular>
              Due day {account.dueDay} of each month
            </StitchText>
          ) : null}
          {account.note ? (
            <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
              {account.note}
            </StitchText>
          ) : null}
        </Card>

        {message ? <InlineAlert message={message} tone="success" /> : null}
        {error ? <InlineAlert message={error} tone="danger" /> : null}

        <Card style={styles.formCard}>
          <StitchText variant="headlineSm" accessibilityRole="header">
            Update outstanding balance
          </StitchText>
          <TextField
            label="New balance (INR)"
            placeholder="e.g., 1280"
            keyboardType="decimal-pad"
            value={newBalance}
            onChangeText={setNewBalance}
            accessibilityLabel="New outstanding balance in INR"
          />
          <TextField
            label="Effective date"
            placeholder="YYYY-MM-DD"
            value={balanceEffectiveDate}
            onChangeText={setBalanceEffectiveDate}
            maxLength={10}
            accessibilityLabel="Balance effective date"
          />
          <Button
            label="Update Balance"
            variant="primary"
            loading={saving === 'balance'}
            disabled={saving !== null}
            onPress={() => void handleUpdateBalance()}
            accessibilityLabel="Update balance"
          />
        </Card>

        {revolving ? (
          <Card style={styles.formCard}>
            <StitchText variant="headlineSm" accessibilityRole="header">
              Credit limit
            </StitchText>
            <Button
              label={showLimitForm ? 'Close credit limit form' : 'Update credit limit'}
              variant="outline"
              icon="edit"
              onPress={() => setShowLimitForm((v) => !v)}
              accessibilityLabel={showLimitForm ? 'Hide credit limit update' : 'Update credit limit'}
            />
            {showLimitForm ? (
              <>
                <TextField
                  label="New credit limit (INR)"
                  placeholder="e.g., 4000"
                  keyboardType="decimal-pad"
                  value={newLimit}
                  onChangeText={setNewLimit}
                  accessibilityLabel="New credit limit in INR"
                />
                <TextField
                  label="Effective date"
                  placeholder="YYYY-MM-DD"
                  value={limitEffectiveDate}
                  onChangeText={setLimitEffectiveDate}
                  maxLength={10}
                  accessibilityLabel="Credit limit effective date"
                />
                <Button
                  label="Save Credit Limit"
                  variant="primary"
                  loading={saving === 'limit'}
                  disabled={saving !== null}
                  onPress={() => void handleUpdateLimit()}
                  accessibilityLabel="Save credit limit"
                />
              </>
            ) : null}
          </Card>
        ) : null}

        <Card style={styles.snapshotFormCard}>
          <StitchText variant="headlineSm" accessibilityRole="header">
            Record balance snapshot
          </StitchText>
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
            Add or replace the snapshot for a specific date. Used for balance history tracking.
          </StitchText>
          <TextField
            label="Balance (INR)"
            placeholder="e.g., 1280"
            keyboardType="decimal-pad"
            value={snapshotBalance}
            onChangeText={setSnapshotBalance}
            accessibilityLabel="Snapshot balance in INR"
          />
          <TextField
            label="Snapshot date"
            placeholder="YYYY-MM-DD"
            value={snapshotDate}
            onChangeText={setSnapshotDate}
            maxLength={10}
            accessibilityLabel="Snapshot date"
          />
          <Button
            label="Save Snapshot"
            variant="primary"
            loading={saving === 'snapshot'}
            disabled={saving !== null}
            onPress={() => void handleAddSnapshot()}
            accessibilityLabel="Save balance snapshot"
          />
        </Card>

        <View style={styles.actionsCard}>
          <Button
            label={archived ? 'Restore Account' : 'Archive Account'}
            variant="secondary"
            icon={archived ? 'history' : 'inbox'}
            fullWidth={false}
            style={styles.actionBtn}
            loading={saving === 'status'}
            disabled={saving !== null}
            onPress={() => confirmSetArchived(!archived)}
            accessibilityLabel={archived ? 'Restore account' : 'Archive account'}
          />
          <Button
            label="Delete Account"
            variant="danger"
            icon="error"
            fullWidth={false}
            style={styles.actionBtn}
            loading={saving === 'delete'}
            disabled={saving !== null}
            onPress={confirmDelete}
            accessibilityLabel="Delete account"
          />
        </View>

        <View style={styles.snapshotsSection}>
          <SectionHeader title={`Balance Snapshots (${snapshots.length})`} />
          {snapshots.length === 0 ? (
            <Card variant="muted" style={styles.emptySnapshots}>
              <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
                No snapshots recorded yet.
              </StitchText>
            </Card>
          ) : (
            <Card padded={false} style={styles.snapshotsCard}>
              {snapshots.map((s, index) => (
                <ListRow
                  key={s.id}
                  title={formatIndianDate(`${s.effectiveDate}T00:00:00.000Z`)}
                  subtitle={s.source === 'sample' ? 'Sample data' : 'User provided'}
                  icon="history"
                  iconColor={stitchColors.tealText}
                  iconBackground={stitchColors.accent}
                  right={
                    <StitchText variant="titleMd" tabular>
                      {formatPaise(s.balancePaise)}
                    </StitchText>
                  }
                  style={index < snapshots.length - 1 ? styles.snapRowDivider : undefined}
                />
              ))}
            </Card>
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  header: {
    backgroundColor: colors.lightSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightOutlineVariant,
  },
  stateWrap: {
    paddingTop: stitchSpacing.sm,
    paddingHorizontal: stitchLayout.pageMargin,
  },
  content: {
    paddingTop: stitchSpacing.sm,
    paddingHorizontal: stitchLayout.pageMargin,
    gap: stitchSpacing.md,
  },
  summaryCard: { gap: stitchSpacing.xs, padding: 12 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: stitchSpacing.sm,
  },
  titleWrap: { flex: 1, gap: 4, minWidth: 0 },
  badgeCol: { alignItems: 'flex-end', gap: 4 },
  statsGrid: {
    flexDirection: 'row',
    gap: stitchSpacing.md,
    paddingTop: stitchSpacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.lightOutlineVariant,
  },
  statCol: { flex: 1, gap: 2, minWidth: 0 },
  formCard: { gap: stitchSpacing.md },
  snapshotFormCard: { gap: stitchSpacing.md },
  actionsCard: { flexDirection: 'row', gap: stitchSpacing.md },
  actionBtn: { flex: 1, minHeight: 44 },
  snapshotsSection: { gap: stitchSpacing.sm },
  emptySnapshots: { padding: stitchSpacing.lg },
  snapshotsCard: { overflow: 'hidden' },
  snapRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.lightOutlineVariant,
  },
}));
