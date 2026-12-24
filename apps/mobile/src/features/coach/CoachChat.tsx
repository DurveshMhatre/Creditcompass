import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { AiConversationDto, AiMessageDto, AiPlanDto } from '@creditcompass/contracts';
import {
  Button,
  Card,
  Header,
  Icon,
  InlineAlert,
  LoadingState,
  Pill,
  SegmentedControl,
  StitchText,
} from '../../components/stitch';
import { MarkdownText } from '../../components/MarkdownText';
import { getApiErrorMessage, useMobileApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { stitchColors, stitchLayout, stitchRadius } from '../../theme/stitch';

type CoachMode = 'educational' | 'personalized';
type FeedbackRating = 'helpful' | 'not_helpful';
const MAX_MESSAGE_LENGTH = 4000;

export function CoachChat() {
  const router = useRouter();
  const params = useLocalSearchParams<{ conversationId?: string; prompt?: string }>();
  const { session, user, loading: authLoading } = useAuth();
  const client = useMobileApiClient();
  const [messages, setMessages] = useState<AiMessageDto[]>([]);
  const [conversations, setConversations] = useState<AiConversationDto[]>([]);
  const [plans, setPlans] = useState<AiPlanDto[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [mode, setMode] = useState<CoachMode>('educational');
  const [availability, setAvailability] = useState<{
    available: boolean;
    consentEnabled: boolean;
    personalizedAvailable: boolean;
    dailyUsed: number;
    dailyLimit: number;
  } | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seqRef = useRef(0);
  const sendingRef = useRef(false);

  const loadAll = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);
    try {
      const [status, convs, aiPlans] = await Promise.all([
        client.getAiAvailability(),
        client.listAiConversations(),
        client.listAiPlans(),
      ]);
      if (seq !== seqRef.current) return;
      setAvailability(status);
      setConversations(convs);
      setPlans(aiPlans);
      const target = convs.find((item) => item.id === params.conversationId) ?? convs[0] ?? null;
      setActiveConvId(target?.id ?? null);
      setMode(target?.mode === 'personalized' && status.consentEnabled && status.personalizedAvailable ? 'personalized' : 'educational');
      if (target) {
        setLoadingMessages(true);
        try {
          const history = await client.getAiMessages(target.id);
          if (seq === seqRef.current) setMessages(history);
        } catch (err) {
          if (seq === seqRef.current) setError(getApiErrorMessage(err, 'Unable to load messages.'));
        } finally {
          if (seq === seqRef.current) setLoadingMessages(false);
        }
      } else {
        setMessages([]);
      }
      if (typeof params.prompt === 'string' && params.prompt.trim()) setInput(params.prompt.slice(0, MAX_MESSAGE_LENGTH));
    } catch (err) {
      if (seq === seqRef.current) setError(getApiErrorMessage(err, 'Unable to load AI Credit Coach.'));
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, [client, params.conversationId, params.prompt, session]);

  useEffect(() => {
    if (!authLoading) void loadAll();
  }, [authLoading, loadAll]);

  async function sendText(rawText: string) {
    const clean = rawText.trim();
    if (!session || !clean || sendingRef.current) return;
    if (clean.length > MAX_MESSAGE_LENGTH) {
      setError(`Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.`);
      return;
    }
    if (!availability?.available) {
      setError('AI provider is not configured yet. You can still use Recommendations and Action Tracker.');
      return;
    }
    if (availability.dailyUsed >= availability.dailyLimit) {
      setError('Daily AI Coach message limit reached. Please try again tomorrow.');
      return;
    }
    sendingRef.current = true;
    setSending(true);
    setError(null);
    const requestMode: CoachMode =
      mode === 'personalized' && availability.consentEnabled && availability.personalizedAvailable ? 'personalized' : 'educational';
    try {
      let targetId = activeConvId;
      if (!targetId) {
        const created = await client.createAiConversation({ mode: requestMode });
        targetId = created.id;
        setConversations((prev) => [created, ...prev]);
        setActiveConvId(created.id);
      }
      const response = await client.sendAiMessage(targetId, { content: clean, mode: requestMode });
      setMessages((prev) => {
        const byId = new Map(prev.map((item) => [item.id, item]));
        byId.set(response.userMessage.id, response.userMessage);
        byId.set(response.assistantMessage.id, response.assistantMessage);
        return Array.from(byId.values());
      });
      setInput((current) => (current.trim() === clean ? '' : current));
      try {
        setAvailability(await client.getAiAvailability());
      } catch {
        // Message was sent; stale quota/status UI is non-fatal.
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to send message.'));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  async function submitFeedback(messageId: string, rating: FeedbackRating) {
    try {
      await client.submitAiFeedback(messageId, { rating });
      setMessages((prev) => prev.map((message) => message.id === messageId ? { ...message, feedbackRating: rating } : message));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save feedback.'));
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Header title="AI Credit Coach" subtitle={mode === 'personalized' ? 'Personalized · consent enabled' : 'Educational · no account data'} />
      <View style={styles.modeBar}>
        <SegmentedControl
          options={[{ value: 'educational', label: 'Educational' }, { value: 'personalized', label: 'Personalized' }]}
          value={mode}
          onChange={setMode}
          scrollable
          accessibilityLabel="Coach response mode"
        />
      </View>
      {error ? <View style={styles.alertWrap}><InlineAlert message={error} tone="danger" /></View> : null}
      <ScrollView style={styles.flex} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled">
        {loading || loadingMessages ? <LoadingState label="Loading conversation…" rows={3} /> : null}
        {!loading && messages.length === 0 ? (
          <Card style={styles.welcomeCard}>
            <StitchText variant="headlineSm" align="center">How can I help?</StitchText>
            <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant} align="center">
              Ask for general credit education or, with consent, a personalised explanation based on your tracked context.
            </StitchText>
          </Card>
        ) : null}
        {messages.map((message) => {
          const assistant = message.role === 'assistant';
          return (
            <View key={message.id} style={[styles.bubbleRow, assistant ? styles.assistantRow : styles.userRow]}>
              <View style={[styles.bubble, assistant ? styles.assistantBubble : styles.userBubble]}>
                {assistant ? (
                  <MarkdownText content={message.content} />
                ) : (
                  <StitchText variant="bodyMd" color={stitchColors.lightOnPrimary}>{message.content}</StitchText>
                )}
                {assistant ? (
                  <View style={styles.feedbackRow}>
                    <Pressable
                      onPress={() => void submitFeedback(message.id, 'helpful')}
                      accessibilityRole="button"
                      accessibilityLabel="Mark response helpful"
                      hitSlop={8}
                    >
                      <Icon name="check_circle" size={18} color={stitchColors.tealText} />
                    </Pressable>
                    <Pressable
                      onPress={() => void submitFeedback(message.id, 'not_helpful')}
                      accessibilityRole="button"
                      accessibilityLabel="Mark response not helpful"
                      hitSlop={8}
                    >
                      <Icon name="priority_high" size={18} color={stitchColors.dangerText} />
                    </Pressable>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
        {plans.length > 0 ? <Pill label={`${plans.length} saved action plan${plans.length === 1 ? '' : 's'}`} tone="accent" /> : null}
      </ScrollView>
      <View style={styles.composer}>
        <TextInput
          value={input}
          onChangeText={(text) => setInput(text.slice(0, MAX_MESSAGE_LENGTH))}
          placeholder="Ask about credit health…"
          placeholderTextColor={stitchColors.secondaryText}
          multiline
          style={styles.input}
          accessibilityLabel="Message AI Credit Coach"
        />
        <Pressable
          onPress={() => void sendText(input)}
          disabled={sending || !input.trim()}
          accessibilityRole="button"
          accessibilityLabel="Send message"
          style={[styles.send, (sending || !input.trim()) && styles.sendDisabled]}
        >
          <Icon name="send" size={20} color={stitchColors.lightOnPrimary} />
        </Pressable>
      </View>
      <View style={styles.bottomNote}>
        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
          Educational guidance only · Not a bureau or guaranteed financial advice
        </StitchText>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  modeBar: { paddingHorizontal: 16, paddingBottom: 6 },
  alertWrap: { paddingHorizontal: 16, paddingBottom: 6 },
  messages: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  welcomeCard: { gap: 6 },
  bubbleRow: { flexDirection: 'row', width: '100%' },
  assistantRow: { justifyContent: 'flex-start' },
  userRow: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '84%', borderRadius: stitchRadius.md, padding: 10, gap: 6 },
  assistantBubble: { backgroundColor: stitchColors.lightSurface, borderWidth: 1, borderColor: stitchColors.lightOutlineVariant },
  userBubble: { backgroundColor: stitchColors.lightPrimary },
  feedbackRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 6, borderTopWidth: 1, borderTopColor: stitchColors.lightOutlineVariant, backgroundColor: stitchColors.lightSurface },
  input: { flex: 1, minHeight: 44, maxHeight: 96, borderWidth: 1, borderColor: stitchColors.lightOutlineVariant, borderRadius: stitchRadius.md, paddingHorizontal: 10, paddingVertical: 8, color: stitchColors.lightOnSurface, fontFamily: 'InstrumentSans_400Regular', fontSize: 14 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: stitchColors.lightPrimary, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.55 },
  bottomNote: { paddingHorizontal: 16, paddingVertical: 4, backgroundColor: stitchColors.lightSurface },
});
