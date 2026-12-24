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
import { SafeAreaView } from 'react-native-safe-area-context';
import { stitchColors, stitchLayout } from '../../theme/stitch';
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
  background = stitchColors.lightBackground,
}: ScreenProps) {
  const inner = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.scrollContent,
        padded && styles.padded,
        contentStyle,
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
    <View style={[styles.flex, padded && styles.padded, contentStyle]}>{children}</View>
  );

  const body = (
    <View style={[styles.flex, { backgroundColor: background }]}>
      <View style={styles.centerColumn}>{inner}</View>
      {footer ? <View style={styles.centerFooter}>{footer}</View> : null}
      {bottomTab ? (
        <View style={styles.centerTab}>
          <BottomTabBar active={bottomTab} />
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: background }]} edges={['top', 'left', 'right', 'bottom']}>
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

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  centerColumn: { flex: 1, width: '100%', maxWidth: stitchLayout.maxWidth, alignSelf: 'center' },
  centerFooter: { width: '100%', maxWidth: stitchLayout.maxWidth, alignSelf: 'center' },
  centerTab: { width: '100%', maxWidth: stitchLayout.maxWidth, alignSelf: 'center' },
  scrollContent: { flexGrow: 1, paddingTop: 6, paddingBottom: 16, gap: 12 },
  padded: { paddingHorizontal: stitchLayout.pageMargin },
});
