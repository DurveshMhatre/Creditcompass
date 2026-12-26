import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { createThemedStyles, stitchColors, stitchRadius } from '../../theme/stitch';
import { StitchText } from './StitchText';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  scrollable = false,
  accessibilityLabel,
  style,
}: {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
  accessibilityLabel?: string;
  style?: object;
}) {
  const content = (
    <View style={[styles.row, style]} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.item, selected && styles.itemSelected]}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
          >
            <StitchText
              variant="labelMd"
              color={selected ? stitchColors.lightOnPrimary : stitchColors.lightOnSurface}
              numberOfLines={1}
            >
              {option.label}
            </StitchText>
          </Pressable>
        );
      })}
    </View>
  );
  if (!scrollable) return content;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      {content}
    </ScrollView>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  scrollContent: { paddingRight: 8 },
  item: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: colors.lightOutlineVariant,
    backgroundColor: colors.lightSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemSelected: { backgroundColor: colors.lightPrimary, borderColor: colors.lightPrimary },
}));
