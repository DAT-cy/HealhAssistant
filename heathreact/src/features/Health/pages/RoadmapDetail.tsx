import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import SectionHeader from '@/components/ui/SectionHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import AppButton from '@/components/ui/AppButton';
import { coachService, type RoadmapDayDetail, type RoadmapEvaluation, type RoadmapRecord } from '@/api/services/coach.service';
import { doctorRequestService } from '@/api/services/doctor-request.service';
import type { DoctorReviewRequest } from '@/api/services/doctor.service';
import RoadmapDaySchedule from '@/features/Health/components/RoadmapDaySchedule';
import RoadmapProgressTracker from '@/features/Health/components/RoadmapProgressTracker';
import RoadmapMonthCalendar from '@/features/Health/components/RoadmapMonthCalendar';
import RoadmapEvaluationModal from '@/features/Health/components/RoadmapEvaluationModal';
import RoadmapEvaluationReport from '@/features/Health/components/RoadmapEvaluationReport';
import DoctorResultBlock from '@/features/Health/components/DoctorResultBlock';
import ApprovedPlanModal from '@/features/Health/components/ApprovedPlanModal';
import { useRoadmapDays } from '@/features/Health/hooks/useRoadmapDays';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { isOpenReview } from '@/utils/doctorReview';
import { notify } from '@/utils/notify';
import { ApiError } from '@/api/client';

/**
 * Màn chi tiết lộ trình (mở từ "Lộ trình của tôi", "Tổng quan lộ trình" hoặc thẻ yêu cầu bác sĩ).
 * Chỉ giữ phần cần cho việc theo dõi: lịch tháng, tiến độ từng buổi và lịch tập chi tiết.
 */
