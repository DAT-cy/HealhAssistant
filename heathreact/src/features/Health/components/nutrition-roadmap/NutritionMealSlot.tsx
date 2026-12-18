import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Badge from '@/components/ui/Badge';
import AppButton from '@/components/ui/AppButton';
import AppModal from '@/components/ui/AppModal';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import MealRecipeCard from './MealRecipeCard';
import NutritionAiChatModal from './NutritionAiChatModal';
import {
  MEAL_LABELS,
  MEAL_STATUS_LABELS,
  type DayMeal,
  type DayOption,
  type MealStatus,
} from '@/api/services/nutrition-roadmap.service';

const STATUS_TONE: Record<MealStatus, 'success' | 'warning' | 'primary' | 'neutral'> = {
  COMPLETED: 'success',
  SKIPPED: 'warning',
  SELECTED: 'primary',
  PENDING: 'neutral',
};

const MEAL_ICON: Record<DayMeal['mealType'], keyof typeof Ionicons.glyphMap> = {
  BREAKFAST: 'sunny-outline',
  LUNCH: 'partly-sunny-outline',
  DINNER: 'moon-outline',
};

interface Props {
  meal: DayMeal;
  /** Ngày đang thao tác được (hôm nay, trong thời gian lộ trình). */
  editable: boolean;
  busy?: boolean;
  /** Ngày của lộ trình (dùng cho bong bóng AI). */
  dayIndex: number;
  date: string;
  onSelect: (optionId: number) => void;
  onComplete: () => void;
  onSkip: () => void;
}

