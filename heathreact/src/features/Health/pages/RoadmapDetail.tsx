import React, { useMemo, useState } from 'react';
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
import RoadmapWizardModal from '@/features/Health/components/RoadmapWizardModal';
import { useRoadmapDays } from '@/features/Health/hooks/useRoadmapDays';
import { profileService } from '@/api/services/profile.service';
import { navigationService } from '@/routes';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { isOpenReview } from '@/utils/doctorReview';
import { notify } from '@/utils/notify';
import { ApiError } from '@/api/client';

/**
 * Ngày bắt đầu cho lộ trình tiếp theo, neo theo ngày hoàn thành THỰC TẾ:
 * - Hoàn thành sớm (lộ trình 20–26 nhưng xong từ 20) → bắt đầu ngay sau ngày hoàn thành buổi cuối + 1.
 * - Không có mốc hoàn thành thì dùng ngày lưu đánh giá, rồi ngày cuối của lịch đã sinh, rồi startDate + số tuần.
 * - Tạo đúng hôm sau ngày hoàn thành thì là ngày đó, tạo muộn hơn thì bắt đầu từ hôm nay.
 */
export function nextStartDate(startDate: string | null | undefined, durationWeeks: number | null | undefined, days: { date: string | null }[], finishedOn?: string | null, completedOn?: (string | null)[] | null) {
  const lastScheduled = days.map((item) => item.date).filter((date): date is string => Boolean(date)).sort().pop();
  // Ngày hoàn thành thực tế của các buổi đã xong (muộn nhất) là mốc ưu tiên: phần tiếp theo bắt đầu sau đó.
  const lastCompleted = (completedOn ?? []).filter((date): date is string => Boolean(date)).sort().pop();
  let candidate = lastCompleted ?? (finishedOn ? localIsoOf(finishedOn) : lastScheduled ?? null);
  if (!candidate && startDate) {
    const base = new Date(`${startDate}T00:00:00`);
    base.setDate(base.getDate() + Math.max(1, (durationWeeks ?? 1) * 7));
    candidate = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
  }
  if (!candidate) return null;
  const next = new Date(`${candidate}T00:00:00`);
  next.setDate(next.getDate() + 1);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const finalDate = next < today ? today : next;
  return `${finalDate.getFullYear()}-${String(finalDate.getMonth() + 1).padStart(2, '0')}-${String(finalDate.getDate()).padStart(2, '0')}`;
}

/** Cộng ngày vào chuỗi yyyy-mm-dd (giờ máy), trả về yyyy-mm-dd. */
function addIsoDays(iso: string, days: number) {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  const next = new Date(year, month - 1, day + days);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
}

