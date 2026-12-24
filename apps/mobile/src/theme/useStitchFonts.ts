import { useFonts } from 'expo-font';
import { InstrumentSans_400Regular, InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans';
import { SourceCodePro_500Medium } from '@expo-google-fonts/source-code-pro';
import {
  WixMadeforDisplay_600SemiBold,
  WixMadeforDisplay_700Bold,
} from '@expo-google-fonts/wix-madefor-display';

export const stitchFontAssets = {
  InstrumentSans_400Regular,
  InstrumentSans_600SemiBold,
  SourceCodePro_500Medium,
  WixMadeforDisplay_600SemiBold,
  WixMadeforDisplay_700Bold,
} as const;

/** Loads the Stitch typefaces once at the app root; screens remain usable if loading fails. */
export function useStitchFonts(): { fontsLoaded: boolean; fontError: Error | null } {
  const [fontsLoaded, fontError] = useFonts(stitchFontAssets);
  return { fontsLoaded: Boolean(fontsLoaded || fontError), fontError: fontError ?? null };
}
