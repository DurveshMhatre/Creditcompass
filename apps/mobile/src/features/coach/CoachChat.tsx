import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import type { AiConversationDto, AiMessageDto, AiPlanDto } from '@creditcompass/contracts';
import {
  Button,
  Card,
  Header,
  Icon,
  IconButton,
  InlineAlert,
  LoadingState,
  Pill,
  SegmentedControl,
  StitchText,
} from '../../components/stitch';
import { MarkdownText } from '../../components/MarkdownText';
import { getApiErrorMessage, useMobileApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatRelativeTime } from '../../lib/stitch-format';
import { createThemedStyles, stitchColors, stitchRadius, stitchShadows } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';

type CoachMode = 'educational' | 'personalized';
type FeedbackRating = 'helpful' | 'not_helpful';
const MAX_MESSAGE_LENGTH = 4000;

export interface CoachHistoryDrawerProps {
  visible: boolean;
  conversations: AiConversationDto[];
  activeConversationId?: string | null;
  loading?: boolean;
  onClose: () => void;
  onSelect: (conversation: AiConversationDto) => void;
  onNewChat: () => void;
}

/**
 * Stitch-style chat history slide-over: a right-aligned glass drawer listing the
 * user's conversations with a New conversation action. Shared by the Coach home
 * and chat screens.
 */
