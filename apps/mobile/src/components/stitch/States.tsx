import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, View } from 'react-native';
import { createThemedStyles, stitchColors, stitchRadius } from '../../theme/stitch';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { StitchText } from './StitchText';

export function LoadingState({
  label = 'Loading…',
  skeleton = true,
  rows = 3,
}: {
  label?: string;
  skeleton?: boolean;
  rows?: number;
}) {
  const opacity = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <View style={styles.loadingWrap} accessibilityRole="progressbar" accessibilityLabel={label}>
      {skeleton ? (
        <View style={styles.skeletonWrap}>
          {Array.from({ length: rows }).map((_, i) => (
            <Animated.View key={i} style={[styles.skeletonCard, { opacity }]}>
              <View style={styles.skeletonIcon} />
              <View style={styles.skeletonLines}>
                <View style={[styles.skeletonLine, { width: i % 2 === 0 ? '72%' : '54%' }]} />
                <View style={[styles.skeletonLine, styles.skeletonLineShort]} />
              </View>
            </Animated.View>
          ))}
        </View>
      ) : null}
      <View style={styles.spinnerRow}>
        <ActivityIndicator color={stitchColors.secondary} size="small" />
        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
          {label}
        </StitchText>
      </View>
    </View>
  );
}

export interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon = 'inbox', title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <Card style={styles.stateCard}>
      <View style={styles.iconCircleLarge}>
        <Icon name={icon} size={30} color={stitchColors.tealText} />
      </View>
      <View style={styles.stateText}>
        <StitchText variant="headlineSm" align="center">
          {title}
        </StitchText>
        {description ? (
          <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant} align="center">
            {description}
          </StitchText>
        ) : null}
      </View>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} size="md" fullWidth={false} /> : null}
    </Card>
  );
}

export type ErrorStateKind = 'offline' | 'session' | 'validation' | 'notification_permission' | 'generic';

const errorDefaults: Record<
  ErrorStateKind,
  { icon: string; title: string; description: string; actionLabel?: string; tone: 'danger' | 'warning' | 'neutral' }
> = {
  offline: {
    icon: 'wifi_off',
    title: 'No internet connection',
    description: 'Check your connection and try again. Your saved data stays safe on this device.',
    actionLabel: 'Try again',
    tone: 'danger',
  },
  session: {
    icon: 'lock_clock',
    title: 'Session expired',
    description: 'Sign in again to continue where you left off.',
    actionLabel: 'Sign in again',
    tone: 'warning',
  },
  validation: {
    icon: 'priority_high',
    title: 'Check highlighted fields',
    description: 'Some details need attention before you continue.',
    tone: 'danger',
  },
  notification_permission: {
    icon: 'notifications_off',
    title: 'Notification permission off',
    description: 'Enable notifications in Android settings to receive payment and reminder alerts.',
    actionLabel: 'Open settings',
    tone: 'warning',
  },
  generic: {
    icon: 'error',
    title: 'Something went wrong',
    description: 'Please try again in a moment.',
    actionLabel: 'Try again',
    tone: 'danger',
  },
};

export function ErrorState({
  kind = 'generic',
  title,
  message,
  actionLabel,
  onAction,
  inline = false,
}: {
  kind?: ErrorStateKind;
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  inline?: boolean;
}) {
  const d = errorDefaults[kind];
  const iconColor = d.tone === 'warning' ? stitchColors.onWarningContainer : stitchColors.dangerText;
  const iconBg = d.tone === 'warning' ? stitchColors.warningContainer : stitchColors.dangerContainer;
  const content = (
    <View style={[styles.errorContent, inline && styles.inlineContent]}>
      <View style={[styles.iconCircle, { backgroundColor: iconBg }, inline && styles.iconCircleSmall]}>
        <Icon name={d.icon} size={inline ? 18 : 26} color={iconColor} />
      </View>
      <View style={[styles.stateText, inline && { flex: 1, alignItems: 'flex-start' }]}>
        <StitchText variant={inline ? 'titleMd' : 'headlineSm'} align={inline ? 'left' : 'center'} accessibilityRole="alert">
          {title ?? d.title}
        </StitchText>
        {message || d.description ? (
          <StitchText
            variant={inline ? 'bodySm' : 'bodyMd'}
            color={stitchColors.lightOnSurfaceVariant}
            align={inline ? 'left' : 'center'}
          >
            {message ?? d.description}
          </StitchText>
        ) : null}
      </View>
      {(actionLabel ?? d.actionLabel) && onAction ? (
        <Button
          label={actionLabel ?? d.actionLabel ?? 'Try again'}
          onPress={onAction}
          variant="secondary"
          size={inline ? 'sm' : 'md'}
          fullWidth={!inline}
        />
      ) : null}
    </View>
  );
  if (inline) {
    return <View style={[styles.inlineError, { backgroundColor: iconBg }]}>{content}</View>;
  }
  return <Card style={styles.stateCard}>{content}</Card>;
}

