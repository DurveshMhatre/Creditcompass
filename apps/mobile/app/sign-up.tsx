import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { signInWithGoogleOAuth } from '../src/lib/oauth';
import { getSupabaseMobileClient } from '../src/lib/supabase';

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
        setError('An account with this email already exists. Please sign in (with password or Google) or use Forgot Password.');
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
      router.replace('/');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Create account</Text>
        <TextInput style={styles.input} placeholder="Full name" value={fullName} onChangeText={setFullName} />
        <TextInput
          style={styles.input}
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Password (min 8 chars)"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        <TextInput
          style={styles.input}
          placeholder="Confirm password"
          secureTextEntry
          value={confirm}
          onChangeText={setConfirm}
        />
        {error && <Text style={styles.error}>{error}</Text>}
        {success && <Text style={styles.success}>{success}</Text>}

        <Pressable style={styles.primaryBtn} disabled={loading} onPress={() => void handleSignUp()}>
          <Text style={styles.primaryText}>{loading ? 'Creating…' : 'Create account'}</Text>
        </Pressable>

        <Pressable style={styles.secondaryBtn} disabled={loading} onPress={() => void handleGoogle()}>
          <Text style={styles.secondaryText}>Continue with Google</Text>
        </Pressable>

        <Link href="/sign-in" style={styles.link}>
          Already have an account? Sign in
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
  secondaryBtn: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    alignItems: 'center',
  },
  secondaryText: { color: colors.navy[900], fontWeight: '600' },
  link: { color: colors.teal[600], fontSize: 13, fontWeight: '600', marginTop: spacing.xs },
});
