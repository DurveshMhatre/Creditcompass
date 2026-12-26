import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { router as expoRouter, type Href } from 'expo-router';
import { createThemedStyles, stitchRadius, stitchLayout } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
import { BrandMark } from './BrandMark';
import { Icon } from './Icon';
import { StitchText } from './StitchText';

export interface HeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  right?: ReactNode;
  left?: ReactNode;
  transparent?: boolean;
  style?: StyleProp<ViewStyle>;
  titleAlign?: 'left' | 'center';
}

/** Stitch app-bar with accessible 44px circular back button and trailing slot. */
export function Header({
  title,
  subtitle,
  showBack = true,
  onBack,
  right,
  left,
  transparent = false,
  style,
  titleAlign = 'left',
}: HeaderProps) {
  const { colors } = useStitchTheme();
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (expoRouter.canGoBack()) {
      expoRouter.back();
    } else {
      expoRouter.replace('/dashboard' as Href);
    }
  };

  return (
    <View style={[styles.wrap, transparent && { backgroundColor: 'transparent' }, style]}>
      <View style={styles.side}>
        {left}
        {!showBack && !left ? (
          <View style={styles.emblem} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <BrandMark size={26} />
          </View>
        ) : null}
        {showBack && !left ? (
          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [styles.circleBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={6}
          >
            <Icon name="arrow_back" size={20} />
          </Pressable>
        ) : null}
      </View>
      {title ? (
        <View style={[styles.titleWrap, titleAlign === 'center' && styles.center]}>
          <View style={styles.titleTextWrap}>
            <View accessibilityRole="header">
              <StitchText variant="headlineMd" numberOfLines={1} color={colors.lightOnSurface}>
                {title}
              </StitchText>
            </View>
            {subtitle ? <HeaderSubtitle subtitle={subtitle} subtitleColor={colors.lightOnSurfaceVariant} /> : null}
          </View>
        </View>
      ) : (
        <View style={styles.spacer} />
      )}
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

function HeaderSubtitle({ subtitle, subtitleColor }: { subtitle: string; subtitleColor: string }) {
  return (
    <StitchText variant="bodySm" color={subtitleColor} numberOfLines={1}>
      {subtitle}
    </StitchText>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  wrap: {
    minHeight: 48,
    paddingHorizontal: stitchLayout.pageMargin,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    gap: 8,
  },
  side: {
    width: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  right: {
    alignItems: 'flex-end',
    width: 'auto',
    minWidth: 44,
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  center: { justifyContent: 'center' },
  titleTextWrap: { flexShrink: 1 },
  spacer: { flex: 1 },
  emblem: {
    width: 44,
    height: 44,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.72, backgroundColor: colors.lightSurfaceVariant },
}));
