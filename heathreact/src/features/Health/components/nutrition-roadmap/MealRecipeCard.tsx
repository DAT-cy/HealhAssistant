import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { MealRecipe } from '@/api/services/nutrition-roadmap.service';

interface Props {
  recipe: MealRecipe;
  caloriesKcal?: number | null;
  proteinG?: number | null;
  carbohydratesG?: number | null;
  fatG?: number | null;
}

/** Công thức một món (UC-NR-08): khẩu phần, nguyên liệu + định lượng, sơ chế, các bước, dinh dưỡng, lưu ý. */
export default function MealRecipeCard({ recipe, caloriesKcal, proteinG, carbohydratesG, fatG }: Props) {
  if (!recipe.available) {
    return (
      <View style={styles.unavailable}>
        <Ionicons name="information-circle-outline" size={15} color={colors.textSecondary} />
        <Text style={styles.unavailableText}>Công thức chi tiết của món này chưa có trong dữ liệu. Bạn có thể hỏi AI tư vấn dinh dưỡng để được gợi ý công thức và cách chế biến nhé.</Text>
        {caloriesKcal != null || proteinG != null || carbohydratesG != null || fatG != null ? (
          <View style={styles.macroRow}>
            {caloriesKcal != null ? <Macro label="Calo" value={`${Math.round(caloriesKcal)}`} unit="kcal" tone={colors.primary} /> : null}
            {proteinG != null ? <Macro label="Đạm" value={`${Math.round(proteinG)}`} unit="g" tone={colors.aiAccent} /> : null}
            {carbohydratesG != null ? <Macro label="Carb" value={`${Math.round(carbohydratesG)}`} unit="g" tone={colors.warning} /> : null}
            {fatG != null ? <Macro label="Béo" value={`${Math.round(fatG)}`} unit="g" tone={colors.info} /> : null}
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.wrap}>
      <View style={styles.dishRow}>
        <Text style={styles.dish}>{recipe.dishName}</Text>
        {recipe.aiGenerated ? (
          <View style={styles.aiBadge}>
            <Ionicons name="sparkles-outline" size={11} color={colors.aiAccent} />
            <Text style={styles.aiBadgeText}>AI soạn</Text>
          </View>
        ) : null}
      </View>
      {recipe.aiGenerated ? (
        <Text style={styles.aiNote}>Công thức do AI soạn vì kho tài liệu chưa có cách chế biến món này – chỉ để tham khảo, không thay thế chuyên gia dinh dưỡng.</Text>
      ) : null}
      <View style={styles.metaRow}>
        {recipe.servings ? <Meta icon="people-outline" text={`${recipe.servings} khẩu phần`} /> : null}
        {recipe.prepMinutes ? <Meta icon="cut-outline" text={`Sơ chế ${recipe.prepMinutes}'`} /> : null}
        {recipe.cookMinutes ? <Meta icon="flame-outline" text={`Nấu ${recipe.cookMinutes}'`} /> : null}
      </View>
      {caloriesKcal != null || proteinG != null ? (
        <View style={styles.macroRow}>
          {caloriesKcal != null ? <Macro label="Calo" value={`${Math.round(caloriesKcal)}`} unit="kcal" tone={colors.primary} /> : null}
          {proteinG != null ? <Macro label="Đạm" value={`${Math.round(proteinG)}`} unit="g" tone={colors.aiAccent} /> : null}
          {carbohydratesG != null ? <Macro label="Carb" value={`${Math.round(carbohydratesG)}`} unit="g" tone={colors.warning} /> : null}
          {fatG != null ? <Macro label="Béo" value={`${Math.round(fatG)}`} unit="g" tone={colors.info} /> : null}
        </View>
      ) : null}
      {recipe.cookingMethod ? <Text style={styles.method}>{recipe.cookingMethod}</Text> : null}
      {recipe.ingredients.length ? (
        <View style={styles.block}>
          <Text style={styles.blockLabel}>NGUYÊN LIỆU</Text>
          {recipe.ingredients.map((item, index) => (
            <View key={`${item.name}-${index}`} style={styles.ingredientRow}>
              <Text style={styles.ingredientName}>{item.name}</Text>
              <Text style={styles.ingredientAmount}>{item.amount}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {recipe.steps.length ? (
        <View style={styles.block}>
          <Text style={styles.blockLabel}>CÁCH LÀM</Text>
          {recipe.steps.map((step, index) => (
            <View key={`step-${index}`} style={styles.stepRow}>
              <View style={styles.stepIndex}><Text style={styles.stepIndexText}>{index + 1}</Text></View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {recipe.healthyTips.length ? (
        <View style={[styles.block, styles.tipBlock]}>
          <Text style={[styles.blockLabel, { color: colors.success }]}>LƯU Ý</Text>
          {recipe.healthyTips.map((tip, index) => (
            <Text key={`tip-${index}`} style={styles.tipText}>• {tip}</Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Meta({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.metaChip}>
      <Ionicons name={icon} size={11} color={colors.textSecondary} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

function Macro({ label, value, unit, tone }: { label: string; value: string; unit: string; tone: string }) {
  return (
    <View style={[styles.macro, { backgroundColor: colors.surfaceRaised }]}>
      <Text style={[styles.macroValue, { color: tone }]}>{value}<Text style={styles.macroUnit}>{unit}</Text></Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  dishRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dish: { flex: 1, ...typography.heading3, color: colors.textPrimary },
  aiBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: colors.aiAccent + '33' },
  aiBadgeText: { ...typography.micro, color: colors.aiAccent, fontWeight: '800' },
  aiNote: { ...typography.micro, color: colors.textSecondary, lineHeight: 15 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised },
  metaText: { ...typography.micro, color: colors.textSecondary },
  macroRow: { flexDirection: 'row', gap: 6 },
  macro: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.md },
  macroValue: { ...typography.label, fontWeight: '800' },
  macroUnit: { ...typography.micro, fontWeight: '400' },
  macroLabel: { ...typography.micro, color: colors.textSecondary, marginTop: 2 },
  method: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  block: { gap: 6, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised },
  blockLabel: { ...typography.overline, color: colors.primary },
  ingredientRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  ingredientName: { ...typography.caption, color: colors.textPrimary, flex: 1 },
  ingredientAmount: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  stepRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  stepIndex: { width: 20, height: 20, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  stepIndexText: { ...typography.micro, color: colors.primary, fontWeight: '800' },
  stepText: { flex: 1, ...typography.caption, color: colors.textPrimary, lineHeight: 18 },
  tipBlock: { backgroundColor: colors.successSoft },
  tipText: { ...typography.caption, color: colors.textPrimary, lineHeight: 18 },
  unavailable: { flexDirection: 'row', gap: 8, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised },
  unavailableText: { flex: 1, ...typography.caption, color: colors.textSecondary, lineHeight: 18 },});
