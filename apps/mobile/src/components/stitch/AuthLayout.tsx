import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { createThemedStyles, stitchColors, stitchLayout, stitchRadius, stitchShadows } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
import { Icon } from './Icon';
import { BrandMark } from './BrandMark';
import { GlassSurface } from './GlassSurface';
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
  const { resolved, colors } = useStitchTheme();
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/welcome' as Href);
  };
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.lightBackground }]} edges={['top', 'left', 'right', 'bottom']}>
      <View pointerEvents="none" style={styles.ambientOne} />
      <View pointerEvents="none" style={styles.ambientTwo} />
      <KeyboardAvoidingView key={resolved} style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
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

            <GlassSurface strong borderRadius={stitchRadius.xl} style={styles.bodyCard}>{children}</GlassSurface>
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  safe: { flex: 1, overflow: 'hidden' },
  flex: { flex: 1 },
  ambientOne: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    top: -130,
    right: -120,
    backgroundColor: colors.ambientOne,
    opacity: 0.8,
  },
  ambientTwo: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: 170,
    bottom: -180,
    left: -150,
    backgroundColor: colors.ambientTwo,
    opacity: 0.55,
  },
  center: { flex: 1, width: '100%', maxWidth: stitchLayout.maxWidth, alignSelf: 'center' },
  scroll: { flexGrow: 1, paddingHorizontal: stitchLayout.pageMargin, paddingTop: 6, paddingBottom: 18, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlaceholder: { width: 44, height: 44 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { gap: 6 },
  bodyCard: {
    gap: 12,
    padding: 18,
    borderRadius: stitchRadius.xl,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurfaceStrong,
    ...stitchShadows.card,
  },
  footer: {
    paddingHorizontal: stitchLayout.pageMargin,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
  },
}));
