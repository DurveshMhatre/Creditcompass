import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { getStitchPalette, setStitchThemeMode, type StitchPalette } from './stitch';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  colors: StitchPalette;
  setPreference: (preference: ThemePreference) => Promise<void>;
}

const STORAGE_KEY = 'creditcompass_theme_preference';

const ThemeContext = createContext<ThemeContextValue>({
  preference: 'system',
  resolved: 'light',
  colors: getStitchPalette('light'),
  setPreference: async () => undefined,
});

function isPreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

/**
 * Persisted System / Light / Dark theme provider. The active palette is
 * published to the Stitch theme store before children render, and the app
 * navigator consumes this context so mounted screens re-render on changes.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    let active = true;
    void SecureStore.getItemAsync(STORAGE_KEY)
      .then((stored) => {
        if (active && isPreference(stored)) setPreferenceState(stored);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const resolved: ResolvedTheme =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  // Publish synchronously before descendants render so live getters and lazy
  // style factories read the palette for this render pass.
  setStitchThemeMode(resolved);

  async function setPreference(next: ThemePreference) {
    setPreferenceState(next);
    try {
      await SecureStore.setItemAsync(STORAGE_KEY, next);
    } catch {
      // The choice still applies for this session if secure storage is unavailable.
    }
  }

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolved,
      colors: getStitchPalette(resolved),
      setPreference,
    }),
    [preference, resolved],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useStitchTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
