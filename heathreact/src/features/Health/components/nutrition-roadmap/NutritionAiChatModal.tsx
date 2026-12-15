import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { Pressable } from '@/components/ui/Pressable';
import { ApiError } from '@/api/client';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';
import {
  MEAL_LABELS,
  nutritionRoadmapService,
  type DayMeal,
  type DayOption,
} from '@/api/services/nutrition-roadmap.service';

interface Message {
  id: string;
  role: 'user' | 'ai';
  text: string;
  /** Thời điểm gửi, hiển thị dưới mỗi bong bóng như Messenger. */
  at: string;
}

const nowIso = () => new Date().toISOString();
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

interface Props {
  visible: boolean;
  onClose: () => void;
  meal: DayMeal;
  /** Ngày đang xem của lộ trình. */
  dayIndex: number;
  date: string;
  /** Món đang chọn (nếu có) hoặc món người dùng vừa bấm hỏi. */
  selectedOption: DayOption | null;
}

const QUICK_PROMPTS = [
  'Món này cần nguyên liệu gì?',
  'Bữa này bao nhiêu calo, đạm, carb, béo?',
  'Món này có hợp với mục tiêu của tôi không?',
  'Cách chế biến nhanh nhất là gì?',
  'Tôi dị ứng / hạn chế món này được thay bằng gì?',
];

const fmtDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });

const macroLine = (option: DayOption) => {
  const parts: string[] = [];
  if (option.caloriesKcal != null) parts.push(`${Math.round(option.caloriesKcal)} kcal`);
  if (option.proteinG != null) parts.push(`Đạm ${Math.round(option.proteinG)}g`);
  if (option.carbohydratesG != null) parts.push(`Carb ${Math.round(option.carbohydratesG)}g`);
  if (option.fatG != null) parts.push(`Béo ${Math.round(option.fatG)}g`);
  return parts.length ? parts.join(' · ') : 'Chưa có dinh dưỡng';
};

/**
 * Bong bóng AI: hội thoại hỏi đáp theo ngày – bữa – món đang chọn.
 * AI nhận ngữ cảnh ngày, bữa, 3 món kèm calo/đạm/carb/béo và hồ sơ cơ thể hiện tại của người dùng.
 */
