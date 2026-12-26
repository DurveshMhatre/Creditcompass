import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import {
  BrandMark,
  Card,
  Icon,
  InlineAlert,
  Screen,
  StitchText,
  SuccessState,
  TextField,
} from '../src/components/stitch';
import { getSupabaseMobileClient } from '../src/lib/supabase';
import { createThemedStyles, stitchColors, stitchLayout, stitchRadius } from '../src/theme/stitch';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleReset() {
    setError(null);
    setMessage(null);
    if (!email.trim()) {
      setError('Please enter your registered email address.');
      return;
    }
    const supabase = getSupabaseMobileClient();
    if (!supabase) {
      setError('Supabase Auth is not configured yet.');
      return;
    }
    setLoading(true);
    try {
      await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: 'creditcompass://reset-password',
      });
      setMessage('If an account exists for that email, a reset link has been sent.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen
      padded={false}
      keyboardAvoiding
      contentStyle={styles.scrollContent}
      footer={
        <View style={styles.footerRow}>
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
            Remembered your password?
          </StitchText>
          <Link href="/sign-in" asChild>
            <Pressable accessibilityRole="link" accessibilityLabel="Back to Sign In" hitSlop={8}>
              <StitchText variant="labelMd" color={stitchColors.lightPrimaryDeep}>
                Back to Sign In
              </StitchText>
            </Pressable>
          </Link>
        </View>
      }
    >
      {/* Top Bar: Circular back button + centered BrandMark badge */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/sign-in'))}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <Icon name="arrow_back" size={20} color={stitchColors.lightOnSurface} />
        </Pressable>
        <View style={styles.logoBadge}>
          <BrandMark size={28} />
        </View>
        <View style={styles.topBarSpacer} />
      </View>

      <View style={styles.body}>
        {/* Headline & Subtitle */}
        <View style={styles.heading}>
          <StitchText variant="headlineLg" color={stitchColors.lightOnSurface} accessibilityRole="header">
            Reset your password
          </StitchText>
          <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
            Enter your registered email address and we will send a secure recovery link.
          </StitchText>
        </View>

        {/* Frosted Porcelain Glass Form Card */}
        <Card style={styles.formCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.iconTile}>
              <Icon name="lock_reset" size={24} color={stitchColors.lightPrimaryDeep} />
            </View>
            <View style={styles.cardHeaderText}>
              <StitchText variant="titleMd" color={stitchColors.lightOnSurface}>
                Account recovery
              </StitchText>
              <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                We’ll email you a secure one-time reset link.
              </StitchText>
            </View>
          </View>

          <TextField
            label="Email address"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            leftIcon="mail"
            value={email}
            onChangeText={setEmail}
            editable={!loading}
          />

          {error ? <InlineAlert message={error} tone="danger" /> : null}
          {message ? <SuccessState title="Check your inbox" message={message} inline /> : null}

          <Pressable
            onPress={() => void handleReset()}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Send Recovery Link"
            accessibilityState={{ disabled: loading, busy: loading }}
            style={({ pressed }) => [
              styles.submitBtn,
              loading && styles.btnDisabled,
              pressed && !loading && styles.pressed,
            ]}
          >
            <StitchText variant="labelLg" color="#FFFFFF">
              {loading ? 'Sending…' : 'Send Recovery Link'}
            </StitchText>
            <Icon name="send" size={18} color="#FFFFFF" />
          </Pressable>
        </Card>
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  scrollContent: { flexGrow: 1, gap: 16, paddingBottom: 24 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: stitchLayout.pageMargin,
    paddingTop: 6,
    minHeight: 52,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarSpacer: { width: 44 },
  body: {
    paddingHorizontal: stitchLayout.pageMargin,
    gap: 20,
  },
  heading: { gap: 6 },
  formCard: {
    padding: 20,
    gap: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardHeaderText: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.lightPrimaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtn: {
    minHeight: 50,
    borderRadius: stitchRadius.full,
    backgroundColor: '#102A43',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  btnDisabled: { opacity: 0.6 },
  pressed: { opacity: 0.82 },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 18,
    paddingHorizontal: stitchLayout.pageMargin,
  },
}));
