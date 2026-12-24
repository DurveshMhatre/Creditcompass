import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { getSupabaseMobileClient } from './supabase';

WebBrowser.maybeCompleteAuthSession();

const APP_SCHEME = 'creditcompass';
const AUTH_CALLBACK_PATH = 'auth/callback';
const INSTALLED_AUTH_REDIRECT = `${APP_SCHEME}://${AUTH_CALLBACK_PATH}`;

export type GoogleOAuthResult =
  | { ok: true }
  | { ok: false; cancelled?: boolean; message: string };

function isExpoGoClient(): boolean {
  return (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo'
  );
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/**
 * Redirect URI used for Supabase Google OAuth.
 *
 * Installed Android/iOS builds (development, preview, production) must use the
 * app's custom scheme directly: `creditcompass://auth/callback`. This exact URL
 * has to be present in Supabase Auth -> URL Configuration -> Redirect URLs.
 *
 * Expo Go cannot receive the custom scheme: it always uses a temporary
 * `exp://<host>:<port>/--/auth/callback` URL. Supabase falls back to the project
 * Site URL (commonly `http://localhost:3000`) whenever the supplied redirect is
 * not allowlisted, which is what makes Expo Go open localhost after Google.
 */
export function getGoogleOAuthRedirectUri(): string {
  if (Platform.OS !== 'web' && !isExpoGoClient()) {
    return INSTALLED_AUTH_REDIRECT;
  }
  return AuthSession.makeRedirectUri({
    scheme: APP_SCHEME,
    path: AUTH_CALLBACK_PATH,
    native: INSTALLED_AUTH_REDIRECT,
  });
}

/**
 * Browser-based Google OAuth via Supabase Auth + PKCE + Expo deep link
 * (`creditcompass://auth/callback`). No Google client secret is bundled into
 * the Android app.
 */
export async function signInWithGoogleOAuth(): Promise<GoogleOAuthResult> {
  const supabase = getSupabaseMobileClient();
  if (!supabase) {
    return { ok: false, message: 'Supabase Auth is not configured yet.' };
  }

  // Fail fast instead of letting Supabase silently fall back to its Site URL
  // (often http://localhost:3000) when Expo Go's temporary redirect URL is not
  // allowlisted. Remote push also requires a development/preview build, so the
  // installed build is the supported path for both capabilities.
  if (Platform.OS !== 'web' && isExpoGoClient()) {
    return {
      ok: false,
      message:
        'Google sign-in is not available in Expo Go. Expo Go uses a temporary exp:// redirect that does not match creditcompass://auth/callback, so Supabase falls back to its Site URL (often http://localhost:3000). Use an EAS development or preview build to sign in with Google.',
    };
  }

  const redirectTo = getGoogleOAuthRedirectUri();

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

  const parsed = parseUrl(result.url);
  if (!parsed) {
    return { ok: false, message: 'Invalid OAuth callback: malformed redirect URL.' };
  }

  // Defensive guard: if Supabase still redirected to a localhost Site URL, do
  // not try to exchange it; surface the exact URL the founder must allowlist.
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || parsed.protocol === 'http:') {
    return {
      ok: false,
      message: `Google sign-in returned to ${parsed.origin} instead of the app. Add ${redirectTo} to Supabase Auth Redirect URLs and set the Supabase Site URL to your deployed web origin, not localhost.`,
    };
  }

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
