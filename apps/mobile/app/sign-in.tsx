import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { signInWithGoogleOAuth } from '../src/lib/oauth';
import { getSupabaseMobileClient } from '../src/lib/supabase';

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
      router.replace('/');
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
      router.replace('/');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Sign in</Text>
        <TextInput
          style={styles.input}
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          secureTextEntry
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
        />
        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable style={styles.primaryBtn} disabled={loading} onPress={() => void handleSignIn()}>
          <Text style={styles.primaryText}>{loading ? 'Signing in…' : 'Sign in'}</Text>
        </Pressable>

        <Pressable style={styles.secondaryBtn} disabled={loading} onPress={() => void handleGoogle()}>
          <Text style={styles.secondaryText}>Continue with Google</Text>
        </Pressable>

        <View style={styles.links}>
          <Link href="/forgot-password" style={styles.link}>
            Forgot password?
          </Link>
          <Link href="/sign-up" style={styles.link}>
            Create account
          </Link>
        </View>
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
  primaryBtn: {
    backgroundColor: colors.navy[900],
    borderRadius: radius.sm,
    padding: spacing.sm,
    alignItems: 'center',
  },
  primaryText: { color: colors.text.inverse, fontWeight: '600' },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    alignItems: 'center',
  },
  secondaryText: { color: colors.navy[900], fontWeight: '600' },
  links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
  link: { color: colors.teal[600], fontSize: 13, fontWeight: '600' },
});