/** Mốc thời gian (ISO datetime) → ngày yyyy-mm-dd theo giờ máy. */
function localIsoOf(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Số ngày giữa hai mốc yyyy-mm-dd (tính theo UTC để không lệch vì giờ mùa hè). */
function daysBetween(from: string, to: string) {
  const parse = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((parse(to) - parse(from)) / 86400000);
}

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
    // Cần lịch sử yêu cầu cả khi mở bằng requestId (để biết yêu cầu thuộc lộ trình cha nào).
    enabled: (Number.isFinite(roadmapId) && roadmapId > 0) || (Number.isFinite(requestIdNumber) && requestIdNumber > 0),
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
  // Mở bằng requestId=14 (lộ trình con): lịch tháng phải là lịch của CẢ NHÁNH – hiện phần cha (#6)
  // rồi nối phần con, đúng như khi mở bằng id=6.
  const branchParentId = useMemo(() => {
    const request = requestQuery.data;
    if (!request || (Number.isFinite(roadmapId) && roadmapId > 0)) return null;
    // Yêu cầu thuộc nhánh của lộ trình cha: mergeIntoRoadmapId khi là phần ghép, không thì roadmapId.
    const parentId = request.mergeIntoRoadmapId ?? request.roadmapId;
    return parentId && parentId > 0 ? parentId : null;
  }, [requestQuery.data, roadmapId]);
  const branchQuery = useQuery({
    queryKey: ['roadmap', 'detail', branchParentId],
    queryFn: () => coachService.getRoadmap(branchParentId!),
    enabled: Boolean(branchParentId),
  });
  const branchDaysQuery = useRoadmapDays(branchParentId);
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
  // Lộ trình mới tạo ở trạng thái chờ: bấm bắt đầu mới chạy (lộ trình đang chạy trước đó chuyển tạm dừng).
  const startMutation = useMutation({
    mutationFn: (id: number) => coachService.activateExisting(id),
    onSuccess: (started) => {
      notify.success('Đã bắt đầu lộ trình', started.title);
      void queryClient.invalidateQueries({ queryKey: ['roadmap'] });
      void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
    },
    onError: (error) => notify.error('Chưa bắt đầu được', error instanceof ApiError ? error.message : 'Vui lòng thử lại.'),
  });

  // Lịch tập chi tiết: ưu tiên lịch đã lưu của lộ trình; khi mở bằng requestId thì là lịch CẢ NHÁNH
  // (phần cha + phần con) để không mất buổi nào; khi còn chờ bác sĩ thì lịch nằm ở yêu cầu.
  const daysQuery = useRoadmapDays(Number.isFinite(roadmapId) && roadmapId > 0 ? roadmapId : null);
  const requestDaysQuery = useQuery({
    queryKey: ['doctor-requests', 'days', pendingRequest?.id],
    queryFn: () => coachService.requestDays(pendingRequest?.id ?? 0),
    enabled: Boolean(pendingRequest?.id),
  });
  const branchDays: RoadmapDayDetail[] | null = branchParentId
    ? [...(branchDaysQuery.data ?? []), ...(requestDaysQuery.data ?? [])]
    : null;
  const dayDetails: RoadmapDayDetail[] = daysQuery.data?.length ? daysQuery.data : branchDays ?? requestDaysQuery.data ?? [];
  const pendingReview = pendingRequest && isOpenReview(pendingRequest.status) ? pendingRequest : null;

  // Mở bằng requestId: dùng lộ trình cha làm mốc lịch của cả nhánh.
  const record = (roadmapQuery.data ?? branchQuery.data) as RoadmapRecord | undefined;

  // Ngày đã hoàn thành buổi tập (để lịch tháng tô xanh: đã xong = xanh, đang chạy = xanh thương hiệu).
  // Mở bằng requestId thì lấy lịch của lộ trình cha (mốc của cả nhánh).
  const branchRoadmapId = record?.id ?? roadmapId;
  const scheduleQuery = useQuery({
    queryKey: ['roadmap', 'schedule', branchRoadmapId],
    queryFn: () => coachService.schedule(branchRoadmapId),
    enabled: Number.isFinite(branchRoadmapId) && branchRoadmapId > 0 && Boolean(record),
  });
  const completedDates = useMemo(
    () => (scheduleQuery.data ?? []).filter((slot) => slot.status === 'COMPLETED' && slot.date).map((slot) => slot.date!.slice(0, 10)),
    [scheduleQuery.data],
  );
  // Ngày hoàn thành THỰC TẾ (completedAt) của từng buổi đã xong: phần tiếp theo bắt đầu sau mốc này.
  const completedOn = useMemo(
    () => (scheduleQuery.data ?? []).filter((slot) => slot.status === 'COMPLETED' && slot.completedAt)
      .map((slot) => localIsoOf(slot.completedAt!)),
    [scheduleQuery.data],
  );

  // Lộ trình tiếp theo của nhánh này: yêu cầu bác sĩ đã duyệt nhưng chưa ghép vào lộ trình hiện tại.
  const nextRequest = (requestsQuery.data ?? []).find((request) => request.mergeIntoRoadmapId === branchRoadmapId
    && request.status === 'COMPLETED' && !request.appliedAt);
  // Lộ trình CON đã tạo (nối tiếp cha): mở con thì tải cả phần cha để lịch phân biệt hai phần.
  const parentId = record?.previousRoadmapId ?? null;
  const parentQuery = useQuery({
    queryKey: ['roadmap', 'detail', parentId],
    queryFn: () => coachService.getRoadmap(parentId!),
    enabled: Boolean(parentId) && Number.isFinite(roadmapId) && roadmapId > 0,
  });
  const parentDaysQuery = useRoadmapDays(parentId);
  const parentScheduleQuery = useQuery({
    queryKey: ['roadmap', 'schedule', parentId],
    queryFn: () => coachService.schedule(parentId!),
    enabled: Boolean(parentId) && Number.isFinite(roadmapId) && roadmapId > 0,
  });
  const parentCompletedDates = useMemo(
    () => (parentScheduleQuery.data ?? []).filter((slot) => slot.status === 'COMPLETED' && slot.date).map((slot) => slot.date!.slice(0, 10)),
    [parentScheduleQuery.data],
  );

  // Ngày ăn của CON không được vượt khỏi khoảng của con (dữ liệu chọn nhầm ngày của tuần sau).
  // Ngày bắt đầu phần mới: con bắt đầu sau phần cha đã ghép.
  const childStart = record?.startDate?.slice(0, 10) ?? null;

  const nextDaysQuery = useQuery({
    queryKey: ['doctor-requests', 'days', nextRequest?.id],
    queryFn: () => coachService.requestDays(nextRequest?.id ?? 0),
    enabled: Boolean(nextRequest?.id),
  });
  // Phần tiếp theo: chỉ lấy đúng những ngày có trong lịch của lộ trình tiếp theo.
  const nextPart = useMemo(() => {
    // Con đã tạo: phần cha là lộ trình trước, phần tiếp theo chính là con.
    if (parentId) {
      const childDays = daysQuery.data ?? [];
      if (!childDays.length) return null;
      const dated = childDays.map((item) => item.date?.slice(0, 10)).filter((date): date is string => Boolean(date)).sort();
      return { days: childDays, startDate: dated[0] ?? childStart, endDate: dated[dated.length - 1] ?? null, weeks: Math.max(1, record?.durationWeeks ?? 1), completedDates };
    }
    if (!nextRequest || !nextDaysQuery.data?.length) return null;
    const nextDays = nextDaysQuery.data;
    // Ưu tiên ngày thật của từng buổi; lịch kiểu tuần (chưa có ngày) mới phải trải theo số tuần của phương án mới.
    const dated = nextDays.map((item) => item.date?.slice(0, 10)).filter((date): date is string => Boolean(date)).sort();
    const first = dated[0] ?? null;
    const last = dated[dated.length - 1] ?? null;
    const start = first ?? (record?.startDate ? addIsoDays(record.startDate, Math.max(1, record.durationWeeks ?? 1) * 7) : null);
    const plan = nextRequest.aiPlan?.[nextRequest.selectedOptionIndex ?? 0];
    // Số tuần KHÔNG bao giờ lấy theo lộ trình hiện tại: nếu lấy nhầm sẽ trải lịch ra cả tháng.
    const weeks = first && last
      ? Math.max(1, Math.floor(daysBetween(first, last) / 7) + 1)
      : Math.max(1, plan?.weeklyPlan?.length ?? 1);
    // Ngày cuối thật của phần tiếp theo để lịch tháng không trải mục theo thứ ra ngoài khoảng này.
    return { days: nextDays, startDate: start, endDate: last, weeks };
  }, [nextRequest, nextDaysQuery.data, record, parentId, daysQuery.data, childStart, completedDates]);

  // Tiến độ dùng chung cache với RoadmapProgressTracker (cùng queryKey) để không gọi 2 lần.
  const progressQuery = useQuery({
    queryKey: ['roadmap', 'progress', roadmapId],
    queryFn: () => coachService.progress(roadmapId),
    enabled: Number.isFinite(roadmapId) && roadmapId > 0 && Boolean(record),
  });
  const progressPercent = progressQuery.data?.progressPercent ?? 0;

  // Báo cáo đánh giá đã có (404 = chưa đánh giá → không hiện lỗi).
  // Đánh giá sớm xong lộ trình vẫn ACTIVE (được nối tiếp), nên tải cả khi còn hoạt động để biết đã đánh giá rồi.
  const evaluationQuery = useQuery({
    queryKey: ['roadmap', 'evaluation', roadmapId],
    queryFn: () => coachService.roadmapEvaluation(roadmapId),
    enabled: Number.isFinite(roadmapId) && roadmapId > 0 && Boolean(record),
    retry: false,
  });
  const [evaluationModal, setEvaluationModal] = useState<{ early: boolean } | null>(null);
  const [evaluationResult, setEvaluationResult] = useState<RoadmapEvaluation | null>(null);
  // Tạo lộ trình tiếp theo: mở lại wizard ngay từ lộ trình đã hoàn thành (giờ bữa ăn chọn mới trong wizard).
  const [nextWizardOpen, setNextWizardOpen] = useState(false);
  const [nextWizardSession, setNextWizardSession] = useState(0);
  // Mở ở chế độ "ghép vào lộ trình hiện tại" (2 bước: bữa ăn + lịch tập) thay vì quy trình tạo mới đầy đủ.
  const mergeWizard = nextWizardOpen;
  const profileQuery = useQuery({ queryKey: ['profile', 'me'], queryFn: profileService.getMine, enabled: nextWizardOpen });
  const evaluation = evaluationResult ?? evaluationQuery.data ?? null;
  const active = record?.status === 'ACTIVE' || record?.status === 'REBUILD_REQUIRED';
  // Con mới nhất của nhánh = chưa có lộ trình con nào. Chỉ nó mới được đánh giá sớm / tạo lộ trình tiếp theo:
  // cha đã có con thì không tạo thêm nữa để nhánh không bị rẽ trùng.
  const latestInBranch = Boolean(record) && !record?.nextRoadmapId;
  // Đã đánh giá rồi (kể cả đánh giá sớm – lộ trình có thể vẫn ACTIVE vì đã được nối tiếp) thì không mời đánh giá lại.
  const alreadyEvaluated = Boolean(evaluationResult ?? evaluationQuery.data);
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

      {/* Lộ trình mới tạo chưa chạy: chỉ kích hoạt khi người dùng bấm bắt đầu (còn chờ bác sĩ thì chưa bật được). */}
      {record && record.status === 'PENDING' && !pendingReview && Number.isFinite(roadmapId) && roadmapId > 0 ? <View style={styles.evaluateBlock}>
        <View style={styles.nextBox}>
          <Ionicons name="play-circle-outline" size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.doneTitle}>Lộ trình chờ bắt đầu</Text>
            <Text style={styles.doneText}>Lộ trình đã được tạo nhưng chưa chạy. Bấm bắt đầu để tập theo lịch này; lộ trình đang chạy trước đó sẽ chuyển sang tạm dừng.</Text>
          </View>
        </View>
        <AppButton
          label={startMutation.isPending ? 'Đang bắt đầu…' : 'Bắt đầu lộ trình'}
          icon="play-outline"
          disabled={startMutation.isPending}
          onPress={() => startMutation.mutate(roadmapId)}
        />
      </View> : null}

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

      {/* Kết thúc & đánh giá: 100% → đánh giá hoàn thành; đang chạy → đánh giá sớm; cả hai đều cần cân nặng, ảnh là tùy chọn.
          Chỉ con mới nhất, chưa đánh giá mới được đánh giá: cha đã có con hoặc đã đánh giá sớm rồi thì không cần nữa. */}
      {record && active && !pendingReview && latestInBranch && !alreadyEvaluated && Number.isFinite(roadmapId) && roadmapId > 0 ? <View style={styles.evaluateBlock}>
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

      {/* Tiếp tục hành trình: chỉ ở con mới nhất của nhánh và chỉ khi lộ trình đã hoàn thành.
          Đang hoạt động thì đường đi là "Đánh giá sớm" – đánh giá xong mới tạo lộ trình tiếp theo.
          Cha đã có con thì không tạo thêm; chỉ còn lối "Xem lộ trình trước". */}
      {record && latestInBranch && record.status === 'COMPLETED' && Number.isFinite(roadmapId) && roadmapId > 0 ? <View style={styles.evaluateBlock}>
        <View style={styles.nextBox}>
          <Ionicons name="arrow-forward-circle-outline" size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.doneTitle}>Tiếp tục hành trình</Text>
            <Text style={styles.doneText}>Tạo lộ trình tiếp theo dựa trên kết quả vừa đánh giá. Lộ trình mới là một lộ trình riêng, nối tiếp (là nhánh con của) lộ trình này.</Text>
          </View>
        </View>
        {pendingReview?.mergeIntoRoadmapId === roadmapId ? <View style={styles.waitRow}>
          <Ionicons name="time-outline" size={16} color={colors.warning} />
          <Text style={styles.waitText}>Phần lộ trình tiếp theo đang chờ bác sĩ duyệt{pendingReview.id ? ` (yêu cầu #${pendingReview.id})` : ''}. Duyệt xong sẽ tạo thành lộ trình con của lộ trình này.</Text>
        </View> : <AppButton
          label="Tạo lộ trình tiếp theo"
          variant="ai"
          icon="sparkles-outline"
          onPress={() => { setNextWizardSession((current) => current + 1); setNextWizardOpen(true); }}
        />}
      </View> : null}

      {record?.previousRoadmapId && Number.isFinite(roadmapId) && roadmapId > 0 ? <View style={styles.evaluateBlock}>
        <AppButton
          label="Xem lộ trình trước"
          variant="secondary"
          icon="arrow-back-outline"
          onPress={() => navigationService.navigate('RoadmapDetail', { id: record.previousRoadmapId! })}
        />
      </View> : null}

      <RoadmapWizardModal
        key={nextWizardSession}
        visible={nextWizardOpen}
        onClose={() => setNextWizardOpen(false)}
        onCompleted={() => {
          setNextWizardOpen(false);
          void queryClient.invalidateQueries({ queryKey: ['roadmap'] });
          void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
          void roadmapQuery.refetch();
        }}
        goal={profileQuery.data?.goal ?? ''}
        initialStartDate={record ? nextStartDate(record.startDate, record.durationWeeks, dayDetails, evaluation?.createdAt, completedOn) : null}
        initialStep={mergeWizard ? 3 : undefined}
        initialTitle={record?.title ?? ''}
        mergeIntoRoadmapId={mergeWizard ? roadmapId : undefined}
      />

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
        <RoadmapMonthCalendar
          days={branchParentId ? branchDaysQuery.data ?? [] : parentId ? parentDaysQuery.data ?? [] : dayDetails}
          roadmapId={roadmapId}
          startDate={parentId ? parentQuery.data?.startDate : record?.startDate}
          weeks={parentId ? parentQuery.data?.durationWeeks : record?.durationWeeks}
          completedDates={parentId ? parentCompletedDates : completedDates}
          nextPart={nextPart}
          mergedFromDate={parentId ? record?.mergedFromDate ?? (childStart ? addIsoDays(childStart, -1) : null) : record?.mergedFromDate}
          finished={parentId ? true : Boolean(record) && (record!.status === 'COMPLETED' || Boolean(record!.nextRoadmapId))} />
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
  nextBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  waitRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.warningSoft },
  waitText: { flex: 1, ...typography.caption, color: colors.textSecondary, lineHeight: 17 },
});
