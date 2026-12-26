import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import {
  AuthLayout,
  Button,
  GoogleSignInButton,
  InlineAlert,
  PasswordField,
  StitchText,
  TextField,
} from '../src/components/stitch';
import { signInWithGoogleOAuth } from '../src/lib/oauth';
import { getSupabaseMobileClient } from '../src/lib/supabase';
import { getMfaStatus, needsMfaChallenge } from '../src/lib/mfa';
import { createThemedStyles, stitchColors } from '../src/theme/stitch';

export default function SignInScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignIn() {
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    const supabase = getSupabaseMobileClient();
    if (!supabase) {
      setError('Supabase Auth is not configured yet.');
      return;
    }
    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError('Invalid email or password.');
        return;
      }
      let mfaPending = false;
      try {
        const mfaStatus = await getMfaStatus(supabase);
        mfaPending = needsMfaChallenge(mfaStatus);
      } catch {
        // Continue to the splash screen, which re-checks MFA and the API will
        // still reject an AAL1 session for an MFA-enrolled account.
      }
      router.replace(mfaPending ? '/mfa?next=/' : '/');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setLoading(true);
    try {
      const res = await signInWithGoogleOAuth();
      if (!res.ok) {
        if (!res.cancelled) setError(res.message);
        return;
      }
      const supabase = getSupabaseMobileClient();
      let mfaPending = false;
      if (supabase) {
        try {
          mfaPending = needsMfaChallenge(await getMfaStatus(supabase));
        } catch {
          mfaPending = false;
        }
      }
      router.replace(mfaPending ? '/mfa?next=/' : '/');
    } catch {
      setError('Google sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to keep building your credit confidence."
      footer={
        <View style={styles.footerRow}>
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
            New to CreditCompass?
          </StitchText>
          <Link href="/sign-up" asChild>
            <Pressable accessibilityRole="link" accessibilityLabel="Create an account" hitSlop={8}>
              <StitchText variant="labelMd" color={stitchColors.tealText}>
                Create account
              </StitchText>
            </Pressable>
          </Link>
        </View>
      }
    >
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
      <PasswordField
        label="Password"
        placeholder="Enter your password"
        autoComplete="current-password"
        value={password}
        onChangeText={setPassword}
        editable={!loading}
      />
      <View style={styles.forgotRow}>
        <Link href="/forgot-password" asChild>
          <Pressable accessibilityRole="link" accessibilityLabel="Forgot password" hitSlop={8}>
            <StitchText variant="labelMd" color={stitchColors.tealText}>
              Forgot password?
            </StitchText>
          </Pressable>
        </Link>
      </View>
      {error ? <InlineAlert message={error} tone="danger" /> : null}
      <Button label={loading ? 'Signing in…' : 'Sign in'} onPress={() => void handleSignIn()} loading={loading} size="lg" />
      <View style={styles.dividerRow}>
        <View style={styles.divider} />
        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
          or
        </StitchText>
        <View style={styles.divider} />
      </View>
      <GoogleSignInButton onPress={() => void handleGoogle()} loading={loading} />
      <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
        Educational platform. CreditCompass is not a credit bureau.
      </StitchText>
    </AuthLayout>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  forgotRow: { alignItems: 'flex-end', marginTop: -4 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { flex: 1, height: 1, backgroundColor: colors.lightOutlineVariant },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
}));
