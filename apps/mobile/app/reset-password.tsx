import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { getSupabaseMobileClient } from '../src/lib/supabase';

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
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Reset password</Text>
        <TextInput
          style={styles.input}
          placeholder="New password (min 8 chars)"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        <TextInput
          style={styles.input}
          placeholder="Confirm new password"
          secureTextEntry
          value={confirm}
          onChangeText={setConfirm}
        />
        {error && <Text style={styles.error}>{error}</Text>}
        {message && <Text style={styles.success}>{message}</Text>}
        <Pressable style={styles.primaryBtn} disabled={loading} onPress={() => void handleUpdate()}>
          <Text style={styles.primaryText}>{loading ? 'Updating…' : 'Update password'}</Text>
        </Pressable>
        <Link href="/sign-in" style={styles.link}>
          Go to sign in
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface.light, padding: spacing.lg, justifyContent: 'center' },
  card: {
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { color: colors.navy[900], fontSize: 22, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    fontSize: 15,
  },
  error: { color: colors.status.danger, fontSize: 13 },
  success: { color: colors.status.positive, fontSize: 13 },
  primaryBtn: {
    backgroundColor: colors.navy[900],
    borderRadius: radius.sm,
    padding: spacing.sm,
    alignItems: 'center',
  },
  primaryText: { color: colors.text.inverse, fontWeight: '600' },
  link: { color: colors.teal[600], fontSize: 13, fontWeight: '600', marginTop: spacing.xs },
});
