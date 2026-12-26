import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import {
  AuthLayout,
  Button,
  InlineAlert,
  PasswordField,
  StitchText,
  SuccessState,
} from '../src/components/stitch';
import { getSupabaseMobileClient } from '../src/lib/supabase';
import { createThemedStyles, stitchColors } from '../src/theme/stitch';

export default function ResetPasswordScreen() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleUpdate() {
    setError(null);
    setMessage(null);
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
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError('Unable to update password. Your reset link may have expired.');
        return;
      }
      setMessage('Password updated! You can now sign in.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password you haven’t used before."
      showBack={false}
      footer={
        <View style={styles.footerRow}>
          <Link href="/sign-in" asChild>
            <Pressable accessibilityRole="link" accessibilityLabel="Go to sign in" hitSlop={8}>
              <StitchText variant="labelMd" color={stitchColors.tealText}>
                Go to sign in
              </StitchText>
            </Pressable>
          </Link>
        </View>
      }
    >
      <PasswordField
        label="New password"
        placeholder="Minimum 8 characters"
        autoComplete="new-password"
        value={password}
        onChangeText={setPassword}
        editable={!loading}
      />
      <PasswordField
        label="Confirm new password"
        placeholder="Re-enter new password"
        autoComplete="new-password"
        value={confirm}
        onChangeText={setConfirm}
        editable={!loading}
      />
      {error ? <InlineAlert message={error} tone="danger" /> : null}
      {message ? <SuccessState title="Password updated" message={message} inline /> : null}
      <Button
        label={loading ? 'Updating…' : 'Update password'}
        onPress={() => void handleUpdate()}
        loading={loading}
        size="lg"
      />
    </AuthLayout>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
}));
