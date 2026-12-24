import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { router as expoRouter, type Href } from 'expo-router';
import { stitchColors, stitchRadius, stitchLayout } from '../../theme/stitch';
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
              <HeaderTitle>{title}</HeaderTitle>
            </View>
            {subtitle ? <HeaderSubtitle>{subtitle}</HeaderSubtitle> : null}
          </View>
        </View>
      ) : (
        <View style={styles.spacer} />
      )}
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

function HeaderTitle({ children }: { children: ReactNode }) {
  return (
    <StitchText variant="headlineMd" numberOfLines={1}>
      {children}
    </StitchText>
  );
}

function HeaderSubtitle({ children }: { children: ReactNode }) {
  return (
    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} numberOfLines={1}>
      {children}
    </StitchText>
  );
}

const styles = StyleSheet.create({
  wrap: {
    minHeight: 48,
    paddingHorizontal: stitchLayout.pageMargin,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: stitchColors.lightBackground,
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
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: stitchColors.lightOutlineVariant,
    backgroundColor: stitchColors.lightSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.72, backgroundColor: stitchColors.lightSurfaceVariant },
});
