import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { createThemedStyles, stitchColors } from '../../theme/stitch';
import { StitchText } from './StitchText';
import { TextField, type TextFieldProps } from './TextField';

export type PasswordFieldProps = Omit<TextFieldProps, 'secureTextEntry' | 'right'>;

/** Password input preserving secure entry with an accessible show/hide toggle. */
export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      secureTextEntry={!visible}
      autoCapitalize={props.autoCapitalize ?? 'none'}
      autoCorrect={props.autoCorrect ?? false}
      right={
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          hitSlop={8}
          style={styles.toggle}
        >
          <StitchText variant="labelMd" color={stitchColors.tealText}>
            {visible ? 'Hide' : 'Show'}
          </StitchText>
        </Pressable>
      }
    />
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  toggle: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 4 },
}));
