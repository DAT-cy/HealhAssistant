import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from '@/components/ui/Pressable';
import { colors } from '@/theme/tokens';
import { dayOfWeekOf, defaultMealTimes, mealTimeError, MEAL_LABELS, weekdays } from './roadmapWizard.utils';
import type { MealTimes } from './roadmapWizard.utils';

interface Props {
  dates: string[];
  mealTimes: Record<string, MealTimes>;
  onChange: (date: string, times: MealTimes) => void;
  onApplyAll: (date: string) => void;
}

/** Chọn giờ sáng/trưa/tối cho từng ngày ăn (xếp chồng theo ngày); có nút áp dụng giờ của một ngày cho mọi ngày. */
export default function MealTimeEditor({ dates, mealTimes, onChange, onApplyAll }: Props) {
  const sortedDates = dates.slice().sort();
  return <View style={styles.mealTimeBlock}>
    <Text style={styles.mealTimeTitle}>Giờ bữa ăn</Text>
    {sortedDates.map((date) => {
      const times = mealTimes[date] ?? defaultMealTimes();
      const error = mealTimeError(times);
      return <View key={date} style={styles.dayBlock}>
        <View style={styles.dayHeader}>
          <Text style={styles.dayLabel}>{weekdays[dayOfWeekOf(date) - 1]} {date.slice(8, 10)}/{date.slice(5, 7)}</Text>
          {sortedDates.length > 1 ? <Pressable testID={`apply-meal-times-${date}`} onPress={() => onApplyAll(date)} accessibilityRole="button" accessibilityLabel="Áp dụng giờ ngày này cho tất cả ngày" style={styles.copyButton}>
            <Ionicons name="copy-outline" size={15} color={colors.primary} />
            <Text style={styles.copyText}>Áp dụng cho tất cả</Text>
          </Pressable> : null}
        </View>
        <View style={styles.mealTimeRow}>
          {MEAL_LABELS.map((meal) => <View key={meal.key} style={styles.mealTimeField}>
            <Text style={styles.mealTimeLabel}>{meal.label}</Text>
            <TextInput testID={`meal-${date}-${meal.key}`} value={times[meal.key]} onChangeText={(value) => onChange(date, { ...times, [meal.key]: value })} maxLength={5} keyboardType="numbers-and-punctuation" placeholder="HH:mm" placeholderTextColor={colors.textSecondary} style={styles.timeInput} accessibilityLabel={`Giờ ${meal.label.toLowerCase()} ngày ${date.slice(8, 10)}/${date.slice(5, 7)}`} />
          </View>)}
        </View>
        {error ? <Text testID={`meal-time-error-${date}`} style={styles.mealTimeError}>{error}</Text> : null}
      </View>;
    })}
  </View>;
}

const styles = {
  mealTimeBlock: { gap: 10, marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderColor: colors.border } as const,
  mealTimeTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  dayBlock: { gap: 6 } as const,
  dayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 } as const,
  dayLabel: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' } as const,
  mealTimeRow: { flexDirection: 'row', gap: 8 } as const,
  mealTimeField: { flex: 1, gap: 4 } as const,
  mealTimeLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' } as const,
  timeInput: { flex: 1, minHeight: 42, borderRadius: 8, backgroundColor: colors.surface, color: colors.textPrimary, textAlign: 'center', fontWeight: '700' } as const,
  copyButton: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 10, borderWidth: 1, borderColor: colors.primary, borderRadius: 8, backgroundColor: colors.primarySoft } as const,
  copyText: { color: colors.primary, fontSize: 11, fontWeight: '800' } as const,
  mealTimeError: { color: colors.error, fontSize: 11, fontWeight: '700' } as const,
};
