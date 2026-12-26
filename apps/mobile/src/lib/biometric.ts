import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

/**
 * Android fingerprint-only app lock preference.
 *
 * The enrollment prompt is offered once only when the user creates an account
 * or completes first-time onboarding. Existing signed-in launches never prompt.
 * After an explicit Enable / Not now choice, the prompt is never shown again.
 * Only fingerprint hardware is accepted; face recognition, device PIN fallback
 * and passkeys are not used.
 */

const ENABLED_KEY = 'creditcompass_fingerprint_enabled';
const OFFERED_KEY = 'creditcompass_fingerprint_offered';
const ELIGIBLE_KEY = 'creditcompass_fingerprint_offer_eligible';

const preferenceListeners = new Set<() => void>();

/** Notifies mounted gates/screens when the stored fingerprint preference changes. */
export function subscribeFingerprintPreference(listener: () => void): () => void {
  preferenceListeners.add(listener);
  return () => {
    preferenceListeners.delete(listener);
  };
}

function notifyFingerprintPreference(): void {
  for (const listener of preferenceListeners) {
    try {
      listener();
    } catch {
      // Listener failures must not block persisting the preference.
    }
  }
}

export interface FingerprintCapabilities {
  hasHardware: boolean;
  isEnrolled: boolean;
  fingerprintSupported: boolean;
  available: boolean;
}

export interface FingerprintState extends FingerprintCapabilities {
  enabled: boolean;
  offered: boolean;
  /** True once this user created an account / completed onboarding and may be offered enrollment. */
  eligible: boolean;
}

async function readFlag(key: string): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(key)) === 'true';
  } catch {
    return false;
  }
}

async function writeFlag(key: string, value: boolean): Promise<void> {
  await SecureStore.setItemAsync(key, value ? 'true' : 'false');
}

/** Detects fingerprint hardware + enrollment; non-fingerprint biometrics do not count. */
export async function getFingerprintCapabilities(): Promise<FingerprintCapabilities> {
  try {
    const [hasHardware, isEnrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    const fingerprintSupported = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
    return {
      hasHardware,
      isEnrolled,
      fingerprintSupported,
      available: hasHardware && isEnrolled && fingerprintSupported,
    };
  } catch {
    return { hasHardware: false, isEnrolled: false, fingerprintSupported: false, available: false };
  }
}

export async function getFingerprintState(): Promise<FingerprintState> {
  const [capabilities, enabled, offered, eligible] = await Promise.all([
    getFingerprintCapabilities(),
    readFlag(ENABLED_KEY),
    readFlag(OFFERED_KEY),
    readFlag(ELIGIBLE_KEY),
  ]);
  return {
    ...capabilities,
    // An enabled preference always counts as an explicit choice.
    enabled: enabled && capabilities.available,
    offered: offered || enabled,
    eligible: eligible || offered || enabled,
  };
}

/** Marks the account-creation / onboarding-complete milestone that permits the one-time offer. */
export async function markFingerprintOfferEligible(): Promise<void> {
  try {
    await writeFlag(ELIGIBLE_KEY, true);
    notifyFingerprintPreference();
  } catch {
    // Eligibility is a best-effort convenience; never block onboarding on it.
  }
}

/** Persists the user's explicit Enable / Not now decision. */
export async function setFingerprintChoice(enabled: boolean): Promise<void> {
  await Promise.all([writeFlag(OFFERED_KEY, true), writeFlag(ENABLED_KEY, enabled)]);
  notifyFingerprintPreference();
}

/**
 * Prompts for a fingerprint. Device PIN/pattern/passcode fallback is disabled
 * so the app lock remains fingerprint-only.
 */
export async function authenticateWithFingerprint(
  promptMessage = 'Unlock CreditCompass',
): Promise<{ ok: boolean; cancelled: boolean; message?: string }> {
  const capabilities = await getFingerprintCapabilities();
  if (!capabilities.available) {
    return {
      ok: false,
      cancelled: false,
      message: capabilities.hasHardware
        ? capabilities.fingerprintSupported
          ? 'Set up a fingerprint in Android settings to use fingerprint lock.'
          : 'This device does not support fingerprint authentication.'
        : 'This device does not have fingerprint hardware.',
    };
  }

  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancel',
      disableDeviceFallback: true,
    });
    if (result.success) return { ok: true, cancelled: false };
    if (result.error === 'user_cancel' || result.error === 'system_cancel' || result.error === 'app_cancel') {
      return { ok: false, cancelled: true };
    }
    if (result.error === 'not_enrolled' || result.error === 'not_available') {
      return {
        ok: false,
        cancelled: false,
        message: 'Fingerprint authentication is not available on this device right now.',
      };
    }
    return {
      ok: false,
      cancelled: false,
      message: 'Fingerprint not recognised. Try again.',
    };
  } catch {
    return { ok: false, cancelled: false, message: 'Unable to start fingerprint authentication. Try again.' };
  }
}
