import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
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
import AppModal from '@/components/ui/AppModal';
import { ApiError } from '@/api/client';
import { colors, gradients, radius, shadows, spacing, typography } from '@/theme/tokens';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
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
  'Cách nấu món này thế nào?',
  'Món này cần nguyên liệu gì?',
  'Bữa này bao nhiêu calo, đạm, carb, béo?',
  'Món này có hợp với mục tiêu của tôi không?',
  'Thay nguyên liệu này bằng gì được?',
  'Khẩu phần cho mục tiêu của tôi là bao nhiêu?',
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
  // Khối chat đặt absolute nên không được KeyboardAvoidingView đẩy: tự dời lên theo bàn phím.
  // Android chạy adjustResize (app.json: softwareKeyboardLayoutMode=resize) nên cửa sổ đã bị thu lại,
  // cộng thêm chiều cao bàn phím nữa sẽ bị đẩy lên gấp đôi; chỉ trừ trên iOS.
  const keyboardHeight = useKeyboardHeight();
  const keyboardOffset = Platform.OS === 'ios' ? keyboardHeight : 0;
  const chatWidth = Math.min(400, windowWidth - 28);
  // Chat chiếm gần hết chiều cao để còn chỗ cho bong bóng trả lời dài khi bàn phím mở.
  const chatHeight = Math.max(320, Math.min(680, windowHeight - 40 - keyboardOffset));
  // Bong bóng chat: bấm mở rộng ra khung chat, có thể thu gọn lại thành bong bóng.
  const [expanded, setExpanded] = useState(true);
  const anim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.spring(anim, {
      toValue: expanded ? 1 : 0,
      useNativeDriver: true,
      bounciness: 4,
      speed: 16,
    }).start();
  }, [anim, expanded]);
  // Mở lại chat (visible đổi sang true) hoặc bấm hỏi AI về món khác thì luôn hiện ở dạng rộng.
  useEffect(() => {
    if (visible) setExpanded(true);
  }, [visible, selectedOption?.id, threadKey]);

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
    <AppModal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          pointerEvents={expanded ? 'auto' : 'none'}
          style={[
            styles.bubbleWrap,
            { width: chatWidth, height: chatHeight, bottom: 14 + keyboardOffset },
            {
              opacity: anim,
              transform: [
                { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
                { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) },
              ],
            },
          ]}
        >
          <View style={styles.sheet}>
            <View style={styles.header}>
              <LinearGradient colors={gradients.aiStrong} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
                <Ionicons name="sparkles" size={17} color={colors.textInverse} />
              </LinearGradient>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.title}>Trợ lý dinh dưỡng AI</Text>
                <Text style={styles.subtitle} numberOfLines={1}>{contextTitle}</Text>
              </View>
              <Pressable onPress={() => setExpanded(false)} accessibilityRole="button" accessibilityLabel="Thu gọn chat" style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
                <Ionicons name="chevron-down" size={17} color={colors.textSecondary} />
              </Pressable>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Đóng" style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
                <Ionicons name="close" size={17} color={colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.contextRow}>
              <View style={styles.contextIcon}>
                <Ionicons name="calendar-outline" size={12} color={colors.aiAccent} />
              </View>
              <Text style={styles.contextText} numberOfLines={2}>
                Ngày {dayIndex} · {fmtDate(date)} · {MEAL_LABELS[meal.mealType]}
                {selectedOption ? ` · Đang chọn: ${selectedOption.name}` : ' · Chưa chọn món'}
              </Text>
            </View>

            <ScrollView ref={scrollRef} style={styles.chat} contentContainerStyle={styles.chatContent} showsVerticalScrollIndicator={true} nestedScrollEnabled keyboardShouldPersistTaps="handled" onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}>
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
                <View style={[styles.msgRow]}>
                  <LinearGradient colors={gradients.aiStrong} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.miniAvatar}>
                    <Ionicons name="sparkles" size={10} color={colors.textInverse} />
                  </LinearGradient>
                  <View style={[styles.bubble, styles.bubbleAi, styles.typing]}>
                    <ActivityIndicator size="small" color={colors.aiAccent} />
                    <Text style={styles.typingText}>AI đang đọc hồ sơ và số liệu dinh dưỡng…</Text>
                  </View>
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.quickWrap}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
                {QUICK_PROMPTS.map((prompt) => (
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
                placeholder="Hỏi về món, bữa ăn, khẩu phần của bạn…"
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
            <Text style={styles.footnote}>AI chỉ tư vấn dinh dưỡng chung, không thay thế bác sĩ.</Text>
          </View>
        </Animated.View>

        {!expanded ? (
          <Pressable
            onPress={() => setExpanded(true)}
            accessibilityRole="button"
            accessibilityLabel="Mở rộng chat dinh dưỡng AI"
            style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
          >
            <LinearGradient colors={gradients.aiStrong} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fabIcon}>
              <Ionicons name="sparkles" size={21} color={colors.textInverse} />
            </LinearGradient>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.fabTitle}>Trợ lý dinh dưỡng AI</Text>
              <Text style={styles.fabSubtitle} numberOfLines={1}>{contextTitle}</Text>
            </View>
            <View style={styles.fabChevron}>
              <Ionicons name="chevron-up" size={16} color={colors.aiAccent} />
            </View>
          </Pressable>
        ) : null}
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.scrimSoft },
  bubbleWrap: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    borderRadius: radius.xxl,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.modal,
  },
  fab: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    maxWidth: 340,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.aiAccent + '55',
    ...shadows.raised,
  },
  fabIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  fabTitle: { ...typography.label, color: colors.textPrimary },
  fabSubtitle: { ...typography.micro, color: colors.textSecondary, marginTop: 1, fontWeight: '500' },
  fabChevron: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.aiAccentSoft },
  sheet: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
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
  input: { flex: 1, minHeight: 52, maxHeight: 140, ...typography.body, color: colors.textPrimary, backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: spacing.md, paddingVertical: 14 },
  sendPressable: { width: 52, height: 52 },
  send: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  footnote: { ...typography.micro, color: colors.textTertiary, textAlign: 'center', fontWeight: '500' },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.5 },
});