export default function NutritionAiChatModal({ visible, onClose, meal, dayIndex, date, selectedOption }: Props) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  // Mỗi ngày – bữa có một luồng chat riêng: mở lại đúng bữa thì thấy lại hội thoại cũ.
  const threads = useRef(new Map<string, Message[]>());
  const threadKey = `${date}|${dayIndex}|${meal.id}`;
  const threadKeyRef = useRef(threadKey);
  threadKeyRef.current = threadKey;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const chatWidth = Math.min(440, windowWidth - 24);
  const chatHeight = Math.min(600, windowHeight - 90);
  // Cửa sổ chat nổi: kéo phần tiêu đề để di chuyển, luôn giữ trong màn hình.
  const pan = useRef(new Animated.ValueXY()).current;
  const offset = useRef({ x: 0, y: 0 });
  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3,
    onPanResponderGrant: () => {
      pan.setOffset(offset.current);
      pan.setValue({ x: 0, y: 0 });
    },
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, gesture) => {
      pan.flattenOffset();
      const maxX = Math.max(0, (windowWidth - chatWidth) / 2 - 12);
      const maxY = Math.max(0, (windowHeight - chatHeight) / 2 - 24);
      const next = {
        x: Math.min(maxX, Math.max(-maxX, offset.current.x + gesture.dx)),
        y: Math.min(maxY, Math.max(-maxY, offset.current.y + gesture.dy)),
      };
      offset.current = next;
      Animated.spring(pan, { toValue: next, useNativeDriver: false, bounciness: 3 }).start();
    },
  }), [pan, windowWidth, windowHeight, chatWidth, chatHeight]);

  const contextTitle = selectedOption
    ? `${selectedOption.name} · ${MEAL_LABELS[meal.mealType]} · Ngày ${dayIndex}`
    : `${MEAL_LABELS[meal.mealType]} · Ngày ${dayIndex}`;

  const messagesThread = useRef(threadKey);
  useEffect(() => {
    if (!messages.length) return;
    threads.current.set(messagesThread.current, messages);
  }, [messages]);

  useEffect(() => {
    if (!visible) return;
    messagesThread.current = threadKey;
    const saved = threads.current.get(threadKey);
    setMessages(saved ?? [
      {
        id: 'welcome',
        role: 'ai',
        at: nowIso(),
        text: `Mình đã ghi nhận bạn đang hỏi về ${MEAL_LABELS[meal.mealType].toLowerCase()} ngày ${dayIndex} (${fmtDate(date)})`
          + (selectedOption ? ` · món đang chọn: ${selectedOption.name} (${macroLine(selectedOption)}).` : '.')
          + ' Mình cũng đã đọc hồ sơ cơ thể và mục tiêu dinh dưỡng hiện tại để trả lời sát hơn. Bạn muốn hỏi gì?',
      },
    ]);
    setQuestion('');
    // selectedOption đổi khi chọn món khác → không reset hội thoại, chỉ cập nhật ngữ cảnh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, threadKey]);

  const askMutation = useMutation({
    mutationFn: (text: string) =>
      selectedOption
        ? nutritionRoadmapService.askOption(selectedOption.id, text)
        : nutritionRoadmapService.askMeal(meal.id, text, meal.selectedOptionId),
    onSuccess: (data) => {
      if (threadKeyRef.current !== threadKey) return;
      setMessages((prev) => [...prev, { id: `ai-${Date.now()}`, role: 'ai', text: data.answer, at: nowIso() }]);
    },
    onError: (error) =>
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'ai',
          at: nowIso(),
          text: error instanceof ApiError ? `Mình chưa trả lời được: ${error.message}` : 'Mình chưa trả lời được, bạn thử lại nhé.',
        },
      ]),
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay} pointerEvents="box-none">
        <Animated.View
          style={[styles.window, { width: chatWidth, height: chatHeight }, { transform: pan.getTranslateTransform() }]}
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheet}>
            <View style={styles.header}>
              <View style={styles.dragHandle} accessibilityRole="button" accessibilityLabel="Kéo để di chuyển cửa sổ chat" {...panResponder.panHandlers}>
                <Ionicons name="ellipsis-horizontal" size={14} color={colors.textTertiary} />
              </View>
              <View style={styles.avatar}>
                <Ionicons name="sparkles" size={16} color={colors.textInverse} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.title}>Trợ lý dinh dưỡng AI</Text>
                <Text style={styles.subtitle} numberOfLines={1}>{contextTitle}</Text>
              </View>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Đóng" style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.contextRow}>
              <Ionicons name="calendar-outline" size={13} color={colors.aiAccent} />
              <Text style={styles.contextText} numberOfLines={2}>
                Ngày {dayIndex} · {fmtDate(date)} · {MEAL_LABELS[meal.mealType]}
                {selectedOption ? ` · Đang chọn: ${selectedOption.name}` : ' · Chưa chọn món'}
              </Text>
            </View>

            <ScrollView ref={scrollRef} style={styles.chat} contentContainerStyle={styles.chatContent} onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}>
              {messages.map((message) => {
                const mine = message.role === 'user';
                return (
                  <View key={message.id} style={[styles.msgRow, mine && styles.msgRowMine]}>
                    {!mine ? (
                      <View style={styles.miniAvatar}>
                        <Ionicons name="sparkles" size={11} color={colors.textInverse} />
                      </View>
                    ) : null}
                    <View style={[styles.bubble, mine ? styles.bubbleUser : styles.bubbleAi]}>
                      <Text style={[styles.bubbleText, mine && styles.bubbleTextUser]}>{message.text}</Text>
                      <Text style={[styles.bubbleTime, mine && styles.bubbleTimeUser]}>{fmtTime(message.at)}</Text>
                    </View>
                  </View>
                );
              })}
              {askMutation.isPending ? (
                <View style={[styles.msgRow]}>
                  <View style={styles.miniAvatar}>
                    <Ionicons name="sparkles" size={11} color={colors.textInverse} />
                  </View>
                  <View style={[styles.bubble, styles.bubbleAi, styles.typing]}>
                    <ActivityIndicator size="small" color={colors.aiAccent} />
                    <Text style={styles.typingText}>AI đang đọc hồ sơ và số liệu dinh dưỡng…</Text>
                  </View>
                </View>
              ) : null}
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
              {QUICK_PROMPTS.map((prompt) => (
                <Pressable key={prompt} onPress={() => send(prompt)} disabled={askMutation.isPending} accessibilityRole="button" style={({ pressed }) => [styles.quickChip, pressed && styles.pressed, askMutation.isPending && styles.disabled]}>
                  <Text style={styles.quickText}>{prompt}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.inputRow}>
              <TextInput
                value={question}
                onChangeText={setQuestion}
                placeholder="Hỏi về món, bữa ăn, khẩu phần của bạn…"
                placeholderTextColor={colors.textTertiary}
                multiline
                style={styles.input}
                onSubmitEditing={() => send(question)}
              />
              <Pressable onPress={() => send(question)} disabled={askMutation.isPending || !question.trim()} accessibilityRole="button" accessibilityLabel="Gửi câu hỏi" style={({ pressed }) => [styles.send, pressed && styles.pressed, (askMutation.isPending || !question.trim()) && styles.disabled]}>
                <Ionicons name="arrow-up" size={18} color={colors.textInverse} />
              </Pressable>
            </View>
            <Text style={styles.footnote}>AI chỉ tư vấn dinh dưỡng chung, không thay thế bác sĩ.</Text>
          </KeyboardAvoidingView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.28)' },
  window: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    ...shadows.float,
  },
  sheet: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  dragHandle: { alignItems: 'center', justifyContent: 'center', width: 22, cursor: 'grab' as never },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: 2 },
  avatar: { width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.aiAccent },
  title: { ...typography.heading3, color: colors.textPrimary },
  subtitle: { ...typography.micro, color: colors.textSecondary, marginTop: 1 },
  close: { padding: 6 },
  contextRow: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.aiAccentSoft },
  contextText: { ...typography.micro, color: colors.aiAccent, flex: 1, lineHeight: 16 },
  chat: { flexGrow: 1, flexShrink: 1, backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, paddingHorizontal: spacing.sm },
  chatContent: { gap: spacing.sm, paddingVertical: spacing.sm },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, maxWidth: '92%' },
  msgRowMine: { alignSelf: 'flex-end', justifyContent: 'flex-end' },
  miniAvatar: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.aiAccent, marginBottom: 12 },
  bubble: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: 18, gap: 2, maxWidth: '100%', flexShrink: 1 },
  bubbleAi: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.border },
  bubbleUser: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  bubbleText: { ...typography.caption, color: colors.textPrimary, lineHeight: 19, flexShrink: 1 },
  bubbleTextUser: { color: colors.textInverse },
  bubbleTime: { ...typography.micro, color: colors.textTertiary, alignSelf: 'flex-end', fontSize: 9 },
  bubbleTimeUser: { color: 'rgba(255,255,255,0.75)' },
  typing: { alignItems: 'center', flexDirection: 'row' },
  typingText: { ...typography.micro, color: colors.aiAccent },
  quickRow: { gap: 6, paddingVertical: 2 },
  quickChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: colors.border },
  quickText: { ...typography.micro, color: colors.aiAccent },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: { flex: 1, minHeight: 44, maxHeight: 110, ...typography.caption, color: colors.textPrimary, backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.aiAccent },
  footnote: { ...typography.micro, color: colors.textTertiary, textAlign: 'center' },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.5 },
});
