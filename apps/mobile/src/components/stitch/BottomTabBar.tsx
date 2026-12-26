import { StyleSheet, Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { createThemedStyles, stitchRadius, stitchShadows } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
import { GlassSurface } from './GlassSurface';
import { Icon } from './Icon';
import { StitchText } from './StitchText';

export type TabKey = 'home' | 'health' | 'actions' | 'coach' | 'profile';

const TABS: Array<{ key: TabKey; label: string; icon: string; href: Href }> = [
  { key: 'home', label: 'Home', icon: 'home', href: '/dashboard' },
  { key: 'health', label: 'Health', icon: 'monitoring', href: '/health' },
  { key: 'actions', label: 'Actions', icon: 'check_circle', href: '/actions' },
  { key: 'coach', label: 'Coach', icon: 'forum', href: '/coach' },
  { key: 'profile', label: 'Profile', icon: 'person', href: '/profile' },
];

/** Floating frosted bottom navigation pill (backdrop blur, 5 tabs, #E7F1F8/#164E72 active pill). */
export function BottomTabBar({ active }: { active: TabKey }) {
  const router = useRouter();
  const { resolved, colors } = useStitchTheme();
  const pillFill = resolved === 'dark' ? 'rgba(16, 42, 67, 0.80)' : 'rgba(255, 255, 255, 0.82)';
  return (
    <GlassSurface
      intensity={56}
      borderRadius={stitchRadius.full}
      backgroundColor={pillFill}
      borderColor={resolved === 'dark' ? 'rgba(76, 145, 200, 0.30)' : 'rgba(255, 255, 255, 0.85)'}
      style={[styles.barWrap, stitchShadows.floating]}
    >
      <View style={styles.bar} accessibilityRole="tablist">
        {TABS.map((tab) => {
          const selected = active === tab.key;
          const tint = selected ? colors.lightPrimaryDeep : colors.lightOnSurface;
          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                if (!selected) router.navigate(tab.href);
              }}
              style={({ pressed }) => [styles.tab, selected && styles.activeTab, pressed && styles.pressedTab]}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected }}
              hitSlop={4}
            >
              <Icon name={tab.icon} size={21} color={tint} />
              <StitchText variant="labelSm" color={tint} numberOfLines={1}>
                {tab.label}
              </StitchText>
            </Pressable>
          );
        })}
      </View>
    </GlassSurface>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  barWrap: {
    paddingHorizontal: 6,
    paddingVertical: 6,
    minHeight: 64,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 2,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    minHeight: 50,
    paddingVertical: 5,
    paddingHorizontal: 2,
    borderRadius: stitchRadius.full,
  },
  activeTab: { backgroundColor: colors.lightPrimaryContainer },
  pressedTab: { opacity: 0.78 },
}));
