import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import SectionHeader from '@/components/ui/SectionHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Pressable } from '@/components/ui/Pressable';
import RoadmapReferences from '@/components/common/RoadmapReferences';
import { coachService, type RoadmapRecord } from '@/api/services/coach.service';
import { doctorRequestService } from '@/api/services/doctor-request.service';
import type { DoctorReviewRequest } from '@/api/services/doctor.service';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { stripWeekPrefix } from '@/utils/doctorReview';

/**
 * Màn chi tiết lộ trình — mở khi người dùng bấm vào một lộ trình ở
 * "Lộ trình của tôi" hoặc "Tổng quan lộ trình".
 *
 * Hiển thị đầy đủ: tiêu đề, tổng quan, mục tiêu từng tuần, lưu ý an toàn,
 * toàn bộ phân tích và nguồn tham khảo. Nếu lộ trình đang chờ bác sĩ duyệt
 * thì hiển thị luôn các phương án AI đề xuất (kể cả chưa được duyệt).
 */

/** weeklyPlan / safetyNotes lưu dạng JSON string; đọc an toàn cho cả hai kiểu. */
function parseListField(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  } catch {
    // Không phải JSON -> tách theo dòng.
  }
  return value.split('\n').map((line) => line.trim()).filter(Boolean);
}

const statusMeta: Record<string, { label: string; color: string; bg: string }> = {
  ACTIVE: { label: 'Đang thực hiện', color: colors.success, bg: colors.successSoft },
  COMPLETED: { label: 'Hoàn thành', color: colors.primary, bg: colors.primarySoft },
  REBUILD_REQUIRED: { label: 'Cần lập lại', color: colors.warning, bg: colors.warningSoft },
  ARCHIVED: { label: 'Đã lưu trữ', color: colors.textSecondary, bg: colors.secondarySoft },
  DRAFT: { label: 'Bản nháp', color: colors.textSecondary, bg: colors.secondarySoft },
};

