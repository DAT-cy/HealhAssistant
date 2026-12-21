import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import SoftCard from '@/components/ui/SoftCard';
import TypingIndicator from '@/components/ui/TypingIndicator';
import { ApiError } from '@/api/client';
import { chatService, CoachChatMessage, CoachChatThread } from '@/api/services/chat.service';
import { coachService, PlanReschedulePreview } from '@/api/services/coach.service';
import { colors, radius, spacing, typography } from '@/theme/tokens';

const QUICK_SUGGESTIONS = [
  'Hôm nay tôi nên tập gì?',
  'Tạo thực đơn cho tuần này',
  'Gợi ý bài tập phù hợp',
  'Cải thiện giấc ngủ của tôi',
  'Kiểm tra dinh dưỡng của tôi',
  'Nên ăn gì trước và sau khi tập?',
  'Gợi ý bữa ăn giàu đạm',
];

export default function CoachPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [threadId, setThreadId] = useState<string>();
  const [messages, setMessages] = useState<CoachChatMessage[]>([]);
  const [threads, setThreads] = useState<CoachChatThread[]>([]);
  const [proposal, setProposal] = useState<PlanReschedulePreview | null>(null);
  const [beforeSlots, setBeforeSlots] = useState<Record<number, { activity: string; startTime: string; endTime: string; sessionPeriod: string }>>({});
  const [message, setMessage] = useState('');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const refreshThreads = useCallback(async () => setThreads(await chatService.threads()), []);
  useEffect(() => { void chatService.threads().then(setThreads).catch(() => undefined); }, []);

  const run = async (task: () => Promise<void>, success?: string) => {
    setBusy(true); setError(''); setNotice('');
    try { await task(); if (success) setNotice(success); }
    catch (e) { setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Không thể hoàn thành thao tác.'); }
    finally { setBusy(false); }
  };
  const send = () => run(async () => {
    if (!message.trim()) return;
    const question = message.trim(); setMessage('');
    const response = await chatService.send(question, threadId);
    setThreadId(response.threadId); setProposal(response.scheduleProposal);
    if (response.scheduleProposal) {
      const current = await coachService.schedule(response.scheduleProposal.roadmapId);
      setBeforeSlots(Object.fromEntries(current.map(slot => [slot.id, { activity: slot.activity, startTime: slot.startTime, endTime: slot.endTime, sessionPeriod: slot.sessionPeriod }])));
    }
    const history = await chatService.history(response.threadId);
    if (response.references.length) {
      const lastAssistant = history.findLastIndex(item => item.role === 'ASSISTANT');
      if (lastAssistant >= 0) history[lastAssistant] = { ...history[lastAssistant], references: response.references };
    }
    setMessages(history);
    // Cuộn xuống câu trả lời mới nhất sau khi nội dung đã render.
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    await refreshThreads();
  });
  const fillSuggestion = (question: string) => { setMessage(question); };
  const openThread = (thread: CoachChatThread) => run(async () => {
    setThreadId(thread.threadId); setMessages(await chatService.history(thread.threadId)); setProposal(null);
  });
  const newThread = () => { setThreadId(undefined); setMessages([]); setProposal(null); setError(''); setNotice(''); };
  const deleteCurrentThread = () => {
    if (!threadId) return;
    Alert.alert('Xóa hội thoại?', 'Lịch sử hội thoại này sẽ bị xóa khỏi tài khoản.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => void run(async () => {
        await chatService.deleteThread(threadId); setThreadId(undefined); setMessages([]); setProposal(null); await refreshThreads();
      }, 'Đã xóa hội thoại.') },
    ]);
  };
  const confirmSchedule = () => run(async () => {
    if (!proposal) return;
    const result = await chatService.confirmProposal(proposal.previewId);
    setProposal(result);
    setNotice(result.status === 'ACCEPTED' ? 'Đã áp dụng lịch mới.' : 'Backend chưa xác nhận áp dụng lịch.');
  });
  const rejectSchedule = () => run(async () => {
    if (!proposal) return;
    const result = await chatService.rejectProposal(proposal.previewId);
    setProposal(result); setNotice('Đã từ chối đề xuất; lịch không thay đổi.');
  });

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Screen title="AI Coach" subtitle="Trợ lý có ngữ cảnh riêng cho bạn" activeTab="Coach" scrollRef={scrollRef}>
      {error ? <View style={[styles.notice, { backgroundColor: colors.errorSoft }]}><Ionicons name="alert-circle-outline" size={16} color={colors.error} /><Text style={[styles.noticeText, { color: colors.error }]}>{error}</Text></View> : null}
      {notice ? <View style={[styles.notice, { backgroundColor: colors.successSoft }]}><Ionicons name="checkmark-circle-outline" size={16} color={colors.success} /><Text style={[styles.noticeText, { color: colors.success }]}>{notice}</Text></View> : null}

      {/* AI welcome card */}
      <SoftCard tone="ai">
        <View style={styles.aiHeader}>
          <View style={styles.aiIcon}><Ionicons name="sparkles" size={17} color={colors.aiAccent} /></View>
          <View style={styles.aiHeaderCopy}>
            <Text style={styles.aiTitle}>Tư vấn có ngữ cảnh riêng</Text>
            <Text style={styles.aiMeta}>Trợ lý tham khảo Knowledge Base chung và có thể tư vấn về tập luyện, lịch tập và dinh dưỡng.</Text>
          </View>
        </View>
      </SoftCard>

      <View style={styles.rowWrap}>
        <Pressable onPress={newThread} style={({ pressed }) => [styles.secondaryButton, styles.flexButton, pressed && styles.pressed]}>
          <Ionicons name="add" size={17} color={colors.textPrimary} />
          <Text style={styles.secondaryButtonText}>Hội thoại mới</Text>
        </Pressable>
        {threadId ? (
          <Pressable onPress={deleteCurrentThread} style={({ pressed }) => [styles.dangerButton, pressed && styles.pressed]}>
            <Text style={styles.dangerButtonText}>Xóa hội thoại</Text>
          </Pressable>
        ) : null}
      </View>

      {threads.length ? (
        <Card>
          <Text style={styles.cardTitle}>Hội thoại gần đây</Text>
          <View style={{ gap: 4, marginTop: spacing.sm }}>
            {threads.slice(0, 5).map(thread => (
              <Pressable key={thread.threadId} onPress={() => void openThread(thread)} style={({ pressed }) => [styles.threadRow, pressed && styles.pressed]}>
                <Ionicons name="chatbubble-ellipses-outline" size={15} color={threadId === thread.threadId ? colors.primary : colors.textTertiary} />
                <Text numberOfLines={1} style={[styles.threadText, threadId === thread.threadId && { color: colors.primary }]}>{thread.lastMessage}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}

      {messages.length === 0 ? (
        <Card>
          <Text style={styles.cardTitle}>Gợi ý câu hỏi</Text>
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            {QUICK_SUGGESTIONS.map(question => (
              <Pressable key={question} onPress={() => fillSuggestion(question)} style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
                <Ionicons name="arrow-forward-circle-outline" size={17} color={colors.aiAccent} />
                <Text style={styles.suggestionText}>{question}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}

      {/* Chat messages */}
      {messages.map(item => {
        const isUser = item.role === 'USER';
        return (
          <View key={item.id} style={[styles.bubbleRow, isUser && styles.bubbleRowUser]}>
            {!isUser ? (
              <View style={styles.botAvatar}>
                <Ionicons name="sparkles" size={14} color={colors.aiAccent} />
              </View>
            ) : null}
            <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleBot]}>
              <Text style={styles.bubbleLabel}>{isUser ? 'Bạn' : 'Trợ lý AI'}</Text>
              <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>{item.message}</Text>
              {item.sources?.length || item.references?.length ? (
                <View style={styles.sourceBox}>
                  <Text style={styles.sourceTitle}>Nguồn đã truy xuất</Text>
                  {item.sources?.map((source, idx) => (
                    <Text key={`${source.documentId}-${source.chunkIndex}-${idx}`} style={styles.sourceText}>
                      {source.sourceType === 'PERSONAL_DOCUMENT' ? 'Tài liệu cá nhân' : 'Knowledge Base'}: {source.title} · đoạn {source.chunkIndex + 1}
                    </Text>
                  ))}
                  {item.references?.map((source, idx) => (
                    <Text key={`ref-${source.title}-${idx}`} style={styles.sourceText}>
                      {source.title}{source.organization ? ` · ${source.organization}` : ''}{source.chunk ? ` · đoạn ${source.chunk}` : ''}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        );
      })}

      {busy && messages.length ? (
        <View style={styles.bubbleRow}>
          <View style={styles.botAvatar}><Ionicons name="sparkles" size={14} color={colors.aiAccent} /></View>
          <View style={[styles.bubble, styles.bubbleBot]}><TypingIndicator /></View>
        </View>
      ) : null}

      {proposal ? (
        <Card style={styles.proposalCard}>
          <Text style={styles.cardTitle}>Đề xuất lịch · {proposal.status}</Text>
          <Text style={styles.proposalSummary}>{proposal.summary}</Text>
          {proposal.changes.map((change, i) => {
            const before = beforeSlots[change.slotId];
            return (
              <View key={`${change.slotId}-${i}`} style={styles.changeRow}>
                <Text style={styles.changeBefore}>
                  Trước: {before ? `${before.activity} · ${before.sessionPeriod} ${before.startTime}-${before.endTime}` : `Hoạt động #${change.slotId}`}
                </Text>
                <Text style={styles.changeAfter}>
                  Sau: {change.action === 'CANCEL' ? 'Hủy hoạt động' : `${change.activity} · ${change.sessionPeriod} ${change.startTime}-${change.endTime}`}
                </Text>
                <Text style={styles.changeReason}>{change.reason}</Text>
              </View>
            );
          })}
          {proposal.safetyNotes.map((note, i) => <Text key={`note-${i}`} style={styles.safetyNote}>{note}</Text>)}
          {proposal.status === 'PENDING' ? (
            <View style={styles.rowWrap}>
              <Pressable onPress={() => void confirmSchedule()} style={({ pressed }) => [styles.primaryButton, styles.flexButton, pressed && styles.pressed]}>
                <Text style={styles.primaryButtonText}>Áp dụng lịch</Text>
              </Pressable>
              <Pressable onPress={() => void rejectSchedule()} style={({ pressed }) => [styles.secondaryButton, styles.flexButton, pressed && styles.pressed]}>
                <Text style={styles.secondaryButtonText}>Từ chối</Text>
              </Pressable>
            </View>
          ) : null}
        </Card>
      ) : null}

      {/* Input */}
      <View style={styles.composer}>
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="Hỏi về mục tiêu, lịch tập hoặc dinh dưỡng..."
          placeholderTextColor={colors.textTertiary}
          multiline
          style={styles.composerInput}
          accessibilityLabel="Nhập câu hỏi cho trợ lý"
        />
        <Pressable
          onPress={() => void send()}
          disabled={busy || !message.trim()}
          accessibilityRole="button"
          accessibilityLabel="Gửi câu hỏi"
          style={({ pressed }) => [styles.sendButton, (busy || !message.trim()) && styles.disabled, pressed && styles.pressed]}
        >
          <Ionicons name="send" size={18} color={colors.textInverse} />
        </Pressable>
      </View>
    </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.45 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
  noticeText: { flex: 1, ...typography.caption, lineHeight: 17 },
  aiHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  aiIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  aiHeaderCopy: { flex: 1, minWidth: 0 },
  aiTitle: { ...typography.heading3, color: colors.textPrimary },
  aiMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 4, lineHeight: 17 },
  cardTitle: { ...typography.heading3, color: colors.textPrimary },
  rowWrap: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  flexButton: { flexGrow: 1, flexBasis: '30%' },
  primaryButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.primary },
  primaryButtonText: { ...typography.label, color: colors.textInverse, fontWeight: '700' },
  secondaryButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.secondarySoft },
  secondaryButtonText: { ...typography.label, color: colors.textPrimary, fontWeight: '600' },
  dangerButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.errorSoft },
  dangerButtonText: { ...typography.label, color: colors.error, fontWeight: '600' },
  threadRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 7 },
  threadText: { flex: 1, ...typography.body, color: colors.textPrimary },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface },
  suggestionText: { flex: 1, ...typography.body, color: colors.aiAccent },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  bubbleRowUser: { justifyContent: 'flex-end' },
  botAvatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.aiAccentSoft },
  bubble: { maxWidth: '86%', padding: spacing.md, borderRadius: radius.xl },
  bubbleBot: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xs },
  bubbleUser: { backgroundColor: colors.primary, borderTopRightRadius: radius.xs },
  bubbleLabel: { ...typography.micro, color: colors.textTertiary, marginBottom: 4 },
  bubbleText: { ...typography.body, color: colors.textPrimary, lineHeight: 21 },
  bubbleTextUser: { color: colors.textInverse },
  sourceBox: { marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 4 },
  sourceTitle: { ...typography.micro, color: colors.textSecondary },
  sourceText: { ...typography.caption, color: colors.aiAccent },
  proposalCard: { borderWidth: 1, borderColor: colors.borderStrong },
  proposalSummary: { ...typography.body, color: colors.textPrimary, marginTop: 6 },
  changeRow: { paddingVertical: spacing.sm, marginTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  changeBefore: { ...typography.caption, color: colors.textSecondary },
  changeAfter: { ...typography.label, color: colors.textPrimary, marginTop: 3 },
  changeReason: { ...typography.caption, color: colors.textSecondary, marginTop: 3 },
  safetyNote: { ...typography.caption, color: colors.warning, marginTop: 4 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  composerInput: { flex: 1, maxHeight: 110, minHeight: 40, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, ...typography.body, color: colors.textPrimary },
  sendButton: { width: 44, height: 44, borderRadius: radius.lg, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
