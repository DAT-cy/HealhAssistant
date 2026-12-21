import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { Pressable } from '@/components/ui/Pressable';
import AppModal from '@/components/ui/AppModal';
import { ApiError } from '@/api/client';
import { chatService } from '@/api/services/chat.service';
import { colors, gradients, radius, shadows, spacing, typography } from '@/theme/tokens';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';

interface Message {
  id: string;
  role: 'user' | 'ai';
  text: string;
  at: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Ngữ cảnh buổi tập hôm nay (tên buổi, tiến độ) để AI trả lời sát hơn. */
  context: string[];
  /** Tiêu đề/hội thoại tuỳ biến: mặc định là trợ lý tập luyện, màn bữa ăn truyền bản dinh dưỡng. */
  title?: string;
  subtitle?: string;
  quickPrompts?: string[];
  placeholder?: string;
  /** Ghép trước câu hỏi (ví dụ ngữ cảnh bữa ăn/món) để AI trả lời đúng phạm vi. */
  promptPrefix?: string;
}

const QUICK_PROMPTS = [
  'Hôm nay tôi tập gì và cần chú ý gì?',
  'Bài tập tiếp theo là gì?',
  'Tôi nên nghỉ bao lâu giữa hai hiệp?',
  'Tôi thấy mệt, nên giảm cường độ thế nào?',
  'Tôi đã hoàn thành bao nhiêu phần trăm?',
];

const nowIso = () => new Date().toISOString();
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

/**
 * Trợ lý AI của buổi tập hôm nay: hội thoại ngắn có ngữ cảnh buổi tập đang mở.
 * Gửi qua API Coach chat của backend – AI đã đọc lộ trình, buổi tập, hoạt động và hồ sơ của người dùng,
 * không tự đổi lịch đã được duyệt (nếu cần đổi lịch, backend chỉ trả bản xem trước để người dùng xác nhận).
 */
