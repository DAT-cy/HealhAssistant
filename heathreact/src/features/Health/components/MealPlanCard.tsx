import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from '@/components/ui/Pressable';
import type { RoadmapDayDetail } from '@/api/services/coach.service';
import { colors, radius, typography } from '@/theme/tokens';
import WorkoutAiChatModal from './WorkoutAiChatModal';

interface Props {
  meal: RoadmapDayDetail;
  /** Được chọn món (lộ trình đã duyệt và bữa có ngày cụ thể). */
  canSelect?: boolean;
  /** Món đang được gửi lên server (hiện vòng xoay ở đúng dòng đó). */
  selectingOption?: string | null;
  /** Chọn một món gợi ý cho bữa ăn. */
  onSelect?: (option: string) => void;
  /** Ngày dùng khi không có date của bữa (màn hôm nay). */
  fallbackDate?: string;
}

function shortTime(value: string | null | undefined) {
  return value ? value.slice(0, 5) : '--:--';
}

/**
 * Thẻ chi tiết một bữa ăn – dùng chung cho màn Hôm nay và Chi tiết lộ trình:
 * món đã chọn kèm 4 chỉ số, thực đơn, các món đề xuất (chọn được thì lưu luôn),
 * lưu ý ăn uống và nút hỏi AI về bữa này. Mặc định ẩn, bấm mũi tên để mở.
 */
