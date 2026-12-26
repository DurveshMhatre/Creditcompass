import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Card,
  Header,
  Icon,
  Screen,
  StitchText,
  TextField,
} from '../src/components/stitch';
import { createThemedStyles, stitchColors, stitchLayout, stitchRadius } from '../src/theme/stitch';

const FAQS = [
  {
    question: 'Does checking CreditCompass hurt my credit score?',
    answer: 'No. CreditCompass is educational. Tracking self-reported accounts and viewing illustrative insights here does not trigger a hard credit enquiry.',
  },
  {
    question: 'How is my privacy protected?',
    answer: 'Account data is scoped to the authenticated user. Session verification uses secure device storage, and passwords are managed by Supabase Auth.',
  },
  {
    question: 'Are all score values official?',
    answer: 'No. CreditCompass scores must be within 300–900 and every value is labelled self-reported or illustrative. No official score is fabricated.',
  },
  {
    question: 'How do reminders work?',
    answer: 'Reminders are stored in your account. Dates and amounts are shown in Indian format/INR. Device push is optional and generic alerts require Android permission and registration.',
  },
  {
    question: 'How can I delete or export my data?',
    answer: 'An account-deletion API exists, but the required identity-removal and founder-approved production procedure is not enabled in this build. No deletion/export action is presented as completed unless the backend process confirms it.',
  },
  {
    question: 'Where do credit-report discrepancies go?',
    answer: 'CreditCompass does not fetch credit reports. Use the Report Issue Tracker to record a discrepancy and follow up with the relevant lender or credit reporting agency directly.',
  },
];

/** Stitch 31 Help & Support. Uses only in-app, documented guidance; no fabricated support vendor. */
export default function HelpScreen() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<number | null>(0);
  const normalized = query.trim().toLowerCase();
  const visible = FAQS.filter((faq) =>
    !normalized || `${faq.question} ${faq.answer}`.toLowerCase().includes(normalized),
  );

  return (
    <Screen padded={false}>
      <Header title="Help & Support" />
      <View style={styles.body}>
        <TextField
          label="Search help"
          placeholder="Search frequently asked questions"
          leftIcon="search"
          value={query}
          onChangeText={setQuery}
        />

        <StitchText variant="labelMd" color={stitchColors.lightOnSurfaceVariant}>
          FREQUENTLY ASKED QUESTIONS
        </StitchText>

        <View style={styles.faqList}>
          {visible.map((faq) => {
            const originalIndex = FAQS.indexOf(faq);
            const expanded = open === originalIndex;
            return (
              <Card key={faq.question} padded={false}>
                <Pressable
                  onPress={() => setOpen(expanded ? null : originalIndex)}
                  accessibilityRole="button"
                  accessibilityLabel={faq.question}
                  accessibilityState={{ expanded }}
                  style={styles.faqHeader}
                >
                  <StitchText variant="titleMd" style={styles.faqTitle}>{faq.question}</StitchText>
                  <Icon name={expanded ? 'expand_more' : 'chevron_right'} size={20} color={stitchColors.lightOnSurfaceVariant} />
                </Pressable>
                {expanded ? (
                  <View style={styles.answer}>
                    <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>{faq.answer}</StitchText>
                  </View>
                ) : null}
              </Card>
            );
          })}
        </View>

        {visible.length === 0 ? (
          <Card>
            <StitchText variant="titleMd" align="center">No matching help topics</StitchText>
            <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
              Try another term or review the questions above.
            </StitchText>
          </Card>
        ) : null}

        <Card variant="primary">
          <View style={styles.supportRow}>
            <Icon name="support_agent" size={24} color={stitchColors.lightOnPrimary} />
            <View style={styles.supportText}>
              <StitchText variant="titleMd" color={stitchColors.lightOnPrimary}>Next steps for a disputed item</StitchText>
              <StitchText variant="bodySm" color={stitchColors.primary90}>
                For an official report or dispute, contact the relevant lender or credit reporting agency directly. CreditCompass does not access credit reports or submit disputes on your behalf.
              </StitchText>
            </View>
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingBottom: 12, paddingHorizontal: stitchLayout.pageMargin, gap: 10 },
  faqList: { gap: 8 },
  faqHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  faqTitle: { flex: 1 },
  answer: {
    borderTopWidth: 1,
    borderTopColor: colors.lightOutlineVariant,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  supportRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  supportText: { flex: 1, gap: 4 },
}));