export default function WorkoutAiChatModal({ visible, onClose, context, title = 'Trợ lý tập luyện AI', subtitle = 'Buổi tập hôm nay', quickPrompts = QUICK_PROMPTS, placeholder = 'Hỏi về buổi tập, bài tập, kỹ thuật…', promptPrefix }: Props) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  // Mỗi ngày có một luồng chat riêng, mở lại thấy hội thoại cũ.
  const threads = useRef(new Map<string, Message[]>());
  const threadKey = context.join('|');
  const threadKeyRef = useRef(threadKey);
  threadKeyRef.current = threadKey;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // Bàn phím mở: khối chat đặt absolute không được KeyboardAvoidingView đẩy, nên tự dời lên theo chiều cao bàn phím.
  // Chỉ iOS cần: Android đã đặt softwareKeyboardLayoutMode "resize" nên cửa sổ tự co, cộng thêm sẽ bị trừ hai lần.
  const keyboardHeight = useKeyboardHeight();
  const keyboardOffset = Platform.OS === 'ios' ? keyboardHeight : 0;
  const chatWidth = Math.min(400, windowWidth - 28);
  // Khi bàn phím mở, khung chat thu lại để không cao hơn vùng còn hiển thị.
  const chatHeight = Math.max(220, Math.min(560, windowHeight - 150 - keyboardOffset));

  useEffect(() => {
    if (!visible) return;
    const saved = threads.current.get(threadKey);
    setMessages(saved ?? [{
      id: 'welcome',
      role: 'ai',
      at: nowIso(),
      text: `Mình là trợ lý tập luyện của bạn. Hôm nay: ${context.join(' · ') || 'chưa có buổi tập'}. Bạn muốn hỏi gì về buổi tập hôm nay?`,
    }]);
    setQuestion('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, threadKey]);

  useEffect(() => {
    if (messages.length) threads.current.set(threadKeyRef.current, messages);
  }, [messages]);

  const askMutation = useMutation({
    mutationFn: (text: string) => chatService.send(promptPrefix ? `${promptPrefix}\n\nCâu hỏi: ${text}` : text),
    onSuccess: (data) => {
      if (threadKeyRef.current !== threadKey) return;
      setMessages((prev) => [...prev, { id: `ai-${Date.now()}`, role: 'ai', text: data.message, at: nowIso() }]);
    },
    onError: (error) => setMessages((prev) => [...prev, {
      id: `ai-${Date.now()}`,
      role: 'ai',
      at: nowIso(),
      text: error instanceof ApiError ? `Mình chưa trả lời được: ${error.message}` : 'Mình chưa trả lời được, bạn thử lại nhé.',
    }]),
  });

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || askMutation.isPending) return;
    setMessages((prev) => [...prev, { id: `user-${Date.now()}`, role: 'user', text: trimmed, at: nowIso() }]);
    setQuestion('');
    askMutation.mutate(trimmed);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <AppModal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={undefined} accessibilityLabel="Trợ lý tập luyện AI">
        <View style={[styles.bubbleWrap, { width: chatWidth, height: chatHeight, bottom: 14 + keyboardOffset }]}>
          <View style={styles.sheet}>
            <View style={styles.header}>
              <LinearGradient colors={gradients.aiStrong} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
                <Ionicons name="sparkles" size={17} color={colors.textInverse} />
              </LinearGradient>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
              </View>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Đóng" style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
                <Ionicons name="close" size={17} color={colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.contextRow}>
              <View style={styles.contextIcon}><Ionicons name="barbell-outline" size={12} color={colors.aiAccent} /></View>
              <Text style={styles.contextText} numberOfLines={2}>{context.join(' · ') || 'Chưa có buổi tập hôm nay'}</Text>
            </View>

            <ScrollView ref={scrollRef} style={styles.chat} contentContainerStyle={styles.chatContent} showsVerticalScrollIndicator={false} onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}>
              {messages.map((message) => {
                const mine = message.role === 'user';
                return (
                  <View key={message.id} style={[styles.msgRow, mine && styles.msgRowMine]}>
                    {!mine ? (
                      <LinearGradient colors={gradients.aiStrong} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.miniAvatar}>
                        <Ionicons name="sparkles" size={10} color={colors.textInverse} />
                      </LinearGradient>
                    ) : null}
                    <View style={[styles.bubble, mine ? styles.bubbleUser : styles.bubbleAi]}>
                      <Text style={[styles.bubbleText, mine && styles.bubbleTextUser]}>{message.text}</Text>
                      <Text style={[styles.bubbleTime, mine && styles.bubbleTimeUser]}>{fmtTime(message.at)}</Text>
                    </View>
                  </View>
                );
              })}
              {askMutation.isPending ? (
                <View style={styles.msgRow}>
                  <LinearGradient colors={gradients.aiStrong} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.miniAvatar}>
                    <Ionicons name="sparkles" size={10} color={colors.textInverse} />
                  </LinearGradient>
                  <View style={[styles.bubble, styles.bubbleAi, styles.typing]}>
                    <ActivityIndicator size="small" color={colors.aiAccent} />
                    <Text style={styles.typingText}>AI đang đọc lộ trình và buổi tập…</Text>
                  </View>
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.quickWrap}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
                {quickPrompts.map((prompt) => (
                  <Pressable key={prompt} onPress={() => send(prompt)} disabled={askMutation.isPending} accessibilityRole="button" style={({ pressed }) => [styles.quickChip, pressed && styles.pressed, askMutation.isPending && styles.disabled]}>
                    <Text style={styles.quickText} numberOfLines={1}>{prompt}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            <View style={styles.inputRow}>
              <TextInput
                value={question}
                onChangeText={setQuestion}
                placeholder={placeholder}
                placeholderTextColor={colors.textTertiary}
                multiline
                style={styles.input}
                onSubmitEditing={() => send(question)}
              />
              <Pressable onPress={() => send(question)} disabled={askMutation.isPending || !question.trim()} accessibilityRole="button" accessibilityLabel="Gửi câu hỏi" style={({ pressed }) => [styles.sendPressable, pressed && styles.pressed, (askMutation.isPending || !question.trim()) && styles.disabled]}>
                <LinearGradient colors={gradients.aiStrong} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.send}>
                  <Ionicons name="arrow-up" size={19} color={colors.textInverse} />
                </LinearGradient>
              </Pressable>
            </View>
            <Text style={styles.footnote}>AI không tự đổi lịch đã duyệt; nếu cần đổi lịch, bạn xem bản xem trước rồi xác nhận. AI không thay thế bác sĩ.</Text>
          </View>
        </View>
      </Pressable>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.scrimSoft },
  bubbleWrap: { position: 'absolute', right: 14, bottom: 14, borderRadius: radius.xxl, backgroundColor: colors.surface, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, ...shadows.modal },
  sheet: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: { width: 36, height: 36, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  title: { ...typography.heading3, color: colors.textPrimary },
  subtitle: { ...typography.micro, color: colors.textSecondary, marginTop: 1, fontWeight: '500' },
  contextRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: colors.aiAccent + '22' },
  contextIcon: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  contextText: { ...typography.micro, color: colors.aiAccent, flex: 1, lineHeight: 15, fontWeight: '500' },
  chat: { flexGrow: 1, flexShrink: 1, backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, paddingHorizontal: spacing.sm, borderWidth: 1, borderColor: colors.border },
  chatContent: { gap: spacing.sm, paddingVertical: spacing.md },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, maxWidth: '90%' },
  msgRowMine: { alignSelf: 'flex-end', justifyContent: 'flex-end' },
  miniAvatar: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  bubble: { paddingHorizontal: spacing.md, paddingVertical: 9, borderRadius: 18, gap: 3, maxWidth: '100%', flexShrink: 1 },
  bubbleAi: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.border, ...shadows.card },
  bubbleUser: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 6, ...shadows.card },
  bubbleText: { ...typography.caption, color: colors.textPrimary, lineHeight: 19, flexShrink: 1 },
  bubbleTextUser: { color: colors.textInverse },
  bubbleTime: { ...typography.micro, color: colors.textTertiary, alignSelf: 'flex-end', fontSize: 9, fontWeight: '500' },
  bubbleTimeUser: { color: 'rgba(255,255,255,0.75)' },
  typing: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  typingText: { ...typography.micro, color: colors.aiAccent, fontWeight: '500' },
  quickWrap: { flexGrow: 0, flexShrink: 0 },
  quickRow: { gap: 6, alignItems: 'center', paddingVertical: 2 },
  quickChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: colors.aiAccent + '2E' },
  quickText: { ...typography.micro, color: colors.aiAccent, fontWeight: '500' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: { flex: 1, minHeight: 46, maxHeight: 110, ...typography.caption, color: colors.textPrimary, backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: spacing.md, paddingVertical: 12 },
  sendPressable: { width: 46, height: 46 },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  footnote: { ...typography.micro, color: colors.textTertiary, textAlign: 'center', fontWeight: '500', lineHeight: 14 },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.5 },
});