export default function MealPlanCard({ meal, canSelect = false, selectingOption = null, onSelect, fallbackDate }: Props) {
  const [open, setOpen] = useState(false);
  // Món đã chọn thì thu danh sách gợi ý lại, chỉ mở khi bấm "Đổi món khác".
  const [changing, setChanging] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const selected = meal.selectedMeal
    ? meal.mealOptions?.find((option) => option.name.toLowerCase() === meal.selectedMeal!.toLowerCase()) ?? null
    : null;
  const macros = [
    { label: 'Calo', value: selected?.caloriesKcal != null ? `${Math.round(selected.caloriesKcal)}` : '--', unit: 'kcal', tone: colors.primary },
    { label: 'Đạm', value: selected?.proteinG != null ? `${Math.round(selected.proteinG)}` : '--', unit: 'g', tone: colors.aiAccent },
    { label: 'Carb', value: selected?.carbG != null ? `${Math.round(selected.carbG)}` : '--', unit: 'g', tone: colors.warning },
    { label: 'Béo', value: selected?.fatG != null ? `${Math.round(selected.fatG)}` : '--', unit: 'g', tone: colors.info },
  ];
  const date = meal.date ?? fallbackDate ?? null;

  return <View style={styles.mealCard}>
    <View style={styles.mealHeader}>
      <View style={styles.mealIconWrap}><Ionicons name="restaurant-outline" size={16} color={colors.primary} /></View>
      <Text style={styles.mealTitle} numberOfLines={open ? 2 : 1}>{meal.sessionName}</Text>
      <View style={styles.mealTimeChip}><Text style={styles.mealTimeChipText}>{shortTime(meal.startTime)}</Text></View>
      <Pressable
        onPress={() => setOpen((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${open ? 'Ẩn' : 'Hiện'} chi tiết ${meal.sessionName}`}
        style={({ pressed }) => [styles.mealToggle, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
      </Pressable>
    </View>

    {open ? <>
      {meal.focus ? <Text style={styles.mealFocus} numberOfLines={2}>{meal.focus}</Text> : null}

      {selected ? <View style={styles.mealSelectedBox}>
        <View style={styles.mealSelectedHeader}>
          <Ionicons name="checkmark-circle" size={15} color={colors.success} />
          <Text style={styles.mealSelectedLabel}>Món đã chọn</Text>
        </View>
        <Text style={styles.mealSelectedName}>{selected.name}</Text>
        <View style={styles.mealMacroRow}>
          {macros.map((macro) => <View key={macro.label} style={styles.mealMacro}>
            <Text style={[styles.mealMacroValue, { color: macro.tone }]}>{macro.value}<Text style={styles.mealMacroUnit}>{macro.unit}</Text></Text>
            <Text style={styles.mealMacroLabel}>{macro.label}</Text>
          </View>)}
        </View>
      </View> : null}

      {meal.meals?.length ? <View style={styles.mealBlock}>
        <Text style={styles.mealBlockTitle}>Thực đơn</Text>
        {meal.meals.map((menu, menuIndex) => <View key={menuIndex} style={styles.mealDishRow}>
          <View style={styles.mealDishDot} />
          <Text style={styles.mealLineText}>{menu}</Text>
        </View>)}
      </View> : null}

      {selected && !changing && canSelect ? <Pressable
        onPress={() => setChanging(true)}
        accessibilityRole="button"
        accessibilityLabel={`Đổi món khác cho ${meal.sessionName}`}
        style={({ pressed }) => [styles.mealChangeLink, pressed && { opacity: 0.75 }]}
      >
        <Ionicons name="swap-horizontal" size={14} color={colors.primary} />
        <Text style={styles.mealChangeText}>Đổi món khác</Text>
      </Pressable> : null}

      {meal.mealOptions?.length && (!selected || changing) ? <View style={styles.mealOptionList}>
        <Text style={styles.mealOptionListLabel}>{selected ? 'Món đề xuất khác' : `Món đề xuất (${meal.mealOptions.length})`}</Text>
        {meal.mealOptions.map((option, optionIndex) => {
          const isSelected = Boolean(selected && selected.name.toLowerCase() === option.name.toLowerCase());
          const canPick = canSelect && date != null;
          const picking = selectingOption === option.name;
          const meta = [
            option.caloriesKcal != null ? `${Math.round(option.caloriesKcal)} kcal` : null,
            option.proteinG != null ? `Đạm ${Math.round(option.proteinG)}g` : null,
            option.carbG != null ? `Carb ${Math.round(option.carbG)}g` : null,
            option.fatG != null ? `Béo ${Math.round(option.fatG)}g` : null,
          ].filter(Boolean).join(' · ');
          const body = <>
            <View style={[styles.mealOptionPick, isSelected && styles.mealOptionPickSelected]}>
              {isSelected
                ? <Ionicons name="checkmark" size={12} color={colors.textInverse} />
                : <Text style={styles.mealOptionPickIndex}>{optionIndex + 1}</Text>}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.mealOptionName}>{option.name}</Text>
              {option.reason ? <Text style={styles.mealOptionReason}>{option.reason}</Text> : null}
              {meta ? <Text style={styles.mealOptionMacro}>{meta}</Text> : null}
            </View>
            {picking
              ? <ActivityIndicator size="small" color={colors.primary} />
              : canPick && !isSelected ? <Ionicons name="add-circle-outline" size={18} color={colors.primary} /> : null}
          </>;
          return canPick && !isSelected
            ? <Pressable
              key={optionIndex}
              onPress={() => { onSelect?.(option.name); setChanging(false); }}
              disabled={selectingOption !== null}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected, disabled: selectingOption !== null }}
              accessibilityLabel={`Chọn món ${option.name} cho ${meal.sessionName}`}
              style={({ pressed }) => [styles.mealOption, pressed && { opacity: 0.8 }]}
            >
              {body}
            </Pressable>
            : <View key={optionIndex} style={[styles.mealOption, isSelected && styles.mealOptionSelected]}>{body}</View>;
        })}
        {!canSelect ? <Text style={styles.mealOptionHint}>Lộ trình được duyệt xong mới chọn được món.</Text> : null}
      </View> : null}

      {meal.mealTips?.length ? <View style={styles.mealTipsBox}>
        <Text style={styles.mealTipsTitle}>Lưu ý khi ăn</Text>
        {meal.mealTips.map((tip, tipIndex) => <Text key={tipIndex} style={styles.mealLineTip}>• {tip}</Text>)}
      </View> : null}

      {meal.guidance ? <View style={styles.mealGuidance}>
        <Ionicons name="bulb-outline" size={13} color={colors.info} />
        <Text style={styles.mealGuidanceText}>{meal.guidance}</Text>
      </View> : null}

      <Pressable
        onPress={() => setAiOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Hỏi AI về ${meal.sessionName}`}
        style={({ pressed }) => [styles.mealAiButton, pressed && { opacity: 0.8 }]}
      >
        <View style={styles.mealAiIcon}><Ionicons name="sparkles" size={13} color={colors.aiAccent} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.mealAiTitle}>Hỏi AI về bữa này</Text>
          <Text style={styles.mealAiSubtitle} numberOfLines={1}>{selected ? `Đang chọn: ${selected.name}` : 'AI đọc cả món gợi ý, ngày và hồ sơ của bạn'}</Text>
        </View>
        <Ionicons name="chevron-forward" size={14} color={colors.aiAccent} />
      </Pressable>
    </> : null}

    <WorkoutAiChatModal
      visible={aiOpen}
      onClose={() => setAiOpen(false)}
      context={[
        `Ngày ${date ?? 'trong tuần'}`,
        meal.sessionName,
        meal.selectedMeal ? `Món đang chọn: ${meal.selectedMeal}` : 'Chưa chọn món',
        ...(meal.mealOptions ?? []).map((option) => `${option.name}${option.caloriesKcal ? ` (${Math.round(option.caloriesKcal)} kcal)` : ''}`),
      ]}
      title="Trợ lý dinh dưỡng AI"
      subtitle={`${meal.sessionName} · ${shortTime(meal.startTime)}`}
      promptPrefix={`Tôi đang hỏi về bữa "${meal.sessionName}" ngày ${date ?? 'trong tuần'} trong lộ trình tập luyện. Thực đơn: ${(meal.meals ?? []).join('; ') || 'chưa có'}. Món gợi ý: ${(meal.mealOptions ?? []).map((option) => option.name).join(', ') || 'chưa có'}${meal.selectedMeal ? `. Món tôi đã chọn: ${meal.selectedMeal}` : ''}. Hãy tư vấn dinh dưỡng cho bữa này dựa trên hồ sơ của tôi.`}
      quickPrompts={[
        'Bữa này bao nhiêu calo, đạm, carb, béo?',
        'Món này có hợp với mục tiêu của tôi không?',
        'Tôi nên chọn món nào trong các gợi ý?',
        'Tôi có thể thay nguyên liệu gì?',
        'Nên ăn trước hay sau buổi tập?',
      ]}
      placeholder="Hỏi về món, khẩu phần, calo của bữa này…"
    />
  </View>;
}

