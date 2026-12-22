import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import AppButton from '@/components/ui/AppButton';
import SectionHeader from '@/components/ui/SectionHeader';
import { Pressable } from '@/components/ui/Pressable';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews';
import { navigationService } from '@/routes';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import ProgressBar from '@/components/ui/ProgressBar';
import { ApiError } from '@/api/client';
import { notify } from '@/utils/notify';
import {
  ROADMAP_STATUS_LABELS,
  nutritionRoadmapService,
  type RoadmapStatus,
} from '@/api/services/nutrition-roadmap.service';

const STATUS_TONE: Record<RoadmapStatus, 'success' | 'warning' | 'primary' | 'neutral'> = {
  ACTIVE: 'success',
  PAUSED: 'neutral',
  COMPLETED: 'primary',
  ENDED_EARLY: 'warning',
  CANCELLED: 'warning',
  DRAFT: 'neutral',
};

type Filter = 'ALL' | 'ACTIVE' | 'FINISHED';

/** "Lộ trình của tôi" + lịch sử (mục 9.2, 9.4). */
export default function NutritionRoadmapsPage() {
  const [filter, setFilter] = useState<Filter>('ALL');
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const listQuery = useQuery({ queryKey: ['nutrition-roadmap', 'list'], queryFn: nutritionRoadmapService.list });
  const confirmMutation = useMutation({
    mutationFn: (id: number) => nutritionRoadmapService.activate(id),
    onSuccess: () => {
      setConfirmingId(null);
      notify.success('Đã chuyển lộ trình sang trạng thái hoạt động. Lộ trình đang chạy trước đó được tạm dừng.');
      void queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap'] });
    },
    onError: (error) => notify.error('Không xác nhận được lộ trình', error instanceof ApiError ? error.message : undefined),
  });

  const roadmaps = (listQuery.data ?? []).filter((item) => {
    if (filter === 'ACTIVE') return item.status === 'ACTIVE' || item.status === 'PAUSED';
    if (filter === 'FINISHED') return item.status === 'COMPLETED' || item.status === 'ENDED_EARLY' || item.status === 'CANCELLED';
    return true;
  });

  return (
    <Screen title="Lộ trình của tôi" subtitle="Đang thực hiện · Lịch sử · Đánh giá" showBack>
      <AppButton label="Tạo lộ trình dinh dưỡng" icon="sparkles-outline" variant="ai" onPress={() => navigationService.navigate('NutritionCreate')} />
      <View style={styles.filterRow}>
        {([['ALL', 'Tất cả'], ['ACTIVE', 'Đang chạy'], ['FINISHED', 'Đã kết thúc']] as [Filter, string][]).map(([key, label]) => (
          <Text
            key={key}
            onPress={() => setFilter(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: filter === key }}
            style={[styles.filterChip, filter === key && styles.filterChipActive]}
          >
            {label}
          </Text>
        ))}
      </View>

      {listQuery.isPending ? <LoadingState label="Đang tải lộ trình..." /> : null}
      {listQuery.isError ? <ErrorState message="Không tải được danh sách lộ trình." onRetry={() => void listQuery.refetch()} /> : null}

      {!listQuery.isPending && !listQuery.isError && roadmaps.length === 0 ? (
        <EmptyState
          message={filter === 'FINISHED' ? 'Chưa có lộ trình nào đã kết thúc.' : 'Bạn chưa có lộ trình dinh dưỡng nào.'}
          icon="nutrition-outline"
        />
      ) : null}

      {roadmaps.map((item) => (
        <Card key={item.id}>
          <Pressable onPress={() => navigationService.navigate('NutritionCalendar', { roadmapId: item.id })} accessibilityRole="button" accessibilityLabel={`Mở lịch lộ trình ${item.name}`}>
            <View style={styles.cardHeader}>
            <Text style={styles.cardTitle} numberOfLines={2}>{item.name}</Text>
            <Badge label={ROADMAP_STATUS_LABELS[item.status]} tone={STATUS_TONE[item.status]} compact />
          </View>
          {item.goal ? <Text style={styles.goal} numberOfLines={2}>{item.goal}</Text> : null}
          <Text style={styles.meta}>{item.startDate} → {item.endDate} · {item.totalDays} ngày</Text>
          <View style={styles.progressRow}>
            <ProgressBar value={item.progressPercent} height={7} style={{ flex: 1 }} />
            <Text style={styles.progressText}>{item.progressPercent}%</Text>
          </View>
          <Text style={styles.meta}>{item.completedMeals}/{item.totalMeals} bữa hoàn thành
            {item.baselineWeightKg != null ? ` · Bắt đầu ${item.baselineWeightKg} kg` : ''}
            {item.endlineWeightKg != null ? ` → kết thúc ${item.endlineWeightKg} kg` : ''}
          </Text>
          </Pressable>
          <View style={styles.actions}>
            {item.status === 'DRAFT' ? (
              <Action icon="checkmark-circle-outline" label={confirmingId === item.id ? 'Hủy xác nhận' : 'Xác nhận lộ trình'} onPress={() => setConfirmingId(confirmingId === item.id ? null : item.id)} />
            ) : null}
            {item.status === 'PAUSED' ? (
              <Action icon="play-circle-outline" label={confirmingId === item.id ? 'Hủy xác nhận' : 'Tiếp tục lộ trình'} onPress={() => setConfirmingId(confirmingId === item.id ? null : item.id)} />
            ) : null}
            {item.status === 'ACTIVE' ? <Action icon="restaurant-outline" label="Hôm nay" onPress={() => navigationService.navigate('NutritionToday', { roadmapId: item.id })} /> : null}
            {item.status === 'ACTIVE' ? <Action icon="flag-outline" label="Kết thúc sớm" onPress={() => navigationService.navigate('NutritionEvaluation', { roadmapId: item.id })} /> : null}
            {item.hasEvaluation ? <Action icon="document-text-outline" label="Đánh giá" onPress={() => navigationService.navigate('NutritionEvaluation', { roadmapId: item.id })} /> : null}
          </View>
          {item.status === 'DRAFT' && confirmingId === item.id ? (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmText}>
                Lộ trình đang là bản nháp. Sau khi xác nhận, lộ trình sẽ chuyển sang trạng thái hoạt động và bạn có thể chọn món, hoàn thành bữa.
              </Text>
              <View style={styles.confirmActions}>
                <AppButton label="Hủy" variant="secondary" onPress={() => setConfirmingId(null)} />
                <AppButton label="Confirm" icon="checkmark" loading={confirmMutation.isPending} onPress={() => confirmMutation.mutate(item.id)} />
              </View>
            </View>
          ) : null}
          {item.status === 'PAUSED' && confirmingId === item.id ? (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmText}>
                Lộ trình đang tạm dừng (đã nhường chỗ cho lộ trình khác). Tiếp tục thì lộ trình đang chạy sẽ được tạm dừng và lộ trình này tiếp tục với tiến độ đã có.
              </Text>
              <View style={styles.confirmActions}>
                <AppButton label="Hủy" variant="secondary" onPress={() => setConfirmingId(null)} />
                <AppButton label="Tiếp tục" icon="play" loading={confirmMutation.isPending} onPress={() => confirmMutation.mutate(item.id)} />
              </View>
            </View>
          ) : null}
        </Card>
      ))}

      <SectionHeader title="Ghi chú" />
      <Card>
        <View style={styles.noteRow}>
          <Ionicons name="information-circle-outline" size={16} color={colors.primary} style={{ marginTop: 2 }} />
          <Text style={styles.noteText}>
            Lộ trình đã kết thúc vẫn xem lại được lịch từng ngày, món đã chọn và báo cáo AI cuối kỳ.
            Mỗi lộ trình cần nhập cân nặng baseline khi kích hoạt và cân nặng endline khi kết thúc.
          </Text>
        </View>
      </Card>
    </Screen>
  );
}

function Action({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Text onPress={onPress} accessibilityRole="button" style={styles.action}>
      <Ionicons name={icon} size={12} color={colors.primary} /> {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', gap: spacing.sm },
  filterChip: { paddingHorizontal: spacing.md, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...typography.caption, color: colors.textSecondary, overflow: 'hidden' },
  filterChipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary, color: colors.primary, fontWeight: '700' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  cardTitle: { flex: 1, ...typography.heading3, color: colors.textPrimary },
  goal: { ...typography.caption, color: colors.textSecondary, lineHeight: 18, marginTop: 4 },
  meta: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.sm },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  progressText: { ...typography.caption, color: colors.primary, fontWeight: '800' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  action: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  confirmBox: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.warning, gap: spacing.sm },
  confirmText: { ...typography.caption, color: colors.textPrimary, lineHeight: 18 },
  confirmActions: { flexDirection: 'row', gap: spacing.sm },
  noteRow: { flexDirection: 'row', gap: 8 },
  noteText: { flex: 1, ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
});