export default function RoadmapDetailPage() {
  const { id, requestId } = useLocalSearchParams<{ id?: string; requestId?: string }>();
  const roadmapId = Number(id);
  const requestIdNumber = Number(requestId);
  const [expandedOption, setExpandedOption] = useState<number | null>(null);

  const roadmapQuery = useQuery({
    queryKey: ['roadmap', 'detail', roadmapId],
    queryFn: () => coachService.getRoadmap(roadmapId),
    enabled: Number.isFinite(roadmapId) && roadmapId > 0,
  });

  const requestsQuery = useQuery({
    queryKey: ['doctor-requests', 'mine'],
    queryFn: doctorRequestService.mine,
    enabled: Number.isFinite(roadmapId) && roadmapId > 0,
  });

  // Yêu cầu bác sĩ đang xử lý gắn với lộ trình này -> hiển thị phương án chưa duyệt.
  const linkedRequest: DoctorReviewRequest | undefined = (requestsQuery.data ?? [])
    .find((request) => request.roadmapId === roadmapId && request.aiPlan?.length);

  // Khi mở trực tiếp từ thẻ yêu cầu bác sĩ: xem phương án AI chưa duyệt.
  const requestQuery = useQuery({
    queryKey: ['doctor-requests', 'detail', requestIdNumber],
    queryFn: () => doctorRequestService.get(requestIdNumber),
    enabled: Number.isFinite(requestIdNumber) && requestIdNumber > 0,
  });

  const pendingRequest = requestQuery.data ?? linkedRequest;
  const hasOnlyRequest = !Number.isFinite(roadmapId) && Number.isFinite(requestIdNumber) && requestIdNumber > 0;

  const record = roadmapQuery.data as RoadmapRecord | undefined;
  const weeks = parseListField(record?.weeklyPlan);
  const notes = parseListField(record?.safetyNotes);
  const meta = statusMeta[record?.status ?? ''] ?? { label: 'Tạm dừng', color: colors.textSecondary, bg: colors.secondarySoft };

  return (
    <Screen title="Chi tiết lộ trình" subtitle="Nội dung đầy đủ của lộ trình" showBack>
      {roadmapQuery.isEnabled && roadmapQuery.isPending ? <LoadingState label="Đang tải chi tiết lộ trình..." /> : null}
      {roadmapQuery.isEnabled && roadmapQuery.isError ? <ErrorState message="Không tải được chi tiết lộ trình." onRetry={() => void roadmapQuery.refetch()} /> : null}

      {requestQuery.isEnabled && requestQuery.isPending ? <LoadingState label="Đang tải phương án..." /> : null}
      {requestQuery.isEnabled && requestQuery.isError ? <ErrorState message="Không tải được phương án." onRetry={() => void requestQuery.refetch()} /> : null}

      {record ? <>
        <Card>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{record.title}</Text>
            <View style={[styles.badge, { backgroundColor: meta.bg }]}>
              <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
            </View>
          </View>
          <Text style={styles.overview}>{record.overview}</Text>
          <View style={styles.metaRow}>
            <MetaChip icon="calendar-outline" text={`${record.durationWeeks ?? weeks.length} tuần`} />
            <MetaChip icon="time-outline" text={`Tạo ${record.createdAt.slice(0, 10)}`} />
            {record.startDate ? <MetaChip icon="flag-outline" text={`Bắt đầu ${record.startDate.slice(0, 10)}`} /> : null}
          </View>
          <Text style={styles.source}>
            Nguồn: {record.source === 'gemini' ? 'Đề xuất AI' : record.source === 'fallback' ? 'Kế hoạch dự phòng' : 'Dữ liệu đã lưu'}
          </Text>
          {record.changeReason ? <Text style={styles.source}>Lý do phiên bản: {record.changeReason === 'INITIAL_PLAN' ? 'Kế hoạch ban đầu' : 'Bạn xác nhận phương án mới'}</Text> : null}
        </Card>

        {weeks.length ? <>
          <SectionHeader title="Mục tiêu từng tuần" subtitle={`${weeks.length} tuần trong lộ trình`} />
          {weeks.map((week, weekIndex) => {
            const expanded = expandedOption === weekIndex;
            return <Card key={`week-${weekIndex}`}>
              <Pressable
                onPress={() => setExpandedOption(expanded ? null : weekIndex)}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={`Tuần ${weekIndex + 1}`}
                style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10 }, pressed && { opacity: 0.75 }]}
              >
                <View style={styles.weekBadge}><Text style={styles.weekBadgeText}>{weekIndex + 1}</Text></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.weekLabel}>TUẦN {weekIndex + 1}</Text>
                  <Text style={styles.weekText} numberOfLines={expanded ? undefined : 2}>{stripWeekPrefix(week)}</Text>
                </View>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textTertiary} />
              </Pressable>
              {expanded ? <View style={styles.weekExpanded}>
                <Text style={styles.weekTextFull}>{stripWeekPrefix(week)}</Text>
              </View> : null}
            </Card>;
          })}
        </> : null}

        {notes.length ? <>
          <SectionHeader title="Lưu ý an toàn" subtitle="Cần tuyệt đối trong mọi hoạt động" />
          <Card>
            {notes.map((note, noteIndex) => <View key={`note-${noteIndex}`} style={styles.noteRow}>
              <Ionicons name="shield-checkmark-outline" size={15} color={colors.warning} style={{ marginTop: 2 }} />
              <Text style={styles.noteText}>{note}</Text>
            </View>)}
          </Card>
        </> : null}

        {record.fullText ? <>
          <SectionHeader title="Toàn bộ phân tích" subtitle="Nội dung đầy đủ do AI tạo" />
          <Card>
            <Text selectable style={styles.fullText}>{record.fullText}</Text>
          </Card>
        </> : null}
      </> : null}

      {hasOnlyRequest ? <View style={{ marginTop: spacing.md }}>
        <SectionHeader title="Phương án AI" subtitle="Các phương án đã gửi bác sĩ duyệt" />
      </View> : null}

      {pendingRequest?.aiPlan?.length ? <>
        {record ? <SectionHeader title="Phương án AI đang chờ duyệt" subtitle={`${pendingRequest.aiPlan.length} phương án — chưa được bác sĩ duyệt`} /> : null}
        {pendingRequest.aiPlan.map((option, index) => {
          const expanded = expandedOption === 1000 + index;
          return <Card key={`ai-${index}`} style={styles.aiCard}>
            <Pressable
              onPress={() => setExpandedOption(expanded ? null : 1000 + index)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={`Phương án ${index + 1}`}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }, pressed && { opacity: 0.75 }]}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.aiLabel}>PHƯƠNG ÁN {index + 1}</Text>
                <Text style={styles.aiTitle}>{option.title}</Text>
                <Text style={styles.aiOverview} numberOfLines={expanded ? undefined : 2}>{option.overview}</Text>
              </View>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textTertiary} />
            </Pressable>
            {expanded ? <View style={{ marginTop: 12, gap: 8 }}>
              {option.weeklyPlan.map((week, weekIndex) => <View key={`ai-week-${weekIndex}`} style={styles.aiWeekBox}>
                <Text style={styles.aiWeekLabel}>TUẦN {weekIndex + 1}</Text>
                <Text style={styles.aiWeekText}>{stripWeekPrefix(week)}</Text>
              </View>)}
              {option.safetyNotes?.length ? <View style={styles.aiWeekBox}>
                <Text style={[styles.aiWeekLabel, { color: colors.warning }]}>LƯU Ý AN TOÀN</Text>
                {option.safetyNotes.map((note, noteIndex) => <Text key={`ai-note-${noteIndex}`} style={styles.aiWeekText}>• {note}</Text>)}
              </View> : null}
              <RoadmapReferences references={option.references} compact />
            </View> : null}
          </Card>;
        })}
        <Card style={{ borderWidth: 1, borderColor: colors.warning }}>
          <View style={{ flexDirection: 'row', gap: 9 }}>
            <Ionicons name="hourglass-outline" size={17} color={colors.warning} />
            <Text style={styles.pendingText}>Các phương án trên đang chờ bác sĩ duyệt. Bạn có thể xem để tham khảo; chỉ phương án được bác sĩ duyệt mới kích hoạt được.</Text>
          </View>
        </Card>
      </> : null}
    </Screen>
  );
}

