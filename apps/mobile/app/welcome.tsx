import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SCORE_RANGE } from '@creditcompass/domain';
import { BrandMark, Button, Card, Pill, StitchText, Screen } from '../src/components/stitch';
import { createThemedStyles, stitchColors, stitchLayout } from '../src/theme/stitch';

/**
 * Stitch 02 Welcome. Signed-out entry screen after Splash; authenticated users
 * are gated at Splash and never need to pass through here.
 */
export default function WelcomeScreen() {
  const router = useRouter();
  return (
    <Screen scroll={false} padded={false} background={stitchColors.lightSurface}>
      <View style={styles.container}>
        <View style={styles.brandRow}>
          <BrandMark size={36} />
          <StitchText variant="titleMd" color={stitchColors.lightPrimary}>
            CreditCompass
          </StitchText>
        </View>

        <View style={styles.hero}>
          <Pill label={`India · INR · ${SCORE_RANGE.min}–${SCORE_RANGE.max}`} tone="accent" />
          <StitchText variant="displayLgMobile" color={stitchColors.lightPrimary}>
            Take control of your credit health.
          </StitchText>
          <StitchText variant="bodyLg" color={stitchColors.lightOnSurfaceVariant}>
            Understand your credit profile, track self-reported scores, and learn practical habits — with zero hard credit pulls.
          </StitchText>

          <Card variant="muted" style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <StitchText variant="labelMd" color={stitchColors.lightPrimary}>
                Illustrative preview
              </StitchText>
              <Pill label="Sample only" tone="accent" />
            </View>
            <View style={styles.scoreRow}>
              <StitchText variant="displayLgMobile" color={stitchColors.lightPrimary} tabular>
                742
              </StitchText>
              <StitchText variant="labelMd" color={stitchColors.tealText} tabular>
                +14 pts*
              </StitchText>
            </View>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: '74%' }]} />
            </View>
            <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
              *Illustrative example, not a guaranteed score change.
            </StitchText>
          </Card>
        </View>

        <View style={styles.actions}>
          <Button
            label="Get Started"
            size="lg"
            onPress={() => router.push('/sign-up')}
            accessibilityLabel="Get started with a new account"
          />
          <Button
            label="Sign In"
            variant="secondary"
            size="lg"
            onPress={() => router.push('/sign-in')}
            accessibilityLabel="Sign in to your account"
          />
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
            Educational platform · Not a credit bureau
          </StitchText>
        </View>
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: stitchLayout.pageMargin,
    paddingVertical: 12,
    gap: 12,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hero: { flex: 1, justifyContent: 'center', gap: 10 },
  previewCard: { gap: 7, marginTop: 4 },
  previewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  barTrack: { height: 8, borderRadius: 999, backgroundColor: colors.border, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.secondary, borderRadius: 999 },
  actions: { gap: 10 },
}));
