import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import qrcode from 'qrcode-generator';
import { createThemedStyles, stitchRadius } from '../../theme/stitch';

/**
 * Renders an otpauth URI as a locally generated QR code using react-native-svg.
 * No remote image or network request is involved.
 */
export function QrCode({
  value,
  size = 208,
  label = 'QR code',
}: {
  value: string;
  size?: number;
  label?: string;
}) {
  const modules = useMemo(() => {
    if (!value) return null;
    try {
      const qr = qrcode(0, 'M');
      qr.addData(value);
      qr.make();
      const count = qr.getModuleCount();
      const cells: Array<{ key: string; x: number; y: number }> = [];
      for (let row = 0; row < count; row += 1) {
        for (let col = 0; col < count; col += 1) {
          if (qr.isDark(row, col)) cells.push({ key: `${row}-${col}`, x: col, y: row });
        }
      }
      return { count, cells };
    } catch {
      return null;
    }
  }, [value]);

  if (!modules) {
    return <View style={[styles.frame, { width: size, height: size }]} accessibilityRole="image" accessibilityLabel={`${label} unavailable`} />;
  }

  // Always render dark modules on a white quiet-zone frame so scanners work in
  // both light and dark themes.
  const padding = 2;
  const total = modules.count + padding * 2;
  const cell = size / total;

  return (
    <View
      style={[styles.frame, { width: size, height: size }]}
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${total} ${total}`}>
        <Rect x={0} y={0} width={total} height={total} fill="#FFFFFF" />
        {modules.cells.map((mod) => (
          <Rect
            key={mod.key}
            x={mod.x + padding}
            y={mod.y + padding}
            width={1}
            height={1}
            fill="#102A43"
          />
        ))}
      </Svg>
    </View>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  frame: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.white,
    overflow: 'hidden',
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
