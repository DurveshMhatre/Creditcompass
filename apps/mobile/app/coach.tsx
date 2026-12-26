import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { AiAvailabilityDto, AiConversationDto, AiPlanDto } from '@creditcompass/contracts';
import {
  Button,
  Card,
  InlineAlert,
  LoadingState,
  Pill,
  Screen,
  StitchText,
  Header,
  IconButton,
} from '../src/components/stitch';
import { CoachHistoryDrawer } from '../src/features/coach/CoachChat';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchColors, stitchLayout } from '../src/theme/stitch';

const SUGGESTED = [
  'What is credit utilisation and why does 30% matter in India?',
  'Explain statement closing date vs payment due date.',
  'Should I close an older unused credit card?',
  'What is the difference between an official credit score and Credit Health?',
];

/** Stitch 24 AI Coach home. Full chat logic lives in /coach-chat and CoachChat. */
export default function AiCoachScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [availability, setAvailability] = useState<AiAvailabilityDto | null>(null);
  const [conversations, setConversations] = useState<AiConversationDto[]>([]);
  const [plans, setPlans] = useState<AiPlanDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingConsent, setUpdatingConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const [status, convs, aiPlans] = await Promise.all([
        client.getAiAvailability(),
        client.listAiConversations(),
        client.listAiPlans(),
      ]);
      if (seq !== loadSeq.current) return;
      setAvailability(status);
      setConversations(convs);
      setPlans(aiPlans);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load AI Credit Coach.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => { void load(); }, [load]);

  async function handleConsentChange(next: boolean) {
    if (!availability || updatingConsent) return;
    setUpdatingConsent(true);
    setError(null);
    try {
      const updated = await client.updateAiConsent({ personalizedContextEnabled: next });
      setAvailability((prev) => prev ? {
        ...prev,
        consentEnabled: updated.personalizedContextEnabled,
        consentUpdatedAt: updated.updatedAt,
      } : prev);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update consent.'));
    } finally {
      setUpdatingConsent(false);
    }
  }

  function openChat(prompt?: string, conversationId?: string) {
    router.push({
      pathname: '/coach-chat',
      params: {
        ...(prompt ? { prompt } : {}),
        ...(conversationId ? { conversationId } : {}),
      },
    });
  }

  async function openHistory() {
    setHistoryOpen(true);
    if (!session) return;
    setHistoryLoading(true);
    try {
      setConversations(await client.listAiConversations());
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to refresh chat history.'));
    } finally {
      setHistoryLoading(false);
    }
  }

  function startNewChat() {
    setHistoryOpen(false);
    router.push({ pathname: '/coach-chat', params: { newChat: '1' } });
  }

  return (
    <Screen bottomTab="coach" padded={false} refreshing={loading} onRefresh={() => void load()}>
      <Header
        title="AI Credit Coach"
        showBack={false}
        right={
          <IconButton
            icon="menu"
            variant="outline"
            accessibilityLabel="Open chat history"
            onPress={() => void openHistory()}
          />
        }
      />
      <View style={styles.body}>
        {error ? <InlineAlert message={error} tone="danger" /> : null}
        {loading && !availability ? (
          <LoadingState label="Loading coach availability…" />
        ) : (
          <>
            <Card variant="primary">
              <View style={styles.hero}>
                <Pill label="Educational guidance" tone="accent" />
                <StitchText variant="headlineSm" color={stitchColors.lightOnPrimary}>A clearer next step for your credit habits.</StitchText>
                <StitchText variant="bodyMd" color={stitchColors.primary90}>
                  Ask general questions or, with consent, personalised questions based on your tracked context. CreditCompass does not access credit reports or provide guaranteed financial advice.
                </StitchText>
              </View>
              <Button
                label="Start a conversation"
                variant="accent"
                iconRight="arrow_forward"
                onPress={() => openChat()}
              />
            </Card>

            {availability ? (
              <Card>
                <View style={styles.consentRow}>
                  <View style={styles.consentText}>
                    <StitchText variant="titleMd">Personalised context</StitchText>
                    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                      {availability.personalizedAvailable
                        ? 'Allow the Coach to use your existing profile/account context for responses.'
                        : 'Personalised context is unavailable for this provider or account.'}
                    </StitchText>
                  </View>
                  <Switch
                    value={availability.consentEnabled}
                    disabled={updatingConsent || !availability.personalizedAvailable}
                    onValueChange={handleConsentChange}
                    accessibilityRole="switch"
                    accessibilityLabel="Personalised coach context consent"
                    accessibilityState={{ checked: availability.consentEnabled, disabled: updatingConsent || !availability.personalizedAvailable }}
                    trackColor={{ false: stitchColors.border, true: stitchColors.secondary }}
                    thumbColor={stitchColors.lightSurface}
                  />
                </View>
                <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                  {availability.available
                    ? `${availability.dailyUsed}/${availability.dailyLimit} messages used today`
                    : 'AI provider is not configured yet. Educational tools remain available.'}
                </StitchText>
              </Card>
            ) : null}

            <View style={styles.section}>
              <StitchText variant="headlineSm" accessibilityRole="header">Suggested questions</StitchText>
              <View style={styles.suggestions}>
                {SUGGESTED.map((prompt, index) => (
                  <Pressable
                    key={prompt}
                    onPress={() => openChat(prompt)}
                    accessibilityRole="button"
                    accessibilityLabel={prompt}
                    style={({ pressed }) => [styles.suggestion, pressed && { opacity: 0.72 }]}
                  >
                    <View style={styles.suggestionIndex}><StitchText variant="labelSm" color={stitchColors.tealText}>{index + 1}</StitchText></View>
                    <StitchText variant="bodyMd" style={styles.suggestionText}>{prompt}</StitchText>
                  </Pressable>
                ))}
              </View>
            </View>

            {conversations.length > 0 ? (
              <View style={styles.section}>
                <StitchText variant="headlineSm" accessibilityRole="header">Recent conversations</StitchText>
                <View style={styles.stack}>
                  {conversations.slice(0, 5).map((conversation) => (
                    <Card key={conversation.id} onPress={() => openChat(undefined, conversation.id)} accessibilityLabel={`Open conversation ${conversation.title}`}>
                      <StitchText variant="titleMd">{conversation.title}</StitchText>
                      <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>Continue this conversation</StitchText>
                    </Card>
                  ))}
                </View>
              </View>
            ) : null}

            {plans.length > 0 ? (
              <Card>
                <StitchText variant="headlineSm">Saved action plans</StitchText>
                <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>{plans.length} plan{plans.length === 1 ? '' : 's'} available in Coach chat.</StitchText>
                <Button label="View in chat" variant="secondary" onPress={() => openChat()} />
              </Card>
            ) : null}
          </>
        )}
      </View>
      <CoachHistoryDrawer
        visible={historyOpen}
        conversations={conversations}
        activeConversationId={null}
        loading={historyLoading}
        onClose={() => setHistoryOpen(false)}
        onSelect={(conversation) => {
          setHistoryOpen(false);
          openChat(undefined, conversation.id);
        }}
        onNewChat={startNewChat}
      />
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingBottom: 16, paddingHorizontal: stitchLayout.pageMargin, gap: 16 },
  hero: { gap: 8, marginBottom: 14 },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  consentText: { flex: 1, gap: 3 },
  section: { gap: 10 },
  suggestions: { gap: 8 },
  suggestion: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.lightOutlineVariant, borderRadius: 12, backgroundColor: colors.lightSurface, paddingHorizontal: 12, paddingVertical: 8 },
  suggestionIndex: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  suggestionText: { flex: 1 },
  stack: { gap: 8 },
}));
