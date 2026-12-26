import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';

export const stitchFontAssets = {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} as const;

/** Loads the Ocean Glass typefaces once at the app root; screens remain usable if loading fails. */
export function useStitchFonts(): { fontsLoaded: boolean; fontError: Error | null } {
  const [fontsLoaded, fontError] = useFonts(stitchFontAssets);
  return { fontsLoaded: Boolean(fontsLoaded || fontError), fontError: fontError ?? null };
}
