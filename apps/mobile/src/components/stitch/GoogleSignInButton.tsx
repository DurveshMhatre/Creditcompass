import { Pressable, StyleSheet, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { createThemedStyles, stitchColors, stitchRadius } from '../../theme/stitch';
import { StitchText } from './StitchText';

export function GoogleSignInButton({
  onPress,
  loading = false,
  disabled = false,
  label = 'Continue with Google',
}: {
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  const isDisabled = loading || disabled;
  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [styles.btn, isDisabled && { opacity: 0.55 }, pressed && { opacity: 0.78 }]}
    >
      <View style={styles.content}>
        <MaterialCommunityIcons name="google" size={20} color={stitchColors.lightOnSurface} />
        <StitchText variant="labelMd">{loading ? 'Connecting…' : label}</StitchText>
      </View>
    </Pressable>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  btn: {
    minHeight: 48,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
}));
