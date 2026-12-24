import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { stitchColors, stitchLayout, stitchRadius } from '../../theme/stitch';
import { Icon } from './Icon';
import { BrandMark } from './BrandMark';
import { StitchText } from './StitchText';

export interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  showBack?: boolean;
  onBack?: () => void;
  brand?: boolean;
}

/** Stitch auth/onboarding shell with safe scrolling, keyboard avoidance and branded header. */
export function AuthLayout({ title, subtitle, children, footer, showBack = true, onBack, brand = true }: AuthLayoutProps) {
  const router = useRouter();
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/welcome' as Href);
  };
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.center}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.topRow}>
              {showBack ? (
                <Pressable
                  onPress={handleBack}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                  hitSlop={6}
                  style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.72 }]}
                >
                  <Icon name="arrow_back" size={20} />
                </Pressable>
              ) : (
                <View style={styles.backPlaceholder} />
              )}
              {brand ? (
                <View style={styles.brandRow}>
                  <BrandMark size={30} />
                  <StitchText variant="titleMd" color={stitchColors.lightPrimary}>
                    CreditCompass
                  </StitchText>
                </View>
              ) : (
                <View style={styles.backPlaceholder} />
              )}
              <View style={styles.backPlaceholder} />
            </View>

            <View style={styles.heading}>
              <StitchText variant="headlineLg" accessibilityRole="header">
                {title}
              </StitchText>
              {subtitle ? (
                <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
                  {subtitle}
                </StitchText>
              ) : null}
            </View>

            <View style={styles.body}>{children}</View>
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: stitchColors.lightSurface },
  flex: { flex: 1 },
  center: { flex: 1, width: '100%', maxWidth: stitchLayout.maxWidth, alignSelf: 'center' },
  scroll: { flexGrow: 1, paddingHorizontal: stitchLayout.pageMargin, paddingTop: 6, paddingBottom: 16, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: stitchColors.lightOutlineVariant,
    backgroundColor: stitchColors.lightSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlaceholder: { width: 44, height: 44 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { gap: 6 },
  body: { gap: 12 },
  footer: {
    paddingHorizontal: stitchLayout.pageMargin,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: stitchColors.lightOutlineVariant,
    backgroundColor: stitchColors.lightSurface,
  },
});