const styles = {
  mealCard: { gap: 10, padding: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const,
  mealHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 } as const,
  mealIconWrap: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: colors.primarySoft } as const,
  mealTitle: { flex: 1, ...typography.heading3, color: colors.textPrimary } as const,
  mealTimeChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised } as const,
  mealTimeChipText: { color: colors.textSecondary, fontSize: 10, fontWeight: '800' } as const,
  mealToggle: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.surfaceRaised } as const,
  mealFocus: { ...typography.caption, color: colors.textSecondary, fontStyle: 'italic', lineHeight: 17 } as const,
  mealSelectedBox: { gap: 6, padding: 10, borderRadius: radius.md, backgroundColor: colors.successSoft } as const,
  mealSelectedHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 } as const,
  mealSelectedLabel: { ...typography.overline, color: colors.success } as const,
  mealSelectedName: { ...typography.bodyMedium, color: colors.textPrimary, fontWeight: '700' } as const,
  mealMacroRow: { flexDirection: 'row', gap: 6, marginTop: 2 } as const,
  mealMacro: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.surface } as const,
  mealMacroValue: { fontSize: 12, fontWeight: '800' } as const,
  mealMacroUnit: { fontSize: 9, fontWeight: '400' } as const,
  mealMacroLabel: { ...typography.micro, color: colors.textSecondary, marginTop: 1 } as const,
  mealBlock: { gap: 4 } as const,
  mealBlockTitle: { ...typography.overline, color: colors.success } as const,
  mealDishRow: { flexDirection: 'row', alignItems: 'center', gap: 6 } as const,
  mealDishDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.success } as const,
  mealLineText: { flex: 1, ...typography.caption, color: colors.textPrimary, lineHeight: 17 } as const,
  mealLineTip: { ...typography.caption, color: colors.textSecondary, lineHeight: 17 } as const,
  mealChangeLink: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start' } as const,
  mealChangeText: { ...typography.caption, color: colors.primary, fontWeight: '700' } as const,
  mealOptionList: { gap: 6 } as const,
  mealOptionListLabel: { ...typography.overline, color: colors.textSecondary } as const,
  mealOption: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 9, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const,
  mealOptionSelected: { borderColor: colors.success, backgroundColor: '#F5FBF7' } as const,
  mealOptionPick: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border } as const,
  mealOptionPickSelected: { backgroundColor: colors.success, borderColor: colors.success } as const,
  mealOptionPickIndex: { color: colors.textSecondary, fontSize: 10, fontWeight: '800' } as const,
  mealOptionHint: { ...typography.micro, color: colors.textTertiary, fontStyle: 'italic' } as const,
  mealOptionName: { ...typography.captionBold, color: colors.textPrimary } as const,
  mealOptionReason: { marginTop: 1, ...typography.caption, color: colors.textSecondary, lineHeight: 16 } as const,
  mealOptionMacro: { marginTop: 2, ...typography.micro, color: colors.success } as const,
  mealTipsBox: { gap: 3, padding: 9, borderRadius: radius.md, backgroundColor: colors.surfaceRaised } as const,
  mealTipsTitle: { ...typography.overline, color: colors.info } as const,
  mealGuidance: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, padding: 9, borderRadius: radius.md, backgroundColor: colors.infoSoft } as const,
  mealGuidanceText: { flex: 1, ...typography.caption, color: colors.textPrimary, lineHeight: 17 } as const,
  mealAiButton: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 9, borderRadius: radius.md, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: colors.aiAccent + '33' } as const,
  mealAiIcon: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: colors.surface } as const,
  mealAiTitle: { ...typography.overline, color: colors.aiAccent } as const,
  mealAiSubtitle: { ...typography.micro, color: colors.textSecondary, marginTop: 1, fontWeight: '500' } as const,
};
