import React, { useCallback, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import ConfirmDialog, { type ConfirmOptions } from '@/components/ui/ConfirmDialog';
import RoadmapWizardModal from '@/features/Health/components/RoadmapWizardModal';
import ApprovedPlanModal from '@/features/Health/components/ApprovedPlanModal';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { profileService } from '@/api/services/profile.service';
import { personalAssistantService } from '@/api/services/personal-assistant.service';
import { coachService, type RoadmapRecord } from '@/api/services/coach.service';
import { doctorRequestService } from '@/api/services/doctor-request.service';
import { navigationService } from '@/routes';
import { ApiError } from '@/api/client';
import { isOpenReview, userReviewView } from '@/utils/doctorReview';
import type { DoctorReviewRequest } from '@/api/services/doctor.service';
import { notify } from '@/utils/notify';
import { roadmapReadiness } from '@/utils/roadmapReadiness';

/** Bệnh trong hồ sơ: "CODE:TRẠNG_THÁI" → CODE; bệnh tự khai "CUSTOM:Tên[:…]" → "CUSTOM:Tên" để giữ tên. */
export function profileDiseaseCodes(raw: string | null | undefined) {
  // Hồ sơ có thể lưu nhiều mã ngăn cách bằng dấu phẩy, chấm phẩy hoặc xuống dòng → tách giống backend.
  return (raw ?? '').split(/[,;\n]/).map((item) => item.trim()).filter(Boolean).map((item) => { const parts = item.split(':'); return parts[0].toUpperCase() === 'CUSTOM' ? (parts[1] ? `CUSTOM:${parts[1].trim()}` : '') : parts[0].trim(); }).filter(Boolean);
}

type StatusFilter = 'ALL' | 'WAITING' | 'RETURNED' | 'USABLE';

/** Yêu cầu bác sĩ đã trả kết quả cần người dùng xem: yêu cầu sửa, cần bổ sung thông tin, từ chối. */
export const RETURNED_REVIEW_STATUSES = ['REVISION_REQUESTED', 'NEED_MORE_INFO', 'REJECTED'] as const;

export function isReturnedReview(status: string) {
  return (RETURNED_REVIEW_STATUSES as readonly string[]).includes(status);
}

/** Nhãn kết quả bác sĩ trả về. */
export function returnedReviewLabel(status: string) {
  switch (status) {
    case 'REVISION_REQUESTED': return 'Yêu cầu sửa';
    case 'NEED_MORE_INFO': return 'Cần bổ sung thông tin';
    case 'REJECTED': return 'Từ chối';
    default: return 'Đã có kết quả';
  }
}

/** Nhãn trạng thái yêu cầu bác sĩ cho người dùng theo dõi. */
function openReviewLabel(status: string) {
  switch (status) {
    case 'PENDING_ASSIGNMENT': return 'Chờ giao bác sĩ';
    case 'ASSIGNED': return 'Đã giao bác sĩ, chờ xử lý';
    case 'IN_REVIEW': return 'Bác sĩ đang xem';
    case 'NEED_MORE_INFO': return 'Bác sĩ cần thêm thông tin';
    default: return 'Đang xử lý';
  }
}

const statusMeta: Record<string, { label: string; color: string; bg: string }> = {
  ACTIVE: { label: 'Đang hoạt động', color: colors.success, bg: colors.successSoft },
  PAUSED: { label: 'Tạm dừng', color: colors.warning, bg: colors.warningSoft },
  REBUILD_REQUIRED: { label: 'Cần lập lại', color: colors.warning, bg: colors.warningSoft },
  COMPLETED: { label: 'Hoàn thành', color: colors.primary, bg: colors.primarySoft },
  ARCHIVED: { label: 'Đã lưu trữ', color: colors.textSecondary, bg: colors.secondarySoft },
  DRAFT: { label: 'Bản nháp', color: colors.textTertiary, bg: colors.secondarySoft },
};

/**
 * Lộ trình của bạn: danh sách lộ trình + tạo mới.
 * - Lọc theo trạng thái: đang chờ bác sĩ duyệt / dùng được.
 * - Chỉ một lộ trình hoạt động tại một thời điểm; bật cái khác thì hỏi xác nhận đổi.
 */
export default function RoadmapPage() {
  const queryClient = useQueryClient();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardSession, setWizardSession] = useState(0);
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [confirm, setConfirm] = useState<ConfirmOptions | null>(null);
  const [approvedRequestId, setApprovedRequestId] = useState<number | null>(null);

  const profileQuery = useQuery({ queryKey: ['profile', 'me'], queryFn: profileService.getMine });
  const personalQuery = useQuery({ queryKey: ['personal-assistant', 'profile'], queryFn: personalAssistantService.getProfile });
  const historyQuery = useQuery({ queryKey: ['roadmap', 'history'], queryFn: coachService.history });
  const activeQuery = useQuery({ queryKey: ['roadmap', 'active'], queryFn: () => coachService.activeWithFallback() });
  const doctorRequestsQuery = useQuery({ queryKey: ['doctor-requests', 'mine'], queryFn: doctorRequestService.mine });
  const refetchDoctorRequests = doctorRequestsQuery.refetch;
  // Quay lại màn hình thì kiểm tra lại yêu cầu bác sĩ để trạng thái "đang chờ" không bị cũ.
  useFocusEffect(useCallback(() => { void refetchDoctorRequests(); }, [refetchDoctorRequests]));

  const readiness = roadmapReadiness(profileQuery.data, personalQuery.data);
  const setupLoading = profileQuery.isPending || personalQuery.isPending;
  const activeRoadmap = activeQuery.data;
  const goal = profileQuery.data?.goal ?? '';

  // Yêu cầu bác sĩ chưa xong gắn với từng lộ trình -> lộ trình đó coi là "đang chờ duyệt".
  const waitingRoadmapIds = useMemo(() => new Set(
    (doctorRequestsQuery.data ?? [])
      .filter((request) => isOpenReview(request.status) && request.roadmapId != null)
      .map((request) => request.roadmapId as number),
  ), [doctorRequestsQuery.data]);
  const openRequests = (doctorRequestsQuery.data ?? []).filter((request) => isOpenReview(request.status));
  // Yêu cầu đang chờ chưa gắn với lộ trình nào (lộ trình chưa được kích hoạt vì chờ bác sĩ duyệt).
  const pendingOnlyRequests = openRequests.filter((request) => request.roadmapId == null);
  // Kết quả bác sĩ đã trả về cần người dùng xem (kèm nhận xét bác sĩ).
  const returnedRequests = (doctorRequestsQuery.data ?? [])
    .filter((request) => isReturnedReview(request.status))
    .sort((a, b) => Date.parse(b.completedAt ?? b.createdAt) - Date.parse(a.completedAt ?? a.createdAt));
  // Thẻ theo dõi cũ đã bỏ: yêu cầu đang mở nằm ở khối "Đang chờ bác sĩ xác nhận", kết quả ở đúng bộ lọc của nó.
  // Bác sĩ đã duyệt nhưng người dùng chưa chọn phương án/kích hoạt: phải hiện để người dùng làm tiếp.
  const approvedRequests = (doctorRequestsQuery.data ?? [])
    .filter((request) => request.status === 'COMPLETED' && !request.appliedAt)
    .sort((a, b) => Date.parse(b.completedAt ?? b.createdAt) - Date.parse(a.completedAt ?? a.createdAt));

  const roadmapList = useMemo(
    () => (historyQuery.data ?? []).filter((item) => item.status !== 'DRAFT' && item.source !== 'user-draft'),
    [historyQuery.data],
  );
  const filteredList = roadmapList.filter((item) => filter === 'ALL'
    || (filter === 'WAITING' ? waitingRoadmapIds.has(item.id) : !waitingRoadmapIds.has(item.id)));

  const openWizard = () => {
    if (!setupLoading && !readiness.ready) {
      notify.warning('Hoàn thành hồ sơ trước', `Còn thiếu: ${readiness.missing.map((item) => item.label).join(', ')}.`);
      return;
    }
    // Không chặn vì yêu cầu cũ còn mở: mỗi lần tạo là một yêu cầu mới, danh sách vẫn lọc theo user.
    setWizardSession((current) => current + 1);
    setWizardOpen(true);
  };

  const activateMutation = useMutation({
    mutationFn: (id: number) => coachService.activateExisting(id),
    onSuccess: (record) => {
      notify.success('Đã đổi lộ trình hoạt động', record.title);
      void queryClient.invalidateQueries({ queryKey: ['roadmap'] });
    },
    onError: (error) => notify.error('Chưa đổi được lộ trình', error instanceof ApiError ? error.message : 'Vui lòng thử lại.'),
  });

  const requestActivate = (item: RoadmapRecord) => {
    const isActive = item.status === 'ACTIVE' || activeRoadmap?.id === item.id;
    if (isActive) return;
    const current = activeRoadmap?.title;
    const message = current
      ? `Lộ trình "${current}" đang hoạt động. Bạn có muốn đổi sang lộ trình "${item.title}" không? Lộ trình cũ sẽ chuyển sang tạm dừng.`
      : `Bật lộ trình "${item.title}" làm lộ trình đang hoạt động?`;
    setConfirm({
      title: current ? 'Đổi lộ trình hoạt động' : 'Bật lộ trình',
      message,
      confirmLabel: 'Đổi lộ trình',
      onConfirm: () => activateMutation.mutate(item.id),
    });
  };

  const filters: { key: StatusFilter; label: string; count: number }[] = [
    { key: 'ALL', label: 'Tất cả', count: roadmapList.length + pendingOnlyRequests.length },
    { key: 'WAITING', label: 'Đang chờ duyệt', count: roadmapList.filter((item) => waitingRoadmapIds.has(item.id)).length + pendingOnlyRequests.length },
    { key: 'RETURNED', label: 'Kết quả trả về', count: returnedRequests.length },
    { key: 'USABLE', label: 'Dùng được', count: roadmapList.filter((item) => !waitingRoadmapIds.has(item.id)).length + approvedRequests.length },
  ];
  // Thẻ yêu cầu đang chờ chỉ thuộc nhóm "Tất cả" và "Đang chờ duyệt".
  const showPendingRequests = openRequests.length > 0 && (filter === 'ALL' || filter === 'WAITING');
  const showReturnedRequests = returnedRequests.length > 0 && (filter === 'ALL' || filter === 'RETURNED');
  // Thẻ theo dõi cũ đã bỏ; "Kết quả trả về" đã có danh sách riêng bên dưới.
  // Phương án đã duyệt hiện ở "Tất cả" và "Dùng được" (kể cả khi có yêu cầu khác đang chờ).

  return <Screen title="Lộ trình của bạn" subtitle="Danh sách lộ trình và tạo lộ trình mới" activeTab="Roadmap">
    <Card>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Lộ trình của tôi</Text>
          <Text style={styles.headerSubtitle}>
            {activeRoadmap ? `Đang hoạt động: ${activeRoadmap.title}` : 'Chưa có lộ trình nào đang hoạt động.'}
          </Text>
        </View>
        <Pressable
          testID="create-roadmap"
          onPress={openWizard}
          accessibilityRole="button"
          accessibilityLabel="Tạo lộ trình mới"
          hitSlop={8}
          style={{ width: 56, height: 56, flexShrink: 0, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}
        >
          <Ionicons name="add" size={30} color={colors.textInverse} />
        </Pressable>
      </View>
      <View style={styles.filterRow}>
        {filters.map((item) => {
          const selected = filter === item.key;
          return <Pressable
            key={item.key}
            onPress={() => setFilter(item.key)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`Lọc ${item.label}`}
            style={[styles.filterChip, selected && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, selected && styles.filterTextActive]}>{item.label} ({item.count})</Text>
          </Pressable>;
        })}
      </View>
    </Card>

    <RoadmapWizardModal
      key={wizardSession}
      visible={wizardOpen}
      onClose={() => setWizardOpen(false)}
      onCompleted={() => {
        setWizardOpen(false);
        void queryClient.invalidateQueries({ queryKey: ['roadmap'] });
        void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
      }}
      goal={goal}
      knownRequestIds={(doctorRequestsQuery.data ?? []).map((request) => request.id)}
      initialDiseaseCodes={profileDiseaseCodes(profileQuery.data?.diseaseCodes)}
    />

    <ConfirmDialog options={confirm} onClose={() => setConfirm(null)} />
    <ApprovedPlanModal
      requestId={approvedRequestId}
      onClose={() => setApprovedRequestId(null)}
      onActivated={() => {
        setApprovedRequestId(null);
        void queryClient.invalidateQueries({ queryKey: ['roadmap'] });
        void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
      }}
    />



    {showReturnedRequests ? <Card>
      <Text style={styles.pendingHeader}>Kết quả bác sĩ trả về ({returnedRequests.length})</Text>
      <Text style={styles.pendingSub}>Yêu cầu sửa, cần bổ sung thông tin hoặc từ chối kèm đánh giá của bác sĩ.</Text>
      {returnedRequests.map((request) => {
        const meta = request.status === 'REJECTED'
          ? { color: colors.error, bg: colors.errorSoft }
          : { color: colors.warning, bg: colors.warningSoft };
        return <Pressable key={request.id} onPress={() => navigationService.navigate('RoadmapDetail', { requestId: request.id })}
          accessibilityRole="button" accessibilityLabel={`Xem kết quả yêu cầu ${request.id}`}
          style={({ pressed }) => [styles.returnedItem, { borderColor: meta.color }, pressed && { opacity: 0.75 }]}>
          <View style={{ flex: 1 }}>
            <View style={styles.returnedHeader}>
              <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                <Text style={[styles.badgeText, { color: meta.color }]}>{returnedReviewLabel(request.status)}</Text>
              </View>
              <Text style={styles.returnedId}>Yêu cầu #{request.id}</Text>
            </View>
            <Text style={styles.pendingTitle}>{userReviewView(request.status, request.appliedAt, request.previousRequestId).title}</Text>
            {request.doctorNote ? <Text style={styles.returnedNote}>Bác sĩ: {request.doctorNote}</Text> : null}
            {request.completedAt ? <Text style={styles.returnedTime}>Kết luận lúc {new Date(request.completedAt).toLocaleString('vi-VN')}</Text> : null}
          </View>
          <Ionicons name="chevron-forward" size={14} color={meta.color} />
        </Pressable>;
      })}
    </Card> : null}

    {(filter === 'ALL' || filter === 'USABLE') && approvedRequests.length ? <Card>
      <Text style={styles.pendingHeader}>Bác sĩ đã duyệt ({approvedRequests.length})</Text>
      <Text style={styles.pendingSub}>Mở yêu cầu để xem kết luận bác sĩ và chọn phương án bắt đầu lộ trình.</Text>
      {approvedRequests.map((request) => <Pressable key={request.id} onPress={() => navigationService.navigate('RoadmapDetail', { requestId: request.id })}
        accessibilityRole="button" accessibilityLabel={`Xem kết luận bác sĩ của yêu cầu ${request.id}`}
        style={({ pressed }) => [styles.approvedItem, pressed && { opacity: 0.75 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.pendingTitle}>Yêu cầu #{request.id} · Bác sĩ đã duyệt</Text>
          {request.doctorNote ? <Text style={styles.returnedNote}>Bác sĩ: {request.doctorNote}</Text> : null}
          {request.completedAt ? <Text style={styles.returnedTime}>Duyệt lúc {new Date(request.completedAt).toLocaleString('vi-VN')}</Text> : null}
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.success} />
      </Pressable>)}
    </Card> : null}

    {showPendingRequests ? <>
      <Card>
        <Text style={styles.pendingHeader}>Đang chờ bác sĩ xác nhận ({openRequests.length})</Text>
        <Text style={styles.pendingSub}>Lộ trình liên quan bệnh lý cần bác sĩ duyệt trước khi sử dụng.</Text>
        {openRequests.map((request) => <Pressable key={request.id} onPress={() => navigationService.navigate('RoadmapDetail', { requestId: request.id })}
          accessibilityRole="button" accessibilityLabel={`Xem yêu cầu ${request.id}`} style={({ pressed }) => [styles.pendingItem, pressed && { opacity: 0.75 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pendingTitle}>Yêu cầu #{request.id} · {openReviewLabel(request.status)}</Text>
            <Text style={styles.pendingReason} numberOfLines={2}>{request.reason}</Text>
          </View>
          <Ionicons name="chevron-forward" size={14} color={colors.warning} />
        </Pressable>)}
      </Card>
    </> : null}

    {historyQuery.isPending ? <LoadingState label="Đang tải danh sách lộ trình..." /> : null}
    {historyQuery.isError ? <ErrorState message="Không thể tải danh sách lộ trình." onRetry={() => void historyQuery.refetch()} /> : null}

    {!historyQuery.isPending && !historyQuery.isError && filter !== 'RETURNED' && filteredList.length === 0 ? <Card>
      <Text style={styles.emptyTitle}>Chưa có lộ trình nào</Text>
      <Text style={styles.emptyText}>
        {filter === 'ALL' ? 'Bấm dấu + để tạo lộ trình đầu tiên.' : 'Không có lộ trình nào trong mục này.'}
      </Text>
    </Card> : null}

    {filter === 'RETURNED' && returnedRequests.length === 0 ? <Card>
      <Text style={styles.emptyTitle}>Chưa có kết quả trả về</Text>
      <Text style={styles.emptyText}>Khi bác sĩ yêu cầu sửa, cần bổ sung thông tin hoặc từ chối, kết quả sẽ hiện ở đây kèm đánh giá của bác sĩ.</Text>
    </Card> : null}

    {filter === 'RETURNED' ? null : filteredList.map((item) => {
      const waiting = waitingRoadmapIds.has(item.id);
      const isActive = item.status === 'ACTIVE' || activeQuery.data?.id === item.id;
      const meta = waiting
        ? { label: 'Chờ bác sĩ duyệt', color: colors.warning, bg: colors.warningSoft }
        : statusMeta[item.status] ?? { label: 'Tạm dừng', color: colors.textSecondary, bg: colors.secondarySoft };
      const canActivate = !isActive && item.status !== 'ARCHIVED' && item.status !== 'DRAFT';
      return <View key={item.id} style={[styles.item, isActive && { borderColor: colors.primary }]}>
        <Pressable
          onPress={() => navigationService.navigate('RoadmapDetail', { id: item.id })}
          accessibilityRole="button"
          accessibilityLabel={`Xem chi tiết ${item.title}`}
          style={({ pressed }) => [{ padding: 14 }, pressed && { opacity: 0.78 }]}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={styles.itemTitle} numberOfLines={2}>{item.title}</Text>
            <View style={[styles.badge, { backgroundColor: meta.bg }]}>
              <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
            </View>
          </View>
          <Text style={styles.itemOverview} numberOfLines={2}>{item.overview}</Text>
          <View style={styles.itemMetaRow}>
            <Text style={styles.itemMeta}>{item.durationWeeks ?? 0} tuần · Tạo {item.createdAt.slice(0, 10)}</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.primary} />
          </View>
        </Pressable>
        {canActivate ? <Pressable
          onPress={() => requestActivate(item)}
          disabled={activateMutation.isPending}
          accessibilityRole="button"
          accessibilityLabel={`Bật lộ trình ${item.title}`}
          style={({ pressed }) => [styles.activateRow, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="play-circle-outline" size={16} color={colors.primary} />
          <Text style={styles.activateText}>{activeRoadmap ? 'Đổi sang lộ trình này' : 'Bật lộ trình này'}</Text>
        </Pressable> : null}
      </View>;
    })}
  </Screen>;
}

const styles = {
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 } as const,
  headerTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' } as const,
  headerSubtitle: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 4 } as const,
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 } as const,
  filterChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  filterChipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft } as const,
  filterText: { ...typography.caption, color: colors.textSecondary, fontSize: 11 } as const,
  filterTextActive: { color: colors.primary, fontWeight: '800' } as const,
  emptyTitle: { ...typography.heading3, color: colors.textPrimary } as const,
  emptyText: { ...typography.caption, color: colors.textSecondary, lineHeight: 18, marginTop: 6 } as const,
  item: { marginTop: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' } as const,
  itemTitle: { flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: '800' } as const,
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' } as const,
  badgeText: { ...typography.captionBold, fontSize: 10 } as const,
  itemOverview: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 6 } as const,
  itemMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 } as const,
  itemMeta: { flex: 1, color: colors.textSecondary, fontSize: 11 } as const,
  activateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 42, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.primarySoft } as const,
  activateText: { color: colors.primary, fontSize: 12, fontWeight: '800' } as const,
  pendingHeader: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' } as const,
  pendingSub: { marginTop: 4, color: colors.textSecondary, fontSize: 12, lineHeight: 18 } as const,
  pendingItem: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 11, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.warningSoft } as const,
  pendingTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  pendingReason: { marginTop: 3, color: colors.textSecondary, fontSize: 11, lineHeight: 16 } as const,
  returnedItem: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, backgroundColor: colors.surface } as const,
  returnedHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 } as const,
  returnedId: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' } as const,
  returnedNote: { marginTop: 4, color: colors.textPrimary, fontSize: 12, lineHeight: 18 } as const,
  returnedTime: { marginTop: 4, color: colors.textSecondary, fontSize: 11 } as const,
  approvedItem: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.success, backgroundColor: colors.successSoft } as const,
};
