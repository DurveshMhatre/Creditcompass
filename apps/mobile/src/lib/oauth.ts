import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { getSupabaseMobileClient } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export type GoogleOAuthResult =
  | { ok: true }
  | { ok: false; cancelled?: boolean; message: string };

/**
 * Browser-based Google OAuth via Supabase Auth + PKCE + Expo deep link (`creditcompass://auth/callback`).
 * No Google client secret is bundled into the Android app.
 */
export async function signInWithGoogleOAuth(): Promise<GoogleOAuthResult> {
  const supabase = getSupabaseMobileClient();
  if (!supabase) {
    return { ok: false, message: 'Supabase Auth is not configured yet.' };
  }

  const redirectTo = AuthSession.makeRedirectUri({
    scheme: 'creditcompass',
    path: 'auth/callback',
  });
  console.log('[OAuth] redirectTo =', redirectTo);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error || !data?.url) {
    return { ok: false, message: 'Unable to start Google sign-in. Please try again.' };
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type === 'cancel' || result.type === 'dismiss') {
    return { ok: false, cancelled: true, message: 'Google sign-in was cancelled.' };
  }
  if (result.type !== 'success' || !result.url) {
    return { ok: false, message: 'Google sign-in did not complete.' };
  }

  const parsed = new URL(result.url);
  const code = parsed.searchParams.get('code');
  const errorDesc = parsed.searchParams.get('error_description') ?? parsed.searchParams.get('error');

  if (errorDesc) {
    return { ok: false, message: errorDesc };
  }
  if (!code) {
    return { ok: false, message: 'Invalid OAuth callback: missing authorization code.' };
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return { ok: false, message: 'Failed to establish session from Google sign-in.' };
  }

  return { ok: true };
}
