import { StyleSheet, View } from 'react-native';
import {
  EmptyState,
  ErrorState,
  Header,
  LoadingState,
  Screen,
  SectionHeader,
  StitchText,
  SuccessState,
} from '../src/components/stitch';
import { createThemedStyles, stitchColors, stitchLayout } from '../src/theme/stitch';

/** Stitch 32–35 QA-only catalog. */
export default function UiStatesScreen() {
  return (
    <Screen padded={false}>
      <Header title="UI States" subtitle="Phase 6 visual QA" />
      <View style={styles.body}>
        <SectionHeader title="32 · Empty states" />
        <EmptyState icon="credit_card_off" title="No credit accounts yet" description="Add your first card or loan to track utilisation and payment reminders." actionLabel="Add account" />
        <EmptyState icon="verified" title="No new recommendations" description="You're all caught up on your current credit action plan." />
        <EmptyState icon="notifications_off" title="No upcoming reminders" description="Schedule alerts so you never miss a due date." actionLabel="Add reminder" />
        <EmptyState icon="inbox" title="No notifications" description="Score updates and payment reminders will appear here." />

        <SectionHeader title="33 · Loading states" />
        <LoadingState label="Loading credit health…" rows={3} />
        <LoadingState label="Checking profile…" skeleton={false} />

        <SectionHeader title="34 · Error states" />
        <ErrorState kind="offline" />
        <ErrorState kind="session" />
        <ErrorState kind="validation" />
        <ErrorState kind="notification_permission" />

        <SectionHeader title="35 · Success states" />
        <SuccessState title="Saved successfully" message="Your CreditCompass profile has been updated and your progress tracker is up to date." />
        <SuccessState title="Account added" message="The account was added to your educational credit tracker." />
        <SuccessState title="Payment reminder scheduled" message="The reminder is stored for the next due date." />
        <SuccessState title="Recommendation marked as completed" message="Your action tracker is up to date." />

        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center" style={styles.disclaimer}>
          QA catalog only · Self-reported and illustrative values are never presented as official bureau data.
        </StitchText>
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingBottom: 12, paddingHorizontal: stitchLayout.pageMargin, gap: 10 },
  disclaimer: { paddingHorizontal: 12, paddingTop: 8 },
}));
