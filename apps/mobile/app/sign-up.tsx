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
  SuccessState,
  TextField,
} from '../src/components/stitch';
import { signInWithGoogleOAuth } from '../src/lib/oauth';
import { getSupabaseMobileClient } from '../src/lib/supabase';
import { getMfaStatus, needsMfaChallenge } from '../src/lib/mfa';
import { markFingerprintOfferEligible } from '../src/lib/biometric';
import { createThemedStyles, stitchColors } from '../src/theme/stitch';

export default function SignUpScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSignUp() {
    setError(null);
    setSuccess(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    const supabase = getSupabaseMobileClient();
    if (!supabase) {
      setError('Supabase Auth is not configured yet.');
      return;
    }

    setLoading(true);
    try {
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: 'creditcompass://auth/callback',
        },
      });
      if (signUpError) {
        setError(signUpError.message || 'Unable to create account.');
        return;
      }
      // Supabase returns an obfuscated user with empty `identities` when the email already exists
      // (including accounts created via Google OAuth).
      if (signUpData?.user && Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
        setError(
          'An account with this email already exists. Please sign in (with password or Google) or use Forgot Password.',
        );
        return;
      }
      if (signUpData?.session) {
        // Account created and signed in: mark first-account creation so the
        // biometric gate offers the one-time fingerprint enrollment choice,
        // then continue to onboarding/dashboard.
        let mfaPending = false;
        try {
          mfaPending = needsMfaChallenge(await getMfaStatus(supabase));
        } catch {
          mfaPending = false;
        }
        router.replace(mfaPending ? '/mfa?next=/' : '/');
        return;
      }
      setSuccess('Account created! Please check your email to verify your address.');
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
      title="Create your account"
      subtitle="A calmer way to understand and strengthen your credit habits."
      footer={
        <View style={styles.footerRow}>
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
            Already have an account?
          </StitchText>
          <Link href="/sign-in" asChild>
            <Pressable accessibilityRole="link" accessibilityLabel="Sign in" hitSlop={8}>
              <StitchText variant="labelMd" color={stitchColors.tealText}>
                Sign in
              </StitchText>
            </Pressable>
          </Link>
        </View>
      }
    >
      <TextField
        label="Full name"
        placeholder="Your name"
        autoCapitalize="words"
        autoComplete="name"
        leftIcon="person"
        value={fullName}
        onChangeText={setFullName}
        editable={!loading}
      />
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
        placeholder="Minimum 8 characters"
        autoComplete="new-password"
        hint="Use at least 8 characters."
        value={password}
        onChangeText={setPassword}
        editable={!loading}
      />
      <PasswordField
        label="Confirm password"
        placeholder="Re-enter your password"
        autoComplete="new-password"
        value={confirm}
        onChangeText={setConfirm}
        editable={!loading}
      />
      {error ? <InlineAlert message={error} tone="danger" /> : null}
      {success ? <SuccessState title="Account created" message={success} inline /> : null}
      <Button
        label={loading ? 'Creating…' : 'Create account'}
        onPress={() => void handleSignUp()}
        loading={loading}
        size="lg"
      />
      <View style={styles.dividerRow}>
        <View style={styles.divider} />
        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
          or
        </StitchText>
        <View style={styles.divider} />
      </View>
      <GoogleSignInButton onPress={() => void handleGoogle()} loading={loading} />
      <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
        By continuing you agree to use CreditCompass for educational purposes. We never ask for account numbers or SSN.
      </StitchText>
    </AuthLayout>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { flex: 1, height: 1, backgroundColor: colors.lightOutlineVariant },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
}));
