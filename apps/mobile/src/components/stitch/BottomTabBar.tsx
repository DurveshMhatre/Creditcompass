import { StyleSheet, Pressable, View } from 'react-native';
import { useRouter, useSegments, type Href } from 'expo-router';
import { stitchColors, stitchLayout, stitchRadius } from '../../theme/stitch';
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

export function BottomTabBar({ active }: { active: TabKey }) {
  const router = useRouter();
  const segments = useSegments();
  void segments;
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {TABS.map((tab) => {
        const selected = active === tab.key;
        return (
          <Pressable
            key={tab.key}
            onPress={() => {
              if (!selected) router.navigate(tab.href);
            }}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            hitSlop={4}
          >
            <View style={[styles.iconPill, selected && styles.activePill]}>
              <Icon
                name={tab.icon}
                size={20}
                color={selected ? stitchColors.onAccent : stitchColors.lightOnSurfaceVariant}
              />
            </View>
            <StitchText
              variant="labelSm"
              color={selected ? stitchColors.lightPrimary : stitchColors.lightOnSurfaceVariant}
              numberOfLines={1}
            >
              {tab.label}
            </StitchText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: stitchColors.lightOutlineVariant,
    backgroundColor: stitchColors.lightSurface,
    paddingHorizontal: 6,
    paddingTop: 3,
    paddingBottom: 4,
    minHeight: stitchLayout.bottomTabHeight,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 46,
  },
  iconPill: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: stitchRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activePill: { backgroundColor: stitchColors.accent },
});
