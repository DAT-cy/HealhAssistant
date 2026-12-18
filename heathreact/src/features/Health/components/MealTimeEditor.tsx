import React from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from '@/components/ui/Pressable';
import { colors } from '@/theme/tokens';
import { dayOfWeekOf, defaultMealTimes, MEAL_LABELS, weekdays } from './roadmapWizard.utils';
import type { MealTimes } from './roadmapWizard.utils';

interface Props {
  dates: string[];
  activeDate: string;
  setActiveDate: (date: string) => void;
  mealTimes: Record<string, MealTimes>;
  onChange: (date: string, times: MealTimes) => void;
  onApplyAll: (date: string) => void;
}

/** Chọn giờ sáng/trưa/tối cho từng ngày ăn; có nút áp dụng giờ của ngày đang chọn cho mọi ngày. */
export default function MealTimeEditor({ dates, activeDate, setActiveDate, mealTimes, onChange, onApplyAll }: Props) {
  const times = mealTimes[activeDate] ?? defaultMealTimes();
  return <View style={styles.mealTimeBlock}>
    <Text style={styles.mealTimeTitle}>Giờ bữa ăn</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
      {dates.slice().sort().map((date) => <Pressable key={date} testID={`meal-tab-${date}`} onPress={() => setActiveDate(date)} accessibilityRole="tab" accessibilityState={{ selected: date === activeDate }} style={[styles.dayTab, date === activeDate && styles.dayTabSelected]}>
        <Text style={[styles.dayTabText, date === activeDate && styles.selectedText]}>{weekdays[dayOfWeekOf(date) - 1].replace('Thứ ', 'T').replace('Chủ nhật', 'CN')} {date.slice(8, 10)}/{date.slice(5, 7)}</Text>
      </Pressable>)}
    </ScrollView>
    <View style={styles.mealTimeRow}>
      {MEAL_LABELS.map((meal) => <View key={meal.key} style={styles.mealTimeField}>
        <Text style={styles.mealTimeLabel}>{meal.label}</Text>
        <TextInput testID={`meal-${meal.key}`} value={times[meal.key]} onChangeText={(value) => onChange(activeDate, { ...times, [meal.key]: value })} maxLength={5} keyboardType="numbers-and-punctuation" placeholder="HH:mm" placeholderTextColor={colors.textSecondary} style={styles.timeInput} accessibilityLabel={`Giờ ${meal.label.toLowerCase()}`} />
      </View>)}
    </View>
    <Pressable testID="apply-meal-times-all" onPress={() => onApplyAll(activeDate)} accessibilityRole="button" style={styles.copyButton}>
      <Ionicons name="copy-outline" size={17} color={colors.primary} />
      <Text style={styles.copyText}>Áp dụng giờ này cho tất cả ngày</Text>
    </Pressable>
  </View>;
}

const styles = {
  mealTimeBlock: { gap: 8, marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderColor: colors.border } as const,
  mealTimeTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  mealTimeRow: { flexDirection: 'row', gap: 8 } as const,
  mealTimeField: { flex: 1, gap: 4 } as const,
  mealTimeLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' } as const,
  tabs: { gap: 8, paddingBottom: 4, alignItems: 'center' } as const,
  dayTab: { minWidth: 66, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised } as const,
  dayTabSelected: { backgroundColor: colors.primary, borderColor: colors.primary } as const,
  dayTabText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800' } as const,
  selectedText: { color: colors.textInverse } as const,
  timeInput: { flex: 1, minHeight: 42, borderRadius: 8, backgroundColor: colors.surface, color: colors.textPrimary, textAlign: 'center', fontWeight: '700' } as const,
  copyButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderColor: colors.primary, borderRadius: 10, backgroundColor: colors.primarySoft } as const,
  copyText: { color: colors.primary, fontSize: 12, fontWeight: '800' } as const,
};