export function CoachHistoryDrawer({
  visible,
  conversations,
  activeConversationId,
  loading = false,
  onClose,
  onSelect,
  onNewChat,
}: CoachHistoryDrawerProps) {
  const { colors } = useStitchTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.modalRoot}>
        <View pointerEvents="none" style={styles.backdrop} />
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close conversation history"
        />
        <SafeAreaView edges={['top', 'bottom', 'right']} style={styles.drawer}>
          <View style={styles.drawerHeader}>
            <StitchText variant="headlineMd">Chat history</StitchText>
            <IconButton
              icon="close"
              variant="outline"
              size={40}
              accessibilityLabel="Close chat history"
              onPress={onClose}
            />
          </View>
          <Button label="New conversation" icon="add_comment" onPress={onNewChat} />
          <ScrollView
            style={styles.drawerScroll}
            contentContainerStyle={styles.drawerList}
            showsVerticalScrollIndicator={false}
          >
            {loading ? <LoadingState label="Refreshing conversations…" rows={2} /> : null}
            {!loading && conversations.length === 0 ? (
              <StitchText variant="bodyMd" color={colors.lightOnSurfaceVariant}>
                No conversations yet. Start a new chat and it will appear here.
              </StitchText>
            ) : null}
            {conversations.map((conversation) => {
              const active = conversation.id === activeConversationId;
              return (
                <Pressable
                  key={conversation.id}
                  onPress={() => onSelect(conversation)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open conversation ${conversation.title}`}
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.historyItem,
                    active && styles.historyItemActive,
                    pressed && styles.pressedItem,
                  ]}
                >
                  <View style={styles.historyItemText}>
                    <StitchText
                      variant="titleMd"
                      color={active ? colors.lightPrimaryDeep : colors.lightOnSurface}
                      numberOfLines={1}
                    >
                      {conversation.title}
                    </StitchText>
                    <StitchText
                      variant="labelSm"
                      color={active ? colors.lightPrimaryDeep : colors.lightOnSurfaceVariant}
                      numberOfLines={1}
                    >
                      {conversation.mode === 'personalized' ? 'Personalized' : 'Educational'} ·{' '}
                      {formatRelativeTime(conversation.updatedAt)}
                    </StitchText>
                  </View>
                  <Icon
                    name="chevron_right"
                    size={18}
                    color={active ? colors.lightPrimaryDeep : colors.lightOnSurfaceVariant}
                  />
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.drawerFooter}>
            <Icon name="shield" size={16} color={colors.tealText} />
            <StitchText variant="labelSm" color={colors.lightOnSurfaceVariant} style={styles.drawerFooterText}>
              Private to your account. Only you can see these conversations.
            </StitchText>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

export function CoachChat() {
  const params = useLocalSearchParams<{ conversationId?: string; prompt?: string; newChat?: string }>();
  const { session, loading: authLoading } = useAuth();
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
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const seqRef = useRef(0);
  const messageSeqRef = useRef(0);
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
      const wantsNewChat = params.newChat === '1';
      const target = wantsNewChat
        ? null
        : convs.find((item) => item.id === params.conversationId) ?? convs[0] ?? null;
      setActiveConvId(target?.id ?? null);
      setMode(
        target?.mode === 'personalized' && status.consentEnabled && status.personalizedAvailable
          ? 'personalized'
          : 'educational',
      );
      if (target) {
        const msgSeq = ++messageSeqRef.current;
        setLoadingMessages(true);
        try {
          const history = await client.getAiMessages(target.id);
          if (seq === seqRef.current && msgSeq === messageSeqRef.current) setMessages(history);
        } catch (err) {
          if (seq === seqRef.current && msgSeq === messageSeqRef.current) {
            setError(getApiErrorMessage(err, 'Unable to load messages.'));
          }
        } finally {
          if (seq === seqRef.current && msgSeq === messageSeqRef.current) setLoadingMessages(false);
        }
      } else {
        messageSeqRef.current += 1;
        setMessages([]);
        setLoadingMessages(false);
      }
      if (typeof params.prompt === 'string' && params.prompt.trim()) {
        setInput(params.prompt.slice(0, MAX_MESSAGE_LENGTH));
      }
    } catch (err) {
      if (seq === seqRef.current) setError(getApiErrorMessage(err, 'Unable to load AI Credit Coach.'));
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, [client, params.conversationId, params.newChat, params.prompt, session]);

  useEffect(() => {
    if (!authLoading) void loadAll();
  }, [authLoading, loadAll]);

  const openHistory = useCallback(async () => {
    setHistoryOpen(true);
    if (!session) return;
    setHistoryLoading(true);
    try {
      const convs = await client.listAiConversations();
      setConversations(convs);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to refresh chat history.'));
    } finally {
      setHistoryLoading(false);
    }
  }, [client, session]);

  async function selectConversation(conversation: AiConversationDto) {
    setHistoryOpen(false);
    if (conversation.id === activeConvId && !loadingMessages) return;
    const seq = ++messageSeqRef.current;
    setActiveConvId(conversation.id);
    setMode(
      conversation.mode === 'personalized' && availability?.consentEnabled && availability.personalizedAvailable
        ? 'personalized'
        : 'educational',
    );
    setMessages([]);
    setLoadingMessages(true);
    setError(null);
    try {
      const history = await client.getAiMessages(conversation.id);
      if (seq === messageSeqRef.current) setMessages(history);
    } catch (err) {
      if (seq === messageSeqRef.current) {
        setError(getApiErrorMessage(err, 'Unable to load messages.'));
      }
    } finally {
      if (seq === messageSeqRef.current) setLoadingMessages(false);
    }
  }

  function startNewChat() {
    messageSeqRef.current += 1;
    setActiveConvId(null);
    setMessages([]);
    setInput('');
    setMode('educational');
    setError(null);
    setLoadingMessages(false);
    setHistoryOpen(false);
  }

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
      mode === 'personalized' && availability.consentEnabled && availability.personalizedAvailable
        ? 'personalized'
        : 'educational';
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
      setMessages((prev) =>
        prev.map((message) => (message.id === messageId ? { ...message, feedbackRating: rating } : message)),
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save feedback.'));
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Header
        title="AI Credit Coach"
        subtitle={mode === 'personalized' ? 'Personalized · consent enabled' : 'Educational · no account data'}
        right={
          <IconButton
            icon="menu"
            variant="outline"
            accessibilityLabel="Open chat history"
            onPress={() => void openHistory()}
          />
        }
      />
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
        {!loading && !loadingMessages && messages.length === 0 ? (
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
          Educational guidance only · Not official financial advice
        </StitchText>
      </View>
      <CoachHistoryDrawer
        visible={historyOpen}
        conversations={conversations}
        activeConversationId={activeConvId}
        loading={historyLoading}
        onClose={() => setHistoryOpen(false)}
        onSelect={(conversation) => void selectConversation(conversation)}
        onNewChat={startNewChat}
      />
    </KeyboardAvoidingView>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  flex: { flex: 1 },
  modeBar: { paddingHorizontal: 16, paddingBottom: 6 },
  alertWrap: { paddingHorizontal: 16, paddingBottom: 6 },
  messages: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  welcomeCard: { gap: 6 },
  bubbleRow: { flexDirection: 'row', width: '100%' },
  assistantRow: { justifyContent: 'flex-start' },
  userRow: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '84%', borderRadius: stitchRadius.md, padding: 10, gap: 6 },
  assistantBubble: { backgroundColor: colors.lightSurface, borderWidth: 1, borderColor: colors.lightOutlineVariant },
  userBubble: { backgroundColor: colors.lightPrimary },
  feedbackRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 6, borderTopWidth: 1, borderTopColor: colors.lightOutlineVariant, backgroundColor: colors.lightSurface },
  input: { flex: 1, minHeight: 44, maxHeight: 96, borderWidth: 1, borderColor: colors.lightOutlineVariant, borderRadius: stitchRadius.md, paddingHorizontal: 10, paddingVertical: 8, color: colors.lightOnSurface, fontFamily: 'Inter_400Regular', fontSize: 14 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lightPrimary, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.55 },
  bottomNote: { paddingHorizontal: 16, paddingVertical: 4, backgroundColor: colors.lightSurface },
  modalRoot: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.lightPrimaryMidnight, opacity: 0.45 },
  drawer: {
    width: '84%',
    maxWidth: 320,
    height: '100%',
    backgroundColor: colors.glassSurfaceStrong,
    borderLeftWidth: 1,
    borderLeftColor: colors.glassBorder,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 14,
    ...stitchShadows.floating,
  },
  drawerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  drawerScroll: { flex: 1 },
  drawerList: { gap: 8, paddingBottom: 8 },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.lightOutlineVariant,
    backgroundColor: colors.lightSurface,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  historyItemActive: { backgroundColor: colors.lightPrimaryContainer, borderColor: colors.lightOutline },
  historyItemText: { flex: 1, gap: 2 },
  pressedItem: { opacity: 0.75 },
  drawerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: colors.lightOutlineVariant,
    paddingTop: 10,
  },
  drawerFooterText: { flex: 1 },
}));
