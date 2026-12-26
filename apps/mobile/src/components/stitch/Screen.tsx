import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createThemedStyles, stitchColors, stitchLayout } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
import { BottomTabBar, type TabKey } from './BottomTabBar';

export interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  bottomTab?: TabKey;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboardAvoiding?: boolean;
  background?: string;
}

/** Shared Stitch screen shell: safe area, max-width reference layout, scrolling and optional tab bar/footer. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  bottomTab,
  footer,
  contentStyle,
  refreshing = false,
  onRefresh,
  keyboardAvoiding = false,
  background,
}: ScreenProps) {
  const { resolved, colors } = useStitchTheme();
  const backgroundColor = background ?? colors.lightBackground;
  const inner = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.scrollContent,
        padded && styles.padded,
        contentStyle,
        bottomTab && styles.scrollContentWithTab,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={stitchColors.secondary}
            colors={[stitchColors.secondary]}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, padded && styles.padded, contentStyle, bottomTab && styles.contentWithTab]}>
      {children}
    </View>
  );

  const body = (
    <View key={resolved} style={[styles.flex, { backgroundColor: backgroundColor }]}>
      {/* Material C: Soft Gaussian-faded atmospheric ocean orbs (no hard-edged geometric shapes). */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height="100%" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="ccOceanWash" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={resolved === 'dark' ? '#164E72' : '#2673A6'} stopOpacity={resolved === 'dark' ? 0.24 : 0.14} />
              <Stop offset="50%" stopColor={resolved === 'dark' ? '#0B1E33' : '#4C91C8'} stopOpacity={resolved === 'dark' ? 0.16 : 0.10} />
              <Stop offset="100%" stopColor="#164E72" stopOpacity={resolved === 'dark' ? 0.34 : 0.22} />
            </LinearGradient>
            <RadialGradient id="ccOrb1" cx="88%" cy="6%" rx="55%" ry="32%">
              <Stop offset="0%" stopColor="#4C91C8" stopOpacity={resolved === 'dark' ? 0.32 : 0.34} />
              <Stop offset="55%" stopColor="#4C91C8" stopOpacity={resolved === 'dark' ? 0.12 : 0.14} />
              <Stop offset="100%" stopColor="#4C91C8" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="ccOrb2" cx="4%" cy="28%" rx="58%" ry="34%">
              <Stop offset="0%" stopColor="#2673A6" stopOpacity={resolved === 'dark' ? 0.26 : 0.26} />
              <Stop offset="55%" stopColor="#4C91C8" stopOpacity={resolved === 'dark' ? 0.10 : 0.11} />
              <Stop offset="100%" stopColor="#2673A6" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="ccOrb3" cx="95%" cy="56%" rx="56%" ry="32%">
              <Stop offset="0%" stopColor="#2673A6" stopOpacity={resolved === 'dark' ? 0.26 : 0.24} />
              <Stop offset="55%" stopColor="#2673A6" stopOpacity={resolved === 'dark' ? 0.10 : 0.09} />
              <Stop offset="100%" stopColor="#2673A6" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="ccOrb4" cx="12%" cy="84%" rx="62%" ry="34%">
              <Stop offset="0%" stopColor="#164E72" stopOpacity={resolved === 'dark' ? 0.32 : 0.26} />
              <Stop offset="55%" stopColor="#2673A6" stopOpacity={resolved === 'dark' ? 0.12 : 0.11} />
              <Stop offset="100%" stopColor="#164E72" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="ccOrb5" cx="84%" cy="96%" rx="50%" ry="24%">
              <Stop offset="0%" stopColor="#4C91C8" stopOpacity={resolved === 'dark' ? 0.28 : 0.30} />
              <Stop offset="60%" stopColor="#4C91C8" stopOpacity={0.10} />
              <Stop offset="100%" stopColor="#4C91C8" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#ccOceanWash)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#ccOrb1)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#ccOrb2)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#ccOrb3)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#ccOrb4)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#ccOrb5)" />
        </Svg>
      </View>
      <View style={styles.centerColumn}>{inner}</View>
      {footer ? <View style={styles.centerFooter}>{footer}</View> : null}
      {bottomTab ? (
        <View pointerEvents="box-none" style={styles.tabOverlay}>
          <View pointerEvents="box-none" style={styles.tabPillWrap}>
            <BottomTabBar active={bottomTab} />
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: backgroundColor }]} edges={['top', 'left', 'right', 'bottom']}>
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1, overflow: 'hidden' },
  ambientOne: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    top: -120,
    right: -110,
    backgroundColor: colors.ambientOne,
    opacity: 0.75,
  },
  ambientTwo: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    bottom: -170,
    left: -140,
    backgroundColor: colors.ambientTwo,
    opacity: 0.55,
  },
  centerColumn: { flex: 1, width: '100%', maxWidth: stitchLayout.maxWidth, alignSelf: 'center', zIndex: 1 },
  centerFooter: { width: '100%', maxWidth: stitchLayout.maxWidth, alignSelf: 'center', zIndex: 1 },
  tabOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 14,
    alignItems: 'center',
    zIndex: 20,
    elevation: 12,
  },
  tabPillWrap: {
    width: '100%',
    maxWidth: stitchLayout.maxWidth,
    paddingHorizontal: 16,
  },
  scrollContent: { flexGrow: 1, paddingTop: 6, paddingBottom: 18, gap: 12 },
  scrollContentWithTab: { paddingBottom: stitchLayout.bottomTabHeight + 34 },
  contentWithTab: { paddingBottom: stitchLayout.bottomTabHeight + 20 },
  padded: { paddingHorizontal: stitchLayout.pageMargin },
}));
