import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';
import SoftCard from '@/components/ui/SoftCard';
import CircularProgress from '@/components/ui/CircularProgress';
import ProgressBar from '@/components/ui/ProgressBar';
import Screen from '@/components/ui/Screen';
import SectionHeader from '@/components/ui/SectionHeader';
import { nutritionService, type MealLogEntry } from '@/api/services/nutrition.service';
import { profileService } from '@/api/services/profile.service';
import { navigationService } from '@/routes';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { dailyCalorieTarget, summarizeMeals } from '@/features/Home/utils/healthMetrics';

const MEAL_SLOTS = [
  { type: 'BREAKFAST' as const, label: 'Buổi sáng', icon: 'sunny-outline' as const },
  { type: 'LUNCH' as const, label: 'Buổi trưa', icon: 'partly-sunny-outline' as const },
  { type: 'DINNER' as const, label: 'Buổi tối', icon: 'moon-outline' as const },
];

/**
 * Man hinh dinh duong - tab 2 cua bottom navigation.
 * Hien thi calo hang ngay, thanh phan dinh duong, phan bua an va nhat ky bua an.
 */
export default function NutritionPage() {
  const [entries, setEntries] = useState<MealLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    void nutritionService.listMine(now.toISOString().slice(0, 10))
      .then(setEntries)
      .catch(() => setError('Không thể tải nhật ký bữa ăn.'))
      .finally(() => setLoading(false));
  }, []);

  const { data: profile } = useQueryProfile();

  const macros = useMemo(() => summarizeMeals(entries), [entries]);
  const target = useMemo(() => dailyCalorieTarget(profile ?? null), [profile]);
  const consumed = Math.round(macros.calories);
  const remaining = target ? Math.max(0, target - consumed) : null;

  const byMeal = useMemo(() => {
    const map = new Map<string, MealLogEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.mealType) ?? [];
      list.push(entry);
      map.set(entry.mealType, list);
    }
    return map;
  }, [entries]);

  return (
    <Screen title="Dinh dưỡng" subtitle="Theo dõi các bữa ăn trong ngày" activeTab="Nutrition">
      {/* Calorie overview */}
      <SoftCard tone="primary" style={styles.calorieCard}>
        <View style={styles.calorieRow}>
          <CircularProgress
            value={target ? Math.min(100, (consumed / target) * 100) : 0}
            size={116}
            thickness={11}
            trackColor="rgba(255,255,255,0.22)"
            gradient={{ from: '#FFFFFF', to: '#F7DCE9' }}
          >
            <Text style={styles.calorieValue}>{consumed}</Text>
            <Text style={styles.calorieUnit}>kcal</Text>
          </CircularProgress>
          <View style={styles.calorieCopy}>
            <Text style={styles.calorieEyebrow}>HÔM NAY</Text>
            <Text style={styles.calorieTitle}>Đã tiêu thụ</Text>
            <Text style={styles.calorieHint}>
              {target ? `Mục tiêu ${target} kcal · còn ${remaining} kcal` : 'Cập nhật hồ sơ để tính mục tiêu calo.'}
            </Text>
            <View style={styles.calorieBadges}>
              <Badge label={`${macros.loggedMeals} bữa`} tone="primary" />
            </View>
          </View>
        </View>
      </SoftCard>

      {/* Macros */}
      <SectionHeader title="Thành phần dinh dưỡng" />
      <Card>
        <MacroRow label="Protein" value={macros.protein} unit="g" color={colors.primary} />
        <MacroRow label="Carbohydrate" value={macros.carbohydrates} unit="g" color={colors.aiAccent} />
        <MacroRow label="Fat" value={macros.fat} unit="g" color={colors.warning} />
      </Card>

      <Pressable
        onPress={() => navigationService.navigate('NutritionProfile')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
      >
        <View style={[styles.linkIcon, { backgroundColor: colors.aiAccentSoft }]}>
          <Ionicons name="person-circle-outline" size={18} color={colors.aiAccent} />
        </View>
        <View style={styles.linkCopy}>
          <Text style={styles.linkTitle}>Hồ sơ dinh dưỡng</Text>
          <Text style={styles.linkDetail}>Thông tin cơ thể, mục tiêu ăn uống và nhu cầu calo mỗi ngày</Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={colors.textTertiary} />
      </Pressable>

      <Pressable
        onPress={() => navigationService.navigate('NutritionRoadmaps')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
      >
        <View style={styles.linkIcon}>
          <Ionicons name="list-outline" size={18} color={colors.primary} />
        </View>
        <View style={styles.linkCopy}>
          <Text style={styles.linkTitle}>Lộ trình của tôi</Text>
          <Text style={styles.linkDetail}>Tạo lộ trình mới, xem lịch ăn theo ngày và báo cáo đánh giá</Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={colors.textTertiary} />
      </Pressable>

      <Pressable
        onPress={() => navigationService.navigate('Progress')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
      >
        <View style={[styles.linkIcon, { backgroundColor: colors.successSoft }]}>
          <Ionicons name="stats-chart-outline" size={18} color={colors.success} />
        </View>
        <View style={styles.linkCopy}>
          <Text style={styles.linkTitle}>Tiến độ cân nặng</Text>
          <Text style={styles.linkDetail}>Ghi số đo, xem xu hướng và lịch sử cân nặng</Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={colors.textTertiary} />
      </Pressable>

      {/* Meals breakdown */}
      <SectionHeader title="Bữa ăn hôm nay" />
      {MEAL_SLOTS.map((slot) => {
        const mealEntries = byMeal.get(slot.type) ?? [];
        return (
          <Card key={slot.type} padded={false}>
            <View style={styles.mealHeader}>
              <View style={styles.mealHeaderIcon}>
                <Ionicons name={slot.icon} size={16} color={colors.primary} />
              </View>
              <Text style={styles.mealHeaderTitle}>{slot.label}</Text>
              <Badge
                label={mealEntries.length ? `${mealEntries.length} món` : 'Chưa ghi nhận'}
                tone={mealEntries.length ? 'primary' : 'neutral'}
              />
            </View>
            {mealEntries.length ? mealEntries.map((entry) => <MealEntryRow key={entry.id} entry={entry} />) : (
              <Text style={styles.mealEmpty}>Chưa có bữa ăn nào được ghi nhận cho {slot.label.toLowerCase()}.</Text>
            )}
          </Card>
        );
      })}

      {/* Food diary */}
      <SectionHeader title="Nhật ký bữa ăn" subtitle={`${entries.length} lần ghi nhận`} />
      {loading ? <Card><Text style={styles.loadingText}>Đang tải nhật ký...</Text></Card> : null}
      {error ? <Card><Text style={styles.errorText}>{error}</Text></Card> : null}
      {!loading && !error && entries.length === 0 ? (
        <Card>
          <View style={styles.emptyBlock}>
            <View style={styles.emptyIcon}>
              <Ionicons name="nutrition-outline" size={22} color={colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Chưa có dữ liệu bữa ăn</Text>
            <Text style={styles.emptyText}>
              Sau khi phân tích ảnh và tiếp tục qua một ca ăn, nhận xét sẽ xuất hiện tại đây.
              Chưa có dữ liệu thành phần để tính calories hoặc macros.
            </Text>
          </View>
        </Card>
      ) : null}
      {entries.map((entry) => <MealDetailCard key={entry.id} entry={entry} />)}
    </Screen>
  );
}

function useQueryProfile() {
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof profileService.getMine>> | null>(null);
  useEffect(() => {
    let active = true;
    void profileService.getMine()
      .then((data) => { if (active) setProfile(data); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  return { data: profile };
}

function MacroRow({ label, value, unit, color }: { label: string; value: number; unit: string; color: string }) {
  const rounded = Math.round(value * 10) / 10;
  return (
    <View style={styles.macroRow}>
      <View style={styles.macroHeader}>
        <Text style={styles.macroLabel}>{label}</Text>
        <Text style={styles.macroValue}>{rounded}{unit}</Text>
      </View>
      <ProgressBar value={Math.min(100, (rounded / 150) * 100)} height={7} color={color} />
    </View>
  );
}

function MealEntryRow({ entry }: { entry: MealLogEntry }) {
  const estimate = entry.analysis?.nutritionEstimate;
  const calories = estimate?.available
    ? Math.round(((estimate.caloriesMin ?? 0) + (estimate.caloriesMax ?? 0)) / 2)
    : null;
  return (
    <View style={styles.entryRow}>
      {entry.photoUrl ? (
        <Image source={{ uri: entry.photoUrl }} accessibilityLabel={`Ảnh ${entry.dishName ?? 'món ăn'}`} resizeMode="cover" style={styles.entryThumb} />
      ) : (
        <View style={styles.entryThumbEmpty}>
          <Ionicons name="restaurant-outline" size={16} color={colors.primary} />
        </View>
      )}
      <View style={styles.entryCopy}>
        <Text style={styles.entryTitle} numberOfLines={1}>{entry.dishName ?? 'Món ăn'}</Text>
        <Text style={styles.entryMeta} numberOfLines={1}>
          {new Date(entry.loggedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
          {entry.analysis ? ` · ${entry.analysis.fitStatus === 'FIT' ? 'Phù hợp' : entry.analysis.fitStatus === 'ADJUST' ? 'Cần điều chỉnh' : 'Chưa đủ dữ liệu'}` : ''}
        </Text>
      </View>
      {calories ? (
        <View style={styles.entryKcal}>
          <Text style={styles.entryKcalValue}>{calories}</Text>
          <Text style={styles.entryKcalUnit}>kcal</Text>
        </View>
      ) : null}
    </View>
  );
}

function MealDetailCard({ entry }: { entry: MealLogEntry }) {
  const analysis = entry.analysis;
  const fitTone = analysis?.fitStatus === 'FIT' ? 'success' : analysis?.fitStatus === 'ADJUST' ? 'warning' : 'neutral';
  const fitLabel = analysis?.fitStatus === 'FIT' ? 'Phù hợp' : analysis?.fitStatus === 'ADJUST' ? 'Cần điều chỉnh' : 'Chưa đủ dữ liệu';
  return (
    <Card>
      <View style={styles.detailHeader}>
        <Text style={styles.detailMeal}>
          {MEAL_SLOTS.find((slot) => slot.type === entry.mealType)?.label ?? 'Bữa ăn'}
        </Text>
        <Badge label={fitLabel} tone={fitTone} />
      </View>
      <Text style={styles.detailTime}>
        {new Date(entry.loggedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
        {' · '}{entry.status === 'REVIEWED' ? 'Đã xem nhận xét' : 'Đang chờ xem nhận xét'}
      </Text>
      {entry.photoUrl ? (
        <Image source={{ uri: entry.photoUrl }} accessibilityLabel={`Ảnh ${entry.dishName ?? 'món ăn'}`} resizeMode="cover" style={styles.detailImage} />
      ) : null}
      {entry.dishName ? <Text style={styles.detailDish}>{entry.dishName}</Text> : null}
      {analysis ? (
        <>
          <View style={styles.foodList}>
            {analysis.identifiedFoods.map((food, index) => (
              <View key={`${food.name}-${index}`} style={styles.foodRow}>
                <View style={styles.foodDot} />
                <Text style={styles.foodName}>{food.name}</Text>
                <Text style={styles.foodConfidence}>{food.confidence}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.detailSummary}>{analysis.summary}</Text>
          {analysis.nutritionEstimate.available ? (
            <View style={styles.nutritionBox}>
              <Text style={styles.nutritionLine}>
                Ước tính {analysis.nutritionEstimate.caloriesMin}–{analysis.nutritionEstimate.caloriesMax} kcal
              </Text>
              <Text style={styles.nutritionLine}>
                Đạm {analysis.nutritionEstimate.proteinMinG}–{analysis.nutritionEstimate.proteinMaxG} g
              </Text>
            </View>
          ) : null}
          {analysis.knowledgeSources.length ? (
            <Text style={styles.sources} numberOfLines={2}>
              Knowledge Base: {analysis.knowledgeSources.map((source) => source.title).join(', ')}
            </Text>
          ) : null}
        </>
      ) : null}
      {entry.notes && !entry.analysis ? <Text style={styles.detailSummary}>{entry.notes}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.78 },
  calorieCard: { padding: spacing.lg },
  calorieRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  calorieValue: { ...typography.heading1, color: colors.textInverse },
  calorieUnit: { ...typography.caption, color: 'rgba(255,255,255,0.78)' },
  calorieCopy: { flex: 1, minWidth: 0 },
  calorieEyebrow: { ...typography.overline, color: 'rgba(255,255,255,0.72)' },
  calorieTitle: { ...typography.heading2, color: colors.textInverse, marginTop: 4 },
  calorieHint: { ...typography.caption, color: 'rgba(255,255,255,0.84)', marginTop: 6, lineHeight: 17 },
  calorieBadges: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  macroRow: { gap: 6, marginBottom: spacing.md },
  macroHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  macroLabel: { ...typography.label, color: colors.textPrimary },
  macroValue: { ...typography.label, color: colors.textPrimary },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  linkIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  linkCopy: { flex: 1, minWidth: 0 },
  linkTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  linkDetail: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  mealHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md },
  mealHeaderIcon: { width: 30, height: 30, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  mealHeaderTitle: { ...typography.heading3, color: colors.textPrimary, flex: 1 },
  mealEmpty: { ...typography.caption, color: colors.textSecondary, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, lineHeight: 17 },
  entryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  entryThumb: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.secondarySoft },
  entryThumbEmpty: { width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  entryCopy: { flex: 1, minWidth: 0 },
  entryTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  entryMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  entryKcal: { alignItems: 'flex-end' },
  entryKcalValue: { ...typography.heading3, color: colors.textPrimary },
  entryKcalUnit: { ...typography.micro, color: colors.textTertiary },
  detailHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  detailMeal: { ...typography.heading3, color: colors.textPrimary },
  detailTime: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  detailImage: { width: '100%', height: 168, marginTop: spacing.md, borderRadius: radius.lg, backgroundColor: colors.secondarySoft },
  detailDish: { ...typography.heading3, color: colors.textPrimary, marginTop: spacing.md },
  foodList: { gap: 5, marginTop: spacing.md },
  foodRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  foodDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary },
  foodName: { flex: 1, ...typography.caption, color: colors.textPrimary },
  foodConfidence: { ...typography.micro, color: colors.textTertiary },
  detailSummary: { ...typography.body, color: colors.textPrimary, lineHeight: 21, marginTop: spacing.md },
  nutritionBox: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.primarySoft, gap: 4 },
  nutritionLine: { ...typography.label, color: colors.primary },
  sources: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.sm },
  loadingText: { ...typography.body, color: colors.textSecondary },
  errorText: { ...typography.body, color: colors.error },
  emptyBlock: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  emptyIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  emptyTitle: { ...typography.heading3, color: colors.textPrimary, textAlign: 'center' },
  emptyText: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', lineHeight: 18 },
});
