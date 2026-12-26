import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { getSupabaseMobileClient } from './supabase';

export type GoogleOAuthResult =
  | { ok: true }
  | { ok: false; cancelled?: boolean; message: string };

function isExpoGoClient(): boolean {
  return (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo'
  );
}

function getGoogleWebClientId(): string | null {
  const value = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  return value ? value : null;
}

let configuredWebClientId: string | null = null;

function configureGoogleSignin(webClientId: string): void {
  if (configuredWebClientId === webClientId) {
    return;
  }
  // Only the public Web client ID is required on Android to request an ID token.
  // Never configure or bundle a client secret or service-role key in the app.
  GoogleSignin.configure({ webClientId });
  configuredWebClientId = webClientId;
}

/**
 * Native Google Sign-In via `@react-native-google-signin/google-signin`
 * (Google Play services account picker) followed by Supabase ID-token sign-in.
 *
 * No browser redirect / `creditcompass://auth/callback` round-trip and no
 * Google client secret are involved. Requires an installed development or
 * preview build (not Expo Go) with the public Web client ID configured and a
 * Google Cloud Android OAuth client matching `com.creditcompass.app` plus the
 * app's signing SHA-1.
 */
export async function signInWithGoogleOAuth(): Promise<GoogleOAuthResult> {
  const supabase = getSupabaseMobileClient();
  if (!supabase) {
    return { ok: false, message: 'Supabase Auth is not configured yet.' };
  }

  if (Platform.OS === 'web') {
    return {
      ok: false,
      message: 'Native Google sign-in is not available on web. Use the Android app or web sign-in.',
    };
  }

  if (isExpoGoClient()) {
    return {
      ok: false,
      message:
        'Google sign-in is not available in Expo Go because it requires native Google Play services code. Use a development or preview build.',
    };
  }

  const webClientId = getGoogleWebClientId();
  if (!webClientId) {
    return {
      ok: false,
      message:
        'Google sign-in is not configured. Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID to the Google Cloud Web client ID and rebuild the app.',
    };
  }

  try {
    configureGoogleSignin(webClientId);

    const playServicesAvailable = await GoogleSignin.hasPlayServices({
      showPlayServicesUpdateDialog: true,
    });
    if (!playServicesAvailable) {
      return {
        ok: false,
        message:
          'Google Play services is unavailable or outdated on this device. Update Google Play services and try again.',
      };
    }

    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) {
      return { ok: false, cancelled: true, message: 'Google sign-in was cancelled.' };
    }

    const idToken = response.data.idToken;
    if (!idToken) {
      return {
        ok: false,
        message:
          'Google sign-in did not return an ID token. Check that the Google Cloud Android OAuth client matches package com.creditcompass.app and this build SHA-1, and that EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is the Web client ID.',
      };
    }

    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });
    if (error) {
      return {
        ok: false,
        message:
          'Unable to establish a Supabase session from Google sign-in. Confirm the Google provider is enabled in Supabase with the Web client ID and matching nonce settings.',
      };
    }

    return { ok: true };
  } catch (error) {
    if (isErrorWithCode(error)) {
      switch (error.code) {
        case statusCodes.SIGN_IN_CANCELLED:
          return { ok: false, cancelled: true, message: 'Google sign-in was cancelled.' };
        case statusCodes.IN_PROGRESS:
          return { ok: false, message: 'Google sign-in is already in progress.' };
        case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
          return {
            ok: false,
            message:
              'Google Play services is unavailable or outdated on this device. Update Google Play services and try again.',
          };
        case '10':
          return {
            ok: false,
            message:
              'Google Play services rejected this Android app (error 10 / DEVELOPER_ERROR). Register an Android OAuth client in Google Cloud with package name com.creditcompass.app and this APK signing SHA-1 (run apksigner --print-certs on the installed APK), use the Web application client ID from the same project, and retry.',
          };
        default:
          return {
            ok: false,
            message: `Google sign-in failed (${error.code}). Check the Google Cloud Android OAuth client package name, SHA-1 fingerprint, and Web client ID.`,
          };
      }
    }
    return { ok: false, message: 'Google sign-in failed. Please try again.' };
  }
}