export default function RoadmapDetailPage() {
  const { id, requestId } = useLocalSearchParams<{ id?: string; requestId?: string }>();
  const roadmapId = Number(id);
  const requestIdNumber = Number(requestId);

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

  // Yêu cầu bác sĩ đang xử lý gắn với lộ trình này -> biết lộ trình còn chờ duyệt.
  const linkedRequest: DoctorReviewRequest | undefined = (requestsQuery.data ?? [])
    .find((request) => request.roadmapId === roadmapId && request.aiPlan?.length);

  // Khi mở trực tiếp từ thẻ yêu cầu bác sĩ: xem phương án AI chưa duyệt.
  const requestQuery = useQuery({
    queryKey: ['doctor-requests', 'detail', requestIdNumber],
    queryFn: () => doctorRequestService.get(requestIdNumber),
    enabled: Number.isFinite(requestIdNumber) && requestIdNumber > 0,
  });

  const pendingRequest = requestQuery.data ?? linkedRequest;
  const queryClient = useQueryClient();
  const [approvedRequestId, setApprovedRequestId] = useState<number | null>(null);
  const retryRevisionMutation = useMutation({
    mutationFn: (id: number) => coachService.retryRevision(id),
    onSuccess: () => {
      notify.success('Đã gửi yêu cầu tính lại', 'AI sẽ điều chỉnh phương án theo góp ý của bác sĩ.');
      void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
    },
    onError: (error) => notify.error('Chưa thử lại được', error instanceof ApiError ? error.message : 'Vui lòng thử lại.'),
  });

  // Lịch tập chi tiết: ưu tiên lịch đã lưu của lộ trình; khi còn chờ bác sĩ thì lịch nằm ở yêu cầu.
  const daysQuery = useRoadmapDays(Number.isFinite(roadmapId) && roadmapId > 0 ? roadmapId : null);
  const requestDaysQuery = useQuery({
    queryKey: ['doctor-requests', 'days', pendingRequest?.id],
    queryFn: () => coachService.requestDays(pendingRequest?.id ?? 0),
    enabled: Boolean(pendingRequest?.id),
  });
  const dayDetails: RoadmapDayDetail[] = daysQuery.data?.length ? daysQuery.data : requestDaysQuery.data ?? [];
  const pendingReview = pendingRequest && isOpenReview(pendingRequest.status) ? pendingRequest : null;

  const record = roadmapQuery.data as RoadmapRecord | undefined;

  // Tiến độ dùng chung cache với RoadmapProgressTracker (cùng queryKey) để không gọi 2 lần.
  const progressQuery = useQuery({
    queryKey: ['roadmap', 'progress', roadmapId],
    queryFn: () => coachService.progress(roadmapId),
    enabled: Number.isFinite(roadmapId) && roadmapId > 0 && Boolean(record),
  });
  const progressPercent = progressQuery.data?.progressPercent ?? 0;

  // Báo cáo đánh giá đã có (404 = chưa đánh giá → không hiện lỗi).
  const evaluationQuery = useQuery({
    queryKey: ['roadmap', 'evaluation', roadmapId],
    queryFn: () => coachService.roadmapEvaluation(roadmapId),
    enabled: Number.isFinite(roadmapId) && roadmapId > 0 && Boolean(record?.status === 'COMPLETED'),
    retry: false,
  });
  const [evaluationModal, setEvaluationModal] = useState<{ early: boolean } | null>(null);
  const [evaluationResult, setEvaluationResult] = useState<RoadmapEvaluation | null>(null);
  const evaluation = evaluationResult ?? evaluationQuery.data ?? null;
  const active = record?.status === 'ACTIVE' || record?.status === 'REBUILD_REQUIRED';
  const fullyDone = progressPercent >= 100;

  // Chọn món chỉ sau khi lộ trình đã được duyệt; lưu xong hiển thị lại lịch với món đã chọn.
  const selectMeal = async (session: RoadmapDayDetail, option: string) => {
    if (!session.date) return;
    await coachService.selectMeal(roadmapId, { date: session.date, meal: session.sessionName, option });
    await daysQuery.refetch();
  };

  return (
    <Screen title="Chi tiết lộ trình" subtitle="Lịch tháng, tiến độ và lịch tập chi tiết" showBack compactHeader>
      {roadmapQuery.isEnabled && roadmapQuery.isPending ? <LoadingState label="Đang tải chi tiết lộ trình..." /> : null}
      {roadmapQuery.isEnabled && roadmapQuery.isError ? <ErrorState message="Không tải được chi tiết lộ trình." onRetry={() => void roadmapQuery.refetch()} /> : null}

      {requestQuery.isEnabled && requestQuery.isPending ? <LoadingState label="Đang tải phương án..." /> : null}
      {requestQuery.isEnabled && requestQuery.isError ? <ErrorState message="Không tải được phương án." onRetry={() => void requestQuery.refetch()} /> : null}

      {pendingRequest ? <DoctorResultBlock
        request={pendingRequest}
        onOpenApproved={(id) => setApprovedRequestId(id)}
        onRetryRevision={(id) => retryRevisionMutation.mutate(id)}
        retryingRevision={retryRevisionMutation.isPending}
      /> : null}

      <ApprovedPlanModal
        requestId={approvedRequestId}
        onClose={() => setApprovedRequestId(null)}
        onActivated={() => {
          setApprovedRequestId(null);
          void queryClient.invalidateQueries({ queryKey: ['roadmap'] });
          void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
        }}
      />

      {record && !pendingReview && Number.isFinite(roadmapId) && roadmapId > 0 ? <>
        <SectionHeader title="Theo dõi tiến độ" subtitle="Chọn ngày, bắt đầu hoàn thành từng buổi, xen kẽ bữa ăn" />
        <RoadmapProgressTracker
          roadmapId={roadmapId}
          active={record.status === 'ACTIVE'}
          days={dayDetails}
          startDate={record.startDate}
          weeks={record.durationWeeks}
          mealSelectable={record.status === 'ACTIVE'}
          onSelectMeal={(session, option) => void selectMeal(session, option)}
        />
      </> : null}

      {/* Kết thúc & đánh giá: 100% → đánh giá hoàn thành; đang chạy → đánh giá sớm; cả hai đều cần cân nặng, ảnh là tùy chọn. */}
      {record && active && !pendingReview && Number.isFinite(roadmapId) && roadmapId > 0 ? <View style={styles.evaluateBlock}>
        {fullyDone ? <View style={styles.doneBox}>
          <Ionicons name="trophy-outline" size={18} color={colors.success} />
          <View style={{ flex: 1 }}>
            <Text style={styles.doneTitle}>Bạn đã hoàn thành 100% lộ trình!</Text>
            <Text style={styles.doneText}>Nhập cân nặng hiện tại để AI so sánh với lúc bắt đầu và tổng kết toàn bộ dữ liệu đã thu thập.</Text>
          </View>
        </View> : null}
        <AppButton
          label={fullyDone ? 'Đánh giá & kết thúc lộ trình' : 'Đánh giá sớm'}
          variant={fullyDone ? 'ai' : 'secondary'}
          icon={fullyDone ? 'sparkles-outline' : 'flag-outline'}
          onPress={() => setEvaluationModal({ early: !fullyDone })}
        />
      </View> : null}

      {evaluation ? <RoadmapEvaluationReport evaluation={evaluation} /> : null}

      <RoadmapEvaluationModal
        roadmapId={roadmapId}
        visible={evaluationModal != null}
        early={evaluationModal?.early ?? false}
        progressPercent={progressPercent}
        onClose={() => setEvaluationModal(null)}
        onEvaluated={(result) => setEvaluationResult(result)}
      />

      {dayDetails.length ? <>
        <SectionHeader title="Lịch tháng" subtitle="Chạm vào ngày có buổi tập để xem buổi của ngày đó" />
        <RoadmapMonthCalendar days={dayDetails} roadmapId={roadmapId} startDate={record?.startDate} weeks={record?.durationWeeks} />
        <SectionHeader title="Lịch tập chi tiết" subtitle={`${dayDetails.filter((item) => item.startTime && item.endTime).length} buổi · ${dayDetails.filter((item) => !(item.startTime && item.endTime)).length} bữa ăn — bác sĩ thấy đúng nội dung này`} />
        {/* readOnly: màn người dùng chỉ xem, thao tác duyệt nằm ở màn bác sĩ khi đang chờ.
            Đã duyệt/kích hoạt (ACTIVE) → được chọn 1 trong 3 món cho từng bữa. */}
        <RoadmapDaySchedule days={dayDetails} pendingDoctor={Boolean(pendingReview)} readOnly
          mealSelectable={!pendingReview && record?.status === 'ACTIVE' && Number.isFinite(roadmapId) && roadmapId > 0}
          onSelectMeal={(session, option) => void selectMeal(session, option)} />
      </> : null}

      {!dayDetails.length && !roadmapQuery.isPending && !daysQuery.isPending ? <Card>
        <View style={styles.emptyRow}>
          <Ionicons name="calendar-outline" size={18} color={colors.textTertiary} />
          <Text style={styles.emptyText}>Chưa có lịch tập chi tiết cho lộ trình này.</Text>
        </View>
      </Card> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  emptyText: { flex: 1, ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  evaluateBlock: { gap: spacing.sm },
  doneBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.successSoft },
  doneTitle: { ...typography.captionBold, color: colors.textPrimary },
  doneText: { marginTop: 2, ...typography.caption, color: colors.textSecondary, lineHeight: 17 },
});
