import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import {
  AuthLayout,
  Button,
  InlineAlert,
  StitchText,
  SuccessState,
  TextField,
} from '../src/components/stitch';
import { getSupabaseMobileClient } from '../src/lib/supabase';
import { stitchColors } from '../src/theme/stitch';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleReset() {
    setError(null);
    setMessage(null);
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
    <AuthLayout
      title="Forgot password?"
      subtitle="Enter your email and we’ll send a secure link to reset your password."
      footer={
        <View style={styles.footerRow}>
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
            Remembered it?
          </StitchText>
          <Link href="/sign-in" asChild>
            <Pressable accessibilityRole="link" accessibilityLabel="Back to sign in" hitSlop={8}>
              <StitchText variant="labelMd" color={stitchColors.tealText}>
                Back to sign in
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
      {error ? <InlineAlert message={error} tone="danger" /> : null}
      {message ? <SuccessState title="Check your inbox" message={message} inline /> : null}
      <Button
        label={loading ? 'Sending…' : 'Send reset link'}
        onPress={() => void handleReset()}
        loading={loading}
        size="lg"
      />
      <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
        For your security, we don’t reveal whether an email address is registered.
      </StitchText>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
