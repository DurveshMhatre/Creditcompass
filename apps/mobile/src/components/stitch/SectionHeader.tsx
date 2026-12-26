import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { createThemedStyles, stitchColors } from '../../theme/stitch';
import { StitchText } from './StitchText';

export function SectionHeader({
  title,
  actionLabel,
  onAction,
  style,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.row, style]}>
      <StitchText variant="headlineSm" style={styles.title} accessibilityRole="header">
        {title}
      </StitchText>
      {actionLabel ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={8}
          style={styles.action}
        >
          <StitchText variant="labelMd" color={stitchColors.tealText}>
            {actionLabel}
          </StitchText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1 },
  action: { minHeight: 32, justifyContent: 'center' },
}));