/** Một slot bữa ăn (UC-NR-07): chỉ hiện món của đúng slot, chọn món → xem công thức → hoàn thành/bỏ qua. */
export default function NutritionMealSlot({ meal, editable, busy, dayIndex, date, onSelect, onComplete, onSkip }: Props) {
  const [expandedOption, setExpandedOption] = useState<number | null>(null);
  const [pendingOption, setPendingOption] = useState<DayOption | null>(null);
  const [changing, setChanging] = useState(false);
  // Món đã chọn vẫn phải xem được chi tiết/công thức, kể cả khi danh sách món đề xuất đã thu lại.
  const [detailOpen, setDetailOpen] = useState(true);
  const [aiTarget, setAiTarget] = useState<DayOption | null | undefined>(undefined);
  const selected = meal.options.find((option) => option.id === meal.selectedOptionId) ?? null;
  const canAct = editable && meal.status !== 'COMPLETED' && meal.status !== 'SKIPPED';
  const openAi = (option: DayOption | null) => setAiTarget(option);
  // Lộ trình nháp: vẫn hiện đủ món + calo/đạm/carb/béo để xem trước, chỉ khoá thao tác chọn.
  const showOptions = (!selected || changing) && meal.status !== 'COMPLETED' && meal.status !== 'SKIPPED';
  const confirmSelect = () => {
    if (!pendingOption) return;
    onSelect(pendingOption.id);
    setPendingOption(null);
    setChanging(false);
    setExpandedOption(null);
    setDetailOpen(true);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconWrap}>
          <Ionicons name={MEAL_ICON[meal.mealType]} size={16} color={colors.primary} />
        </View>
        <Text style={styles.title}>{MEAL_LABELS[meal.mealType]}</Text>
        <Badge label={MEAL_STATUS_LABELS[meal.status]} tone={STATUS_TONE[meal.status]} compact />
      </View>

      {selected ? (
        <View style={styles.selectedBox}>
          <View style={styles.selectedHeader}>
            <Ionicons name="checkmark-circle" size={15} color={colors.success} />
            <Text style={styles.selectedLabel}>Món đã chọn</Text>
          </View>
          <Text style={styles.selectedName}>{selected.name}</Text>
          <View style={styles.macroRow}>
            <Macro label="Calo" value={selected.caloriesKcal != null ? `${Math.round(selected.caloriesKcal)} kcal` : '--'} tone={colors.primary} />
            <Macro label="Đạm" value={selected.proteinG != null ? `${Math.round(selected.proteinG)} g` : '--'} tone={colors.aiAccent} />
            <Macro label="Carb" value={selected.carbohydratesG != null ? `${Math.round(selected.carbohydratesG)} g` : '--'} tone={colors.warning} />
            <Macro label="Béo" value={selected.fatG != null ? `${Math.round(selected.fatG)} g` : '--'} tone={colors.info} />
          </View>
          <Pressable
            onPress={() => setDetailOpen((value) => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded: detailOpen }}
            accessibilityLabel={`Xem chi tiết ${selected.name}`}
            style={({ pressed }) => [styles.detailToggle, pressed && styles.pressed]}
          >
            <Ionicons name="restaurant-outline" size={14} color={colors.primary} />
            <Text style={styles.detailToggleText}>{detailOpen ? 'Ẩn chi tiết món' : 'Xem chi tiết món'}</Text>
            <Ionicons name={detailOpen ? 'chevron-up' : 'chevron-down'} size={15} color={colors.primary} />
          </Pressable>
          {detailOpen ? (
            <View style={styles.detailBody}>
              {selected.description ? <Text style={styles.selectedDesc}>{selected.description}</Text> : null}
              <MealRecipeCard recipe={selected.recipe} caloriesKcal={selected.caloriesKcal} proteinG={selected.proteinG} carbohydratesG={selected.carbohydratesG} fatG={selected.fatG} />
              <Pressable
                onPress={() => openAi(selected)}
                accessibilityRole="button"
                accessibilityLabel={`Hỏi AI về ${selected.name}`}
                style={({ pressed }) => [styles.askOptionLink, pressed && styles.pressed]}
              >
                <Ionicons name="sparkles-outline" size={14} color={colors.aiAccent} />
                <Text style={styles.askOptionText} numberOfLines={1}>Hỏi AI về {selected.name}</Text>
              </Pressable>
            </View>
          ) : null}
          {canAct && !changing ? (
            <Pressable onPress={() => setChanging(true)} accessibilityRole="button" style={({ pressed }) => [styles.changeLink, pressed && styles.pressed]}>
              <Ionicons name="swap-horizontal" size={14} color={colors.primary} />
              <Text style={styles.changeText}>Đổi món khác</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <Text style={styles.hint}>Chọn một món đề xuất cho đúng bữa này. Món chưa chọn không được tính là đã ăn.</Text>
      )}

      {showOptions ? (
        <View style={styles.optionList}>
          <Text style={styles.optionListLabel}>{selected ? 'Món đề xuất khác' : `Món đề xuất (${meal.options.length})`}</Text>
          {meal.options.map((option) => {
            const isSelected = option.id === meal.selectedOptionId;
            const expanded = expandedOption === option.id;
            return (
              <View key={option.id} style={[styles.optionCard, isSelected && styles.optionCardSelected]}>
                <View style={styles.optionHeader}>
                  <Pressable
                    onPress={() => setPendingOption(option)}
                    disabled={busy || !editable}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected, disabled: busy || !editable }}
                    accessibilityLabel={`Chọn món ${option.name}`}
                    style={({ pressed }) => [styles.optionPick, pressed && styles.pressed]}
                  >
                    <Ionicons name={isSelected ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={isSelected ? colors.success : colors.textTertiary} />
                  </Pressable>
                  <View style={styles.optionCopy}>
                    <Text style={styles.optionName}>{option.name}</Text>
                    <Text style={styles.optionMeta} numberOfLines={1}>
                      {option.caloriesKcal != null ? `${Math.round(option.caloriesKcal)} kcal` : 'Chưa có dinh dưỡng'}
                      {option.proteinG != null ? ` · Đạm ${Math.round(option.proteinG)}g` : ''}
                      {option.carbohydratesG != null ? ` · Carb ${Math.round(option.carbohydratesG)}g` : ''}
                      {option.fatG != null ? ` · Béo ${Math.round(option.fatG)}g` : ''}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setExpandedOption(expanded ? null : option.id)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    accessibilityLabel={`Xem công thức ${option.name}`}
                    style={({ pressed }) => [styles.optionExpand, pressed && styles.pressed]}
                  >
                    <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textTertiary} />
                  </Pressable>
                </View>
                {expanded ? (
                  <View style={styles.optionBody}>
                    {option.description ? <Text style={styles.optionDesc}>{option.description}</Text> : null}
                    <MealRecipeCard recipe={option.recipe} caloriesKcal={option.caloriesKcal} proteinG={option.proteinG} carbohydratesG={option.carbohydratesG} fatG={option.fatG} />
                    <Pressable
                      onPress={() => openAi(option)}
                      accessibilityRole="button"
                      accessibilityLabel={`Hỏi AI về ${option.name}`}
                      style={({ pressed }) => [styles.askOptionLink, pressed && styles.pressed]}
                    >
                      <Ionicons name="sparkles-outline" size={14} color={colors.aiAccent} />
                      <Text style={styles.askOptionText} numberOfLines={1}>Hỏi AI về {option.name}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setPendingOption(option)}
                      disabled={busy || !editable}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: busy || !editable }}
                      style={({ pressed }) => [styles.selectButton, isSelected && styles.selectButtonDone, pressed && styles.pressed, !editable && styles.disabled]}
                    >
                      <Ionicons name={isSelected ? 'checkmark' : 'add'} size={15} color={isSelected ? colors.success : colors.textInverse} />
                      <Text style={[styles.selectText, isSelected && { color: colors.success }]}>{isSelected ? 'Đang chọn món này' : editable ? 'Chọn món này' : 'Xác nhận lộ trình để chọn món'}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {canAct && meal.selectedOptionId ? (
        <View style={styles.actions}>
          <Pressable onPress={onComplete} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.primaryAction, pressed && styles.pressed, busy && styles.disabled]}>
            <Ionicons name="checkmark-done" size={16} color={colors.textInverse} />
            <Text style={styles.primaryActionText}>Hoàn thành bữa</Text>
          </Pressable>
          <Pressable onPress={onSkip} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed, busy && styles.disabled]}>
            <Text style={styles.secondaryActionText}>Bỏ qua</Text>
          </Pressable>
        </View>
      ) : null}

      {meal.status === 'COMPLETED' && meal.completedAt ? (
        <Text style={styles.finished}>Hoàn thành lúc {new Date(meal.completedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</Text>
      ) : null}
      {meal.status === 'SKIPPED' ? (
        <View style={styles.skippedBox}>
          <Ionicons name="close-circle-outline" size={14} color={colors.warning} />
          <Text style={styles.skippedText} numberOfLines={3}>
            Đã bỏ qua{meal.skippedReason ? `: ${meal.skippedReason}` : ''} · Không tính là hoàn thành.
          </Text>
        </View>
      ) : null}
      {meal.status !== 'COMPLETED' && !editable ? (
        <Text style={styles.lockedHint}>Chỉ xem: ngày này không còn thao tác được nữa.</Text>
      ) : null}

      <Pressable
        onPress={() => openAi(selected)}
        accessibilityRole="button"
        accessibilityLabel="Mở bong bóng AI hỏi về bữa này"
        style={({ pressed }) => [styles.askBubble, pressed && styles.pressed]}
      >
        <View style={styles.askBubbleIcon}>
          <Ionicons name="sparkles" size={15} color={colors.textInverse} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.askTitle}>Hỏi AI về bữa này</Text>
          <Text style={styles.askSubtitle} numberOfLines={1}>
            {selected ? `Đang chọn: ${selected.name}` : 'AI đọc cả 3 món, ngày và hồ sơ của bạn'}
          </Text>
        </View>
        <Ionicons name="chevron-up" size={16} color={colors.aiAccent} />
      </Pressable>

      <NutritionAiChatModal
        visible={aiTarget !== undefined}
        onClose={() => setAiTarget(undefined)}
        meal={meal}
        dayIndex={dayIndex}
        date={date}
        selectedOption={aiTarget ?? null}
      />

      <AppModal visible={pendingOption != null} transparent animationType="fade" onRequestClose={() => setPendingOption(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Ionicons name="restaurant-outline" size={18} color={colors.primary} />
              <Text style={styles.modalTitle}>Xác nhận chọn món</Text>
            </View>
            <Text style={styles.modalHint}>
              Bạn có xác nhận chọn món ăn cho bữa này không?
            </Text>
            {pendingOption ? (
              <View style={styles.modalDish}>
                <Text style={styles.modalDishName}>{pendingOption.name}</Text>
                <View style={styles.macroRow}>
                  <Macro label="Calo" value={pendingOption.caloriesKcal != null ? `${Math.round(pendingOption.caloriesKcal)} kcal` : '--'} tone={colors.primary} />
                  <Macro label="Đạm" value={pendingOption.proteinG != null ? `${Math.round(pendingOption.proteinG)} g` : '--'} tone={colors.aiAccent} />
                  <Macro label="Carb" value={pendingOption.carbohydratesG != null ? `${Math.round(pendingOption.carbohydratesG)} g` : '--'} tone={colors.warning} />
                  <Macro label="Béo" value={pendingOption.fatG != null ? `${Math.round(pendingOption.fatG)} g` : '--'} tone={colors.info} />
                </View>
              </View>
            ) : null}
            <View style={styles.modalActions}>
              <AppButton label="Hủy" variant="secondary" onPress={() => setPendingOption(null)} />
              <AppButton label="Xác nhận" icon="checkmark" loading={busy} onPress={confirmSelect} />
            </View>
          </View>
        </View>
      </AppModal>
    </View>
  );
}

function Macro({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <View style={styles.macro}>
      <Text style={[styles.macroValue, { color: tone }]}>{value}</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconWrap: { width: 30, height: 30, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  title: { ...typography.heading3, color: colors.textPrimary, flex: 1 },
  hint: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  selectedBox: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.successSoft },
  selectedHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  selectedLabel: { ...typography.overline, color: colors.success },
  selectedName: { ...typography.heading3, color: colors.textPrimary },
  selectedDesc: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  source: { ...typography.micro, color: colors.textTertiary },
  optionList: { gap: spacing.sm },
  optionListLabel: { ...typography.overline, color: colors.textSecondary },
  optionCard: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
  optionCardSelected: { borderColor: colors.primary },
  optionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  optionPick: { padding: 2 },
  optionExpand: { padding: 6 },
  optionCopy: { flex: 1, minWidth: 0 },
  optionName: { ...typography.bodyMedium, color: colors.textPrimary },
  optionMeta: { ...typography.micro, color: colors.textSecondary, marginTop: 2 },
  optionBody: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.sm },
  optionDesc: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  selectButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 42, borderRadius: radius.md, backgroundColor: colors.primary },
  selectButtonDone: { backgroundColor: colors.successSoft },
  selectText: { ...typography.label, color: colors.textInverse },
  actions: { flexDirection: 'row', gap: spacing.sm },
  primaryAction: { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 46, borderRadius: radius.md, backgroundColor: colors.primary },
  primaryActionText: { ...typography.label, color: colors.textInverse },
  secondaryAction: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 46, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  secondaryActionText: { ...typography.label, color: colors.textSecondary },
  finished: { ...typography.caption, color: colors.textSecondary },
  skippedBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.warningSoft },
  skippedText: { flex: 1, ...typography.caption, color: colors.textPrimary, lineHeight: 18 },
  lockedHint: { ...typography.micro, color: colors.textTertiary },
  askBubble: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: colors.aiAccent + '33' },
  askBubbleIcon: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.aiAccent },
  askTitle: { ...typography.overline, color: colors.aiAccent },
  askSubtitle: { ...typography.micro, color: colors.textSecondary, marginTop: 1 },
  askOptionLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  askOptionText: { ...typography.micro, color: colors.aiAccent, flex: 1 },
  macroRow: { flexDirection: 'row', gap: 6, marginTop: spacing.sm },
  macro: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  macroValue: { ...typography.label, fontWeight: '800' },
  macroLabel: { ...typography.micro, color: colors.textSecondary, marginTop: 2 },
  changeLink: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: spacing.sm, alignSelf: 'flex-start' },
  changeText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  detailToggle: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, alignSelf: 'flex-start' },
  detailToggleText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  detailBody: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  modalCard: { width: '100%', maxWidth: 420, borderRadius: radius.xl, backgroundColor: colors.surface, padding: spacing.lg, gap: spacing.sm },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modalTitle: { ...typography.heading3, color: colors.textPrimary },
  modalHint: { ...typography.body, color: colors.textSecondary, lineHeight: 20 },
  modalDish: { padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.primarySoft },
  modalDishName: { ...typography.bodyMedium, color: colors.textPrimary },
  modalActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.5 },
});