function MetaChip({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return <View style={styles.chip}>
    <Ionicons name={icon} size={12} color={colors.textSecondary} />
    <Text style={styles.chipText}>{text}</Text>
  </View>;
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  title: { flex: 1, ...typography.heading2, color: colors.textPrimary },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
  badgeText: { ...typography.captionBold, fontSize: 11 },
  overview: { ...typography.caption, color: colors.textSecondary, lineHeight: 19, marginTop: 10 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised },
  chipText: { ...typography.caption, color: colors.textSecondary, fontSize: 11 },
  source: { ...typography.caption, color: colors.textTertiary, marginTop: 8, fontSize: 11 },
  weekBadge: { width: 30, height: 30, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  weekBadgeText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  weekLabel: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  weekText: { color: colors.textPrimary, fontSize: 12, lineHeight: 18, marginTop: 3 },
  weekTextFull: { color: colors.textPrimary, fontSize: 12, lineHeight: 19 },
  weekExpanded: { marginTop: 11, paddingTop: 11, borderTopWidth: 1, borderTopColor: colors.border },
  noteRow: { flexDirection: 'row', gap: 9, marginTop: 8 },
  noteText: { flex: 1, ...typography.caption, color: colors.textPrimary, lineHeight: 18 },
  fullText: { color: colors.textPrimary, fontSize: 12, lineHeight: 19 },
  aiCard: { marginBottom: spacing.sm },
  aiLabel: { color: colors.aiAccent, fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  aiTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800', marginTop: 3, lineHeight: 19 },
  aiOverview: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 5 },
  aiWeekBox: { padding: 10, borderRadius: 9, backgroundColor: colors.surfaceRaised },
  aiWeekLabel: { color: colors.primary, fontSize: 10, fontWeight: '800' },
  aiWeekText: { color: colors.textPrimary, fontSize: 12, lineHeight: 18, marginTop: 4 },
  pendingText: { flex: 1, ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
});