export function SuccessState({
  title = 'Saved successfully',
  message,
  actionLabel,
  onAction,
  inline = false,
}: {
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  inline?: boolean;
}) {
  const content = (
    <View style={[styles.errorContent, inline && styles.inlineContent]}>
      <View style={[styles.iconCircle, { backgroundColor: stitchColors.successContainer }, inline && styles.iconCircleSmall]}>
        <Icon name="check_circle" size={inline ? 18 : 28} color={stitchColors.success} />
      </View>
      <View style={[styles.stateText, inline && { flex: 1, alignItems: 'flex-start' }]}>
        <StitchText variant={inline ? 'titleMd' : 'headlineSm'} align={inline ? 'left' : 'center'} color={stitchColors.onSuccessContainer}>
          {title}
        </StitchText>
        {message ? (
          <StitchText variant={inline ? 'bodySm' : 'bodyMd'} color={stitchColors.onSuccessContainer} align={inline ? 'left' : 'center'}>
            {message}
          </StitchText>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" size={inline ? 'sm' : 'md'} fullWidth={false} />
      ) : null}
    </View>
  );
  if (inline) return <View style={styles.inlineSuccess}>{content}</View>;
  return <Card style={[styles.stateCard, { borderColor: stitchColors.successContainer }]}>{content}</Card>;
}

export function InlineAlert({
  message,
  tone = 'danger',
  actionLabel,
  onAction,
}: {
  message: string;
  tone?: 'danger' | 'warning' | 'success' | 'info';
  actionLabel?: string;
  onAction?: () => void;
}) {
  const palette =
    tone === 'success'
      ? { bg: stitchColors.successContainer, fg: stitchColors.onSuccessContainer, icon: 'check_circle' }
      : tone === 'warning'
        ? { bg: stitchColors.warningContainer, fg: stitchColors.onWarningContainer, icon: 'priority_high' }
        : tone === 'info'
          ? { bg: stitchColors.primary95, fg: stitchColors.lightPrimary, icon: 'info' }
          : { bg: stitchColors.dangerContainer, fg: stitchColors.onDangerContainer, icon: 'error' };
  return (
    <View style={[styles.alert, { backgroundColor: palette.bg }]}>
      <Icon name={palette.icon} size={18} color={palette.fg} />
      <StitchText variant="bodySm" color={palette.fg} style={{ flex: 1 }} accessibilityRole="alert">
        {message}
      </StitchText>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" accessibilityLabel={actionLabel} hitSlop={8}>
          <StitchText variant="labelSm" color={palette.fg}>
            {actionLabel}
          </StitchText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  loadingWrap: { gap: 12, paddingVertical: 8 },
  skeletonWrap: { gap: 10 },
  skeletonCard: {
    minHeight: 76,
    borderRadius: stitchRadius.lg,
    borderWidth: 1,
    borderColor: colors.lightOutlineVariant,
    backgroundColor: colors.lightSurface,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  skeletonIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.border },
  skeletonLines: { flex: 1, gap: 8 },
  skeletonLine: { height: 12, borderRadius: 6, backgroundColor: colors.border },
  skeletonLineShort: { width: '45%' },
  spinnerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 4 },
  stateCard: { alignItems: 'center', gap: 14, paddingVertical: 24, paddingHorizontal: 18 },
  iconCircleLarge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleSmall: { width: 36, height: 36, borderRadius: 18 },
  stateText: { gap: 4, alignItems: 'center' },
  errorContent: { alignItems: 'center', gap: 12, width: '100%' },
  inlineContent: { flexDirection: 'row', alignItems: 'center' },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: stitchRadius.md,
    padding: 10,
    gap: 8,
  },
  inlineSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: stitchRadius.md,
    backgroundColor: colors.successContainer,
    padding: 10,
    gap: 8,
  },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: stitchRadius.md,
  },
}));
