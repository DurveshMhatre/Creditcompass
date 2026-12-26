import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Icon, Screen, StitchText } from '../src/components/stitch';
import { createThemedStyles, stitchColors, stitchLayout } from '../src/theme/stitch';

const FEATURES = [
  {
    icon: 'insights',
    title: 'See what moves your score',
    body: 'Track utilisation, payment streaks, and account age in plain language.',
  },
  {
    icon: 'fact_check',
    title: 'Personalised action plan',
    body: 'Get step-by-step recommendations and payment reminders tailored to your goals.',
  },
  {
    icon: 'lock',
    title: 'Private & educational',
    body: 'We never ask for sensitive IDs to get started, and checking here never hurts your score.',
  },
];

/** Stitch 06 Onboarding Introduction. */
export default function OnboardingIntroScreen() {
  const router = useRouter();
  return (
    <Screen background={stitchColors.lightSurface} padded={false}>
      <View style={styles.top}>
        <View style={styles.progressRow}>
          <View style={[styles.dot, styles.dotActive]} />
          <View style={styles.dot} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>
        <Button
          label="Skip"
          variant="ghost"
          size="sm"
          fullWidth={false}
          onPress={() => router.push('/onboarding-goals')}
          accessibilityLabel="Skip introduction"
        />
      </View>

      <View style={styles.content}>
        <View style={styles.heading}>
          <StitchText variant="headlineLg" accessibilityRole="header">
            A calmer way to build credit confidence.
          </StitchText>
          <StitchText variant="bodyLg" color={stitchColors.lightOnSurfaceVariant}>
            We turn complex credit reports into clear, everyday habits you can actually follow.
          </StitchText>
        </View>

        <View style={styles.features}>
          {FEATURES.map((feature) => (
            <Card key={feature.title} variant="muted" style={styles.featureCard}>
              <View style={styles.iconBox}>
                <Icon name={feature.icon} size={22} color={stitchColors.tealText} />
              </View>
              <View style={styles.featureText}>
                <StitchText variant="titleMd">{feature.title}</StitchText>
                <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
                  {feature.body}
                </StitchText>
              </View>
            </Card>
          ))}
        </View>
      </View>

      <View style={styles.footer}>
        <Button label="Continue" iconRight="arrow_forward" size="lg" onPress={() => router.push('/onboarding-goals')} />
        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
          CreditCompass is an educational guide, not a credit bureau.
        </StitchText>
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 6, borderRadius: 3, backgroundColor: colors.lightOutlineVariant },
  dotActive: { width: 24, backgroundColor: colors.secondary },
  content: { paddingHorizontal: stitchLayout.pageMargin, gap: 10, paddingVertical: 10 },
  heading: { gap: 8 },
  features: { gap: 12 },
  featureCard: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureText: { flex: 1, gap: 3 },
  footer: { paddingHorizontal: stitchLayout.pageMargin, paddingBottom: 16, gap: 10 },
}));
