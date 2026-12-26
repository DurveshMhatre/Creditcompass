import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { isRevolvingAccount, type CreditAccountType } from '@creditcompass/domain';
import {
  Button,
  Header,
  InlineAlert,
  Screen,
  SegmentedControl,
  StitchText,
  TextField,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchColors, stitchLayout, stitchSpacing } from '../src/theme/stitch';

const TYPES: Array<{ value: CreditAccountType; label: string }> = [
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'revolving_line', label: 'Revolving Line' },
  { value: 'personal_loan', label: 'Personal Loan' },
  { value: 'home_loan', label: 'Home Loan' },
  { value: 'vehicle_loan', label: 'Vehicle Loan' },
  { value: 'education_loan', label: 'Education Loan' },
  { value: 'other_loan', label: 'Other Loan' },
];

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

/** Stitch 14 Add Account. */
export default function AddAccountScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [accountType, setAccountType] = useState<CreditAccountType>('credit_card');
  const [displayName, setDisplayName] = useState('');
  const [providerName, setProviderName] = useState('');
  const [balanceRupees, setBalanceRupees] = useState('');
  const [limitRupees, setLimitRupees] = useState('');
  const [emiRupees, setEmiRupees] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(todayDateInput);
  const [dueDay, setDueDay] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const revolving = isRevolvingAccount(accountType);

  async function handleSave() {
    setError(null);
    if (!session) {
      setError('Please sign in to add an account.');
      return;
    }
    if (!displayName.trim()) {
      setError('Enter a display name.');
      return;
    }
    const bal = rupeesToPaiseString(balanceRupees);
    if (!bal) {
      setError('Enter a valid outstanding balance in INR.');
      return;
    }
    const lim = revolving && limitRupees.trim() ? rupeesToPaiseString(limitRupees) : null;
    if (revolving && limitRupees.trim() && lim === null) {
      setError('Enter a valid credit limit in INR.');
      return;
    }
    const emiRaw = !revolving ? emiRupees.trim() : '';
    const emi = emiRaw ? rupeesToPaiseString(emiRaw) : null;
    if (!revolving && emiRaw && emi === null) {
      setError('Enter a valid monthly EMI in INR.');
      return;
    }
    const eff = effectiveDate.trim();
    if (!isValidIsoDate(eff)) {
      setError('Enter a valid effective date as YYYY-MM-DD.');
      return;
    }
    let parsedDueDay: number | undefined;
    if (dueDay.trim()) {
      const n = Number(dueDay.trim());
      if (!Number.isInteger(n) || n < 1 || n > 31) {
        setError('Due day must be a whole number between 1 and 31.');
        return;
      }
      parsedDueDay = n;
    }

    setSaving(true);
    try {
      await client.createCreditAccount({
        accountType,
        displayName: displayName.trim(),
        providerName: providerName.trim() || undefined,
        outstandingBalancePaise: bal,
        creditLimitPaise: lim,
        ...(emi ? { emiAmountPaise: emi } : {}),
        effectiveDate: eff,
        dueDay: parsedDueDay,
        note: note.trim() || undefined,
      });
      router.replace('/accounts');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save account.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen padded={false} background={stitchColors.lightSurface} keyboardAvoiding>
      <Header
        title="Add Account"
        style={styles.header}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/accounts');
        }}
      />
      <View style={styles.content}>
        <InlineAlert
          tone="info"
          message="Never enter full card numbers, CVV, OTP, or banking passwords."
        />

        <View style={styles.form}>
          <TextField
            label="Account nickname"
            required
            placeholder="e.g., Sapphire Rewards"
            value={displayName}
            onChangeText={setDisplayName}
            accessibilityLabel="Account display name"
            maxLength={80}
          />

          <View style={styles.fieldGroup}>
            <StitchText variant="labelMd">Account type</StitchText>
            <SegmentedControl<CreditAccountType>
              options={TYPES}
              value={accountType}
              onChange={setAccountType}
              scrollable
              accessibilityLabel="Account type"
            />
          </View>

          <TextField
            label="Provider label (optional)"
            placeholder="e.g., HDFC Bank"
            value={providerName}
            onChangeText={setProviderName}
            accessibilityLabel="Provider label (optional)"
            maxLength={80}
          />

          <View style={styles.row}>
            {revolving ? (
              <TextField
                containerStyle={styles.half}
                label="Credit limit (INR)"
                placeholder="4,000"
                keyboardType="decimal-pad"
                value={limitRupees}
                onChangeText={setLimitRupees}
                accessibilityLabel="Credit limit in INR"
              />
            ) : null}
            <TextField
              containerStyle={styles.half}
              label="Outstanding balance (INR)"
              required
              placeholder="1,280"
              keyboardType="decimal-pad"
              value={balanceRupees}
              onChangeText={setBalanceRupees}
              accessibilityLabel="Outstanding balance in INR"
            />
          </View>

          {!revolving ? (
            <TextField
              label="Monthly EMI (INR, optional)"
              placeholder="e.g., 950"
              keyboardType="decimal-pad"
              value={emiRupees}
              onChangeText={setEmiRupees}
              accessibilityLabel="Monthly EMI in INR (optional)"
            />
          ) : null}

          <View style={styles.row}>
            <TextField
              containerStyle={styles.half}
              label="Balance effective date"
              required
              placeholder="YYYY-MM-DD"
              value={effectiveDate}
              onChangeText={setEffectiveDate}
              maxLength={10}
              accessibilityLabel="Balance effective date"
            />
            <TextField
              containerStyle={styles.half}
              label="Due day (1–31, optional)"
              placeholder="e.g., 15"
              keyboardType="number-pad"
              value={dueDay}
              onChangeText={setDueDay}
              maxLength={2}
              accessibilityLabel="Due day of month"
            />
          </View>

          <TextField
            label="Note (optional)"
            placeholder="e.g., Everyday rewards card"
            value={note}
            onChangeText={setNote}
            multiline
            accessibilityLabel="Account note (optional)"
          />

          {error ? <InlineAlert message={error} tone="danger" /> : null}

          <View style={styles.submitWrap}>
            <Button
              label="Save credit account"
              variant="primary"
              size="lg"
              loading={saving}
              disabled={saving}
              onPress={() => void handleSave()}
              accessibilityLabel="Save credit account"
            />
          </View>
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
  content: {
    paddingTop: stitchSpacing.sm,
    paddingBottom: stitchSpacing.lg,
    paddingHorizontal: stitchLayout.pageMargin,
    gap: stitchSpacing.sm,
  },
  form: { gap: stitchSpacing.sm },
  fieldGroup: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: stitchSpacing.sm },
  half: { flex: 1 },
  submitWrap: { paddingTop: stitchSpacing.sm },
}));
