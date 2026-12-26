import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import type { AggregateUtilisationDto, CreditAccountDto } from '@creditcompass/contracts';
import { createMoneyPaise, formatINR, isRevolvingAccount } from '@creditcompass/domain';
import {
  Button,
  Card,
  EmptyState,
  Header,
  Icon,
  InlineAlert,
  LoadingState,
  Pill,
  ProgressBar,
  Screen,
  SegmentedControl,
  StitchText,
  TextField,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchColors, stitchLayout, stitchRadius, stitchSpacing } from '../src/theme/stitch';

type TypeFilter = 'all' | 'revolving' | 'loan';

function formatPaise(paise: string): string {
  return formatINR(createMoneyPaise(BigInt(paise)));
}

function typeLabel(accountType: CreditAccountDto['accountType']): string {
  return accountType.replace(/_/g, ' ');
}

function statusTone(status: CreditAccountDto['accountStatus']): 'success' | 'neutral' {
  return status === 'active' ? 'success' : 'neutral';
}

function statusLabel(status: CreditAccountDto['accountStatus']): string {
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

/** Stitch 13 Credit Accounts. */
export default function AccountsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [accounts, setAccounts] = useState<CreditAccountDto[]>([]);
  const [util, setUtil] = useState<AggregateUtilisationDto | null>(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<TypeFilter>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busySample, setBusySample] = useState(false);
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
      const [list, agg] = await Promise.all([
        client.listCreditAccounts(showArchived),
        client.getAggregateUtilisation(),
      ]);
      if (seq !== loadSeq.current) return;
      setAccounts(list);
      setUtil(agg);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load accounts.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session, showArchived]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addSampleAccounts() {
    if (busySample) return;
    setBusySample(true);
    setError(null);
    try {
      await client.createCreditAccount({
        accountType: 'credit_card',
        providerName: 'Demo Bank A',
        displayName: 'Sample Rewards Card',
        creditLimitPaise: '15000000',
        outstandingBalancePaise: '3600000',
        dueDay: 15,
        isSample: true,
        note: 'Fictional sample account - excluded from real utilisation.',
      });
      await client.createCreditAccount({
        accountType: 'personal_loan',
        providerName: 'Demo NBFC',
        displayName: 'Sample Personal Loan',
        outstandingBalancePaise: '24000000',
        emiAmountPaise: '950000',
        dueDay: 5,
        isSample: true,
        note: 'Fictional instalment loan sample.',
      });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not add sample accounts.'));
    } finally {
      setBusySample(false);
    }
  }

  async function resetSamples() {
    if (busySample) return;
    setBusySample(true);
    setError(null);
    try {
      await client.resetSampleAccounts();
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not reset sample accounts.'));
    } finally {
      setBusySample(false);
    }
  }

  function confirmResetSamples() {
    Alert.alert('Remove sample accounts?', 'Delete all SAMPLE DATA accounts you added?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          void resetSamples();
        },
      },
    ]);
  }

  const hasSamples = accounts.some((a) => a.isSample);
  const query = search.trim().toLowerCase();
  const filtered = accounts.filter((a) => {
    const matchesSearch =
      !query ||
      a.displayName.toLowerCase().includes(query) ||
      (a.providerName ?? '').toLowerCase().includes(query);
    if (!matchesSearch) return false;
    if (filterType === 'revolving') return isRevolvingAccount(a.accountType);
    if (filterType === 'loan') return !isRevolvingAccount(a.accountType);
    return true;
  });
  const revolvingCount = accounts.filter((a) => isRevolvingAccount(a.accountType)).length;
  const loanCount = accounts.length - revolvingCount;

  return (
    <Screen padded={false} background={stitchColors.lightBackground}>
      <Header
        title="Credit Accounts"
        style={styles.header}
        right={
          <Link href="/add-account" asChild>
            <Pressable
              style={styles.addCta}
              accessibilityRole="button"
              accessibilityLabel="Add credit account"
            >
              <Icon name="add" size={18} color={stitchColors.lightOnPrimary} />
              <StitchText variant="labelMd" color={stitchColors.lightOnPrimary}>
                Add
              </StitchText>
            </Pressable>
          </Link>
        }
      />

      <View style={styles.content}>
        <Card variant="primary" style={styles.summaryCard}>
          <StitchText variant="labelSm" color={stitchColors.accent}>
            Revolving Utilisation (Non-Sample)
          </StitchText>
          <StitchText variant="displayLgMobile" color={stitchColors.lightOnPrimary} tabular>
            {util?.percentage !== null && util?.percentage !== undefined
              ? `${util.percentage}%`
              : '--'}
          </StitchText>
          {util && util.includedCount > 0 && (
            <StitchText variant="bodySm" color={stitchColors.primary90} tabular>
              {formatPaise(util.totalBalancePaise)} / {formatPaise(util.totalLimitPaise)}
            </StitchText>
          )}
          {util && util.percentage !== null && util.percentage !== undefined ? (
            <View style={styles.summaryBar}>
              <ProgressBar
                progress={util.percentage / 100}
                color={stitchColors.secondary}
                height={8}
                accessibilityLabel={`Aggregate revolving utilisation ${util.percentage}%`}
              />
            </View>
          ) : null}
          <StitchText variant="bodySm" color={stitchColors.primary90}>
            {util?.limitationNote ?? 'Revolving cards/lines only (instalment loans excluded).'}
          </StitchText>
        </Card>

        <View style={styles.toolbar}>
          <TextField
            value={search}
            onChangeText={setSearch}
            placeholder="Search accounts..."
            leftIcon="search"
            accessibilityLabel="Search credit accounts"
            returnKeyType="search"
          />
          <SegmentedControl<TypeFilter>
            options={[
              { value: 'all', label: `All (${accounts.length})` },
              { value: 'revolving', label: `Revolving (${revolvingCount})` },
              { value: 'loan', label: `Loans (${loanCount})` },
            ]}
            value={filterType}
            onChange={setFilterType}
            scrollable
            accessibilityLabel="Filter accounts by type"
          />
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <StitchText variant="titleMd">Show archived</StitchText>
              <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                Include archived accounts in the list
              </StitchText>
            </View>
            <Switch
              value={showArchived}
              onValueChange={setShowArchived}
              accessibilityLabel="Show archived accounts"
              accessibilityRole="switch"
              accessibilityState={{ checked: showArchived }}
              trackColor={{ false: stitchColors.border, true: stitchColors.secondary }}
              thumbColor={stitchColors.white}
            />
          </View>
          {hasSamples ? (
            <Button
              label={busySample ? 'Working...' : 'Remove sample data'}
              variant="danger"
              size="sm"
              loading={busySample}
              disabled={busySample}
              onPress={confirmResetSamples}
              accessibilityLabel="Remove sample data accounts"
            />
          ) : (
            <Button
              label={busySample ? 'Working...' : 'Explore with sample data'}
              variant="secondary"
              size="sm"
              icon="add"
              loading={busySample}
              disabled={busySample}
              onPress={() => void addSampleAccounts()}
              accessibilityLabel="Explore with sample accounts"
            />
          )}
        </View>

        {error ? <InlineAlert message={error} tone="danger" /> : null}

        {loading ? (
          <LoadingState label="Loading accounts…" rows={3} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="credit_card"
            title={accounts.length === 0 ? 'No accounts tracked yet' : 'No accounts match your filters'}
            description={
              accounts.length === 0
                ? 'Tracking accounts is optional. Tap to add one.'
                : 'Try clearing the search or type filter.'
            }
            actionLabel={accounts.length === 0 ? 'Add account' : undefined}
            onAction={accounts.length === 0 ? () => router.push('/add-account') : undefined}
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((acct) => {
              const revolving = isRevolvingAccount(acct.accountType);
              const balanceText = formatPaise(acct.outstandingBalancePaise);
              const limitText =
                acct.creditLimitPaise !== null ? formatPaise(acct.creditLimitPaise) : null;
              const utilPct = acct.utilisationPercent;
              const provider = acct.providerName ?? typeLabel(acct.accountType);
              const isArchived = acct.accountStatus === 'archived';
              return (
                <Card
                  key={acct.id}
                  onPress={() =>
                    router.push({ pathname: '/account-details', params: { id: acct.id } })
                  }
                  accessibilityLabel={`${acct.displayName}, ${acct.accountStatus}, outstanding ${balanceText}`}
                  style={[styles.accountCard, isArchived && styles.accountCardArchived]}
                >
                  <View style={styles.cardTop}>
                    <View style={styles.cardTitleWrap}>
                      <StitchText variant="titleMd" numberOfLines={1}>
                        {acct.displayName}
                      </StitchText>
                      <StitchText
                        variant="bodySm"
                        color={stitchColors.lightOnSurfaceVariant}
                        numberOfLines={1}
                      >
                        {provider} · {typeLabel(acct.accountType)}
                      </StitchText>
                    </View>
                    <View style={styles.badgeRow}>
                      {acct.isSample ? <Pill label="Sample" tone="warning" /> : null}
                      {acct.isOverLimit ? <Pill label="Over limit" tone="danger" /> : null}
                      <Pill
                        label={statusLabel(acct.accountStatus)}
                        tone={statusTone(acct.accountStatus)}
                      />
                    </View>
                  </View>

                  <View style={styles.amountRow}>
                    <StitchText variant="headlineSm" tabular>
                      {balanceText}
                    </StitchText>
                    <StitchText
                      variant="bodySm"
                      color={stitchColors.lightOnSurfaceVariant}
                      tabular
                      style={styles.amountMeta}
                    >
                      {revolving && limitText
                        ? `Limit ${limitText}${utilPct !== null ? ` · ${utilPct}% used` : ''}`
                        : utilPct !== null
                          ? `${utilPct}% used`
                          : acct.emiAmountPaise !== null
                            ? `EMI ${formatPaise(acct.emiAmountPaise)} · ${acct.dueDay ? `due day ${acct.dueDay}` : 'monthly'}`
                            : acct.dueDay
                              ? `Due day ${acct.dueDay}`
                              : acct.accountStatus}
                    </StitchText>
                  </View>

                  {utilPct !== null ? (
                    <ProgressBar
                      progress={utilPct / 100}
                      color={utilisationColor(utilPct)}
                      height={8}
                      accessibilityLabel={`${acct.displayName} utilisation ${utilPct}%`}
                    />
                  ) : null}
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
  header: {
    backgroundColor: colors.lightSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightOutlineVariant,
  },
  addCta: {
    minHeight: 44,
    paddingHorizontal: stitchSpacing.md,
    borderRadius: stitchRadius.full,
    backgroundColor: colors.lightPrimary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: stitchSpacing.xs,
  },
  content: {
    paddingTop: stitchSpacing.xs,
    paddingBottom: stitchSpacing.lg,
    paddingHorizontal: stitchLayout.pageMargin,
    gap: stitchSpacing.lg,
  },
  summaryCard: { gap: stitchSpacing.xs },
  summaryBar: { marginTop: stitchSpacing.xs },
  toolbar: { gap: stitchSpacing.md },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: stitchSpacing.md,
    borderRadius: stitchRadius.md,
    borderWidth: 1,
    borderColor: colors.lightOutlineVariant,
    backgroundColor: colors.lightSurface,
    padding: stitchSpacing.md,
    minHeight: 56,
  },
  switchText: { flex: 1, gap: 2 },
  list: { gap: stitchSpacing.md },
  accountCard: { gap: stitchSpacing.md },
  accountCardArchived: { opacity: 0.72 },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: stitchSpacing.sm,
  },
  cardTitleWrap: { flex: 1, gap: 2, minWidth: 0 },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 6,
    maxWidth: '52%',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: stitchSpacing.sm,
  },
  amountMeta: { flexShrink: 1, textAlign: 'right' },
}));
