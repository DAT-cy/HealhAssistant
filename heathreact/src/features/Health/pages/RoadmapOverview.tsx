import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Pressable } from '@/components/ui/Pressable';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import ProgressBar from '@/components/ui/ProgressBar';
import SectionHeader from '@/components/ui/SectionHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { coachService, type RoadmapProgress, type RoadmapRecord } from '@/api/services/coach.service';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { navigationService } from '@/routes';

/**
 * Tổng quan lộ trình: xem tất cả phiên bản lộ trình đã tạo và tiến độ
 * của từng phiên bản (đang ở bước nào, hoàn thành bao nhiêu khung).
 */

const statusMeta: Record<string, { label: string; color: string }> = {
  ACTIVE: { label: 'Đang thực hiện', color: colors.success },
  PENDING: { label: 'Chờ bắt đầu', color: colors.primary },
  COMPLETED: { label: 'Hoàn thành', color: colors.primary },
  REBUILD_REQUIRED: { label: 'Cần lập lại', color: colors.warning },
  PAUSED: { label: 'Tạm dừng', color: colors.textSecondary },
  DRAFT: { label: 'Bản nháp', color: colors.textTertiary },
};

/** Tuần hiện tại của lộ trình (0 = tuần đầu). */
function weekIndexOf(record: RoadmapRecord) {
  if (!record.startDate) return null;
  const start = Date.parse(`${record.startDate.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(start)) return null;
  const days = Math.floor((Date.now() - start) / 86_400_000);
  if (days < 0) return 0;
  const total = (record.durationWeeks ?? 0) * 7;
  if (total > 0 && days >= total) return record.durationWeeks ?? 0;
  return Math.floor(days / 7);
}

export default function RoadmapOverviewPage() {
  const historyQuery = useQuery({
    queryKey: ['roadmap', 'history'],
    queryFn: coachService.history,
  });
  const records = (historyQuery.data ?? []).filter((item) => item.status !== 'DRAFT' && item.source !== 'user-draft');

  return (
    <Screen title="Tổng quan lộ trình" subtitle="Tiến độ của từng lộ trình đã tạo" activeTab="Roadmap">
      {historyQuery.isPending ? <LoadingState label="Đang tải danh sách lộ trình..." /> : null}
      {historyQuery.isError ? <ErrorState message="Không thể tải danh sách lộ trình." onRetry={() => void historyQuery.refetch()} /> : null}

      {!historyQuery.isPending && !historyQuery.isError && records.length === 0 ? (
        <Card>
          <Text style={styles.emptyTitle}>Chưa có lộ trình nào</Text>
          <Text style={styles.emptyText}>Tạo lộ trình đầu tiên để theo dõi tiến độ tại đây.</Text>
          <Pressable
            onPress={() => navigationService.replace('Roadmap')}
            accessibilityRole="button"
            accessibilityLabel="Mở lộ trình của tôi"
            style={({ pressed }) => [{ marginTop: 14, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 10, backgroundColor: colors.primarySoft }, pressed && { opacity: 0.75 }]}
          >
            <Ionicons name="map-outline" size={16} color={colors.primary} />
            <Text style={styles.link}>Đi tới Lộ trình của tôi</Text>
          </Pressable>
        </Card>
      ) : null}

      {records.length ? <SectionHeader title="Các lộ trình" subtitle={`${records.length} phiên bản`} /> : null}

      {records.map((item) => <OverviewCard key={item.id} record={item} />)}
    </Screen>
  );
}

/** Thẻ tổng quan của một lộ trình, tự tải tiến độ riêng. */
function OverviewCard({ record }: { record: RoadmapRecord }) {
  const progressQuery = useQuery({
    queryKey: ['roadmap', 'progress', record.id],
    queryFn: () => coachService.progress(record.id),
  });
  const progress = progressQuery.data as RoadmapProgress | undefined;
  const meta = statusMeta[record.status] ?? { label: 'Tạm dừng', color: colors.textSecondary };
  const weeks = record.durationWeeks ?? 0;
  const currentWeek = weekIndexOf(record);
  const percent = progress?.progressPercent ?? 0;
  const currentWeekLabel = currentWeek === null
    ? 'Chưa có lịch'
    : currentWeek >= weeks && weeks > 0
      ? `Đã xong ${weeks} tuần`
      : `Tuần ${currentWeek + 1}/${weeks || '—'}`;

  return (
    <Card>
      <View style={styles.titleRow}>
        <View style={styles.titleCopy}>
          <Text style={styles.title} numberOfLines={2}>{record.title}</Text>
          <Text style={styles.meta}>Lộ trình #{record.id} · {meta.label} · Tạo {record.createdAt.slice(0, 10)}</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: `${meta.color}1A` }]}>
          <Text style={[styles.badgeText, { color: meta.color }]}>{percent}%</Text>
        </View>
      </View>

      <Text style={styles.overview} numberOfLines={3}>{record.overview}</Text>

      <View style={styles.stepRow}>
        <Ionicons name="flag-outline" size={14} color={colors.primary} />
        <Text style={styles.stepText}>{currentWeekLabel}</Text>
        <View style={styles.stepDivider} />
        <Ionicons name="layers-outline" size={14} color={colors.textSecondary} />
        <Text style={styles.stepText}>{progress?.totalSlots ?? 0} khung tập</Text>
      </View>

      <ProgressBar value={percent} height={7} style={styles.bar} />

      {progress ? <Text style={styles.counts}>
        {progress.completed} hoàn thành · {progress.inProgress} đang tập · {progress.upcoming} sắp tới
        {progress.skipped ? ` · ${progress.skipped} bỏ qua` : ''}
      </Text> : null}

      <Pressable
        onPress={() => navigationService.navigate('RoadmapDetail', { id: record.id })}
        accessibilityRole="button"
        accessibilityLabel={`Xem chi tiết ${record.title}`}
        style={({ pressed }) => [{ marginTop: 12, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 10, borderWidth: 1, borderColor: colors.border }, pressed && { opacity: 0.75 }]}
      >
        <Ionicons name="open-outline" size={15} color={colors.primary} />
        <Text style={styles.link}>Xem chi tiết lộ trình này</Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  titleCopy: { flex: 1, minWidth: 0 },
  title: { ...typography.heading3, color: colors.textPrimary },
  meta: { ...typography.caption, color: colors.textSecondary, marginTop: 3 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
  badgeText: { ...typography.captionBold },
  overview: { ...typography.caption, color: colors.textSecondary, lineHeight: 18, marginTop: 9 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  stepText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  stepDivider: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.textTertiary, marginHorizontal: 2 },
  bar: { marginTop: 10 },
  counts: { ...typography.caption, color: colors.textSecondary, marginTop: 8, fontSize: 11 },
  link: { ...typography.captionBold, color: colors.primary },
  emptyTitle: { ...typography.heading3, color: colors.textPrimary },
  emptyText: { ...typography.caption, color: colors.textSecondary, lineHeight: 18, marginTop: 6 },
});
