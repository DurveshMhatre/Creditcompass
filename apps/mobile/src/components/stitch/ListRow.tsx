import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { createThemedStyles, stitchColors } from '../../theme/stitch';
import { Icon } from './Icon';
import { StitchText } from './StitchText';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: string;
  iconColor?: string;
  iconBackground?: string;
  left?: ReactNode;
  right?: ReactNode;
  showChevron?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  titleColor?: string;
}

/** Stitch list/detail row used for notifications, activity, profile links and settings. */
export function ListRow({
  title,
  subtitle,
  icon,
  iconColor = stitchColors.lightOnSurface,
  iconBackground = stitchColors.lightSurfaceVariant,
  left,
  right,
  showChevron = false,
  onPress,
  accessibilityLabel,
  style,
  titleColor,
}: ListRowProps) {
  const inner = (
    <View style={[styles.row, style]}>
      {left ??
        (icon ? (
          <View style={[styles.iconBox, { backgroundColor: iconBackground }]}>
            <Icon name={icon} size={20} color={iconColor} />
          </View>
        ) : null)}
      <View style={styles.textWrap}>
        <StitchText variant="titleMd" color={titleColor} numberOfLines={2}>
          {title}
        </StitchText>
        {subtitle ? (
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} numberOfLines={2}>
            {subtitle}
          </StitchText>
        ) : null}
      </View>
      {right}
      {showChevron ? <Icon name="chevron_right" size={20} color={stitchColors.lightOnSurfaceVariant} /> : null}
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [pressed && { opacity: 0.72, backgroundColor: stitchColors.lightSurfaceVariant }]}
    >
      {inner}
    </Pressable>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textWrap: { flex: 1, gap: 2, minWidth: 0 },
}));
