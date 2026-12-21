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
import { useRequestChatUnread, useSyncRequestChats } from '@/stores/reviewChat';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { profileService } from '@/api/services/profile.service';
import { personalAssistantService } from '@/api/services/personal-assistant.service';
import { coachService, type RoadmapRecord } from '@/api/services/coach.service';
import { doctorRequestService } from '@/api/services/doctor-request.service';
import { navigationService } from '@/routes';
import { ApiError } from '@/api/client';
import { canActivateApproved, isOpenReview } from '@/utils/doctorReview';
import type { DoctorReviewRequest } from '@/api/services/doctor.service';
import { notify } from '@/utils/notify';
import { roadmapReadiness } from '@/utils/roadmapReadiness';

/** Bệnh trong hồ sơ: "CODE:TRẠNG_THÁI" → CODE; bệnh tự khai "CUSTOM:Tên[:…]" → "CUSTOM:Tên" để giữ tên. */
export function profileDiseaseCodes(raw: string | null | undefined) {
  // Hồ sơ có thể lưu nhiều mã ngăn cách bằng dấu phẩy, chấm phẩy hoặc xuống dòng → tách giống backend.
  return (raw ?? '').split(/[,;\n]/).map((item) => item.trim()).filter(Boolean).map((item) => { const parts = item.split(':'); return parts[0].toUpperCase() === 'CUSTOM' ? (parts[1] ? `CUSTOM:${parts[1].trim()}` : '') : parts[0].trim(); }).filter(Boolean);
}

type StatusFilter = 'ALL' | 'WAITING' | 'USABLE';

/** Huy hiệu số tin nhắn trao đổi chưa đọc của MỘT yêu cầu; không có tin mới thì không hiện gì. */
function UnreadChatBadge({ requestId }: { requestId: number }) {
  const unread = useRequestChatUnread(requestId);
  if (!unread) return null;
  return <View style={styles.chatBadge}>
    <Ionicons name="chatbubble-ellipses-outline" size={11} color={colors.aiAccent} />
    <Text style={styles.chatBadgeText}>{unread} tin mới</Text>
  </View>;
}

/** Nhãn trạng thái yêu cầu bác sĩ cho người dùng theo dõi. */
function openReviewLabel(status: string) {
  switch (status) {
    case 'PENDING_ASSIGNMENT': return 'Chờ giao bác sĩ';
    case 'ASSIGNED': return 'Đã giao bác sĩ, chờ xử lý';
    case 'IN_REVIEW': return 'Bác sĩ đang xem';
    case 'NEED_MORE_INFO': return 'Bác sĩ cần thêm thông tin';
    case 'REVISION_REQUESTED': return 'AI đang điều chỉnh theo góp ý bác sĩ';
    default: return 'Đang xử lý';
  }
}

/** Yêu cầu còn đang xử lý (bác sĩ hoặc AI) trước khi người dùng dùng được kết quả. */
function isPendingForUser(status: string) {
  return isOpenReview(status) || status === 'REVISION_REQUESTED';
}

/** Nhãn kết luận của yêu cầu đã xử lý xong. */
function reviewResultLabel(request: DoctorReviewRequest) {
  switch (request.status) {
    case 'COMPLETED': return request.appliedAt ? 'Bác sĩ đã duyệt' : 'Bác sĩ đã duyệt · chưa bắt đầu';
    case 'REJECTED': return 'Bác sĩ từ chối';
    case 'REFERRED': return 'Cần đến cơ sở y tế';
    case 'POLICY_CHANGED': return 'Không cần duyệt nữa';
    default: return 'Đã xử lý';
  }
}

/** Màu thẻ theo kết luận: duyệt xanh, từ chối đỏ, chuyển cơ sở xanh dương, còn lại trung tính. */
function decidedStyle(status: string) {
  switch (status) {
    case 'COMPLETED': return { borderColor: colors.success, backgroundColor: colors.successSoft };
    case 'REJECTED': return { borderColor: colors.error, backgroundColor: colors.errorSoft };
    case 'REFERRED': return { borderColor: colors.info, backgroundColor: colors.infoSoft };
    default: return { borderColor: colors.borderStrong, backgroundColor: colors.secondarySoft };
  }
}

/**
 * Danh sách lộ trình xếp thành nhánh: mỗi lộ trình gốc là một hàng, mọi lộ trình nối tiếp
 * (dù nối dài bao nhiêu đời) đều nằm phẳng ở MỘT cấp thụt dưới gốc của nó để danh sách không bị rối.
 * `stage` là thứ tự thật trong chuỗi (1, 2, 3...) chỉ dùng để hiện nhãn, không dùng để thụt lề.
 */
function roadmapTree(items: RoadmapRecord[]) {
  const ids = new Set(items.map((item) => item.id));
  const childrenOf = new Map<number, RoadmapRecord[]>();
  const roots: RoadmapRecord[] = [];
  for (const item of items) {
    if (item.previousRoadmapId != null && ids.has(item.previousRoadmapId)) {
      childrenOf.set(item.previousRoadmapId, [...(childrenOf.get(item.previousRoadmapId) ?? []), item]);
    } else {
      roots.push(item);
    }
  }
  const rows: { item: RoadmapRecord; depth: number; stage: number; lines: boolean[] }[] = [];
  roots.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).forEach((root) => {
    rows.push({ item: root, depth: 0, stage: 0, lines: [] });
    // Gom hết con cháu của gốc thành một danh sách phẳng; visited để chuỗi dữ liệu lỗi không gây lặp vô hạn.
    const descendants: { item: RoadmapRecord; stage: number }[] = [];
    const visited = new Set<number>([root.id]);
    const queue: { item: RoadmapRecord; stage: number }[] = (childrenOf.get(root.id) ?? []).map((item) => ({ item, stage: 1 }));
    while (queue.length > 0) {
      const next = queue.shift()!;
      if (visited.has(next.item.id)) continue;
      visited.add(next.item.id);
      descendants.push(next);
      for (const child of childrenOf.get(next.item.id) ?? []) queue.push({ item: child, stage: next.stage + 1 });
    }
    descendants.sort((a, b) => a.stage - b.stage || a.item.createdAt.localeCompare(b.item.createdAt));
    descendants.forEach((child, index) => {
      rows.push({ item: child.item, depth: 1, stage: child.stage, lines: [index < descendants.length - 1] });
    });
  });
  return rows;
}

const statusMeta: Record<string, { label: string; color: string; bg: string }> = {
  // Lộ trình đang chạy dùng màu xanh lá; lộ trình đã kết thúc cũng xanh nhưng là trạng thái "Hoàn thành".
  ACTIVE: { label: 'Đang hoạt động', color: colors.success, bg: colors.successSoft },
  PENDING: { label: 'Chờ bắt đầu', color: colors.primary, bg: colors.primarySoft },
  PAUSED: { label: 'Tạm dừng', color: colors.warning, bg: colors.warningSoft },
  REBUILD_REQUIRED: { label: 'Cần lập lại', color: colors.warning, bg: colors.warningSoft },
  COMPLETED: { label: 'Hoàn thành', color: colors.success, bg: colors.successSoft },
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

  // Yêu cầu bác sĩ chưa xong gắn với từng lộ trình (kể cả phần lộ trình tiếp theo sẽ ghép vào) -> lộ trình đó coi là "đang chờ duyệt".
  const waitingRoadmapIds = useMemo(() => new Set(
    (doctorRequestsQuery.data ?? [])
      .filter((request) => isOpenReview(request.status))
      .flatMap((request) => [request.roadmapId, request.mergeIntoRoadmapId])
      .filter((id): id is number => id != null),
  ), [doctorRequestsQuery.data]);
  // Mọi yêu cầu của người dùng, bất kỳ trạng thái nào, đều hiện ở màn này.
  // Chỉ yêu cầu thuộc "lộ trình tiếp theo" (mergeIntoRoadmapId) mới là nhánh con dưới lộ trình cha;
  // yêu cầu tạo ra lộ trình (chỉ có roadmapId) không phải con nên đứng riêng như thẻ thường.
  const requestsByRoadmap = useMemo(() => {
    const map = new Map<number, DoctorReviewRequest[]>();
    for (const request of doctorRequestsQuery.data ?? []) {
      if (request.mergeIntoRoadmapId == null) continue;
      map.set(request.mergeIntoRoadmapId, [...(map.get(request.mergeIntoRoadmapId) ?? []), request]);
    }
    return map;
  }, [doctorRequestsQuery.data]);
  const standaloneRequests = (doctorRequestsQuery.data ?? [])
    .filter((request) => request.mergeIntoRoadmapId == null)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  // Yêu cầu đang chờ bác sĩ xử lý: đang mở hoặc AI đang điều chỉnh lại theo yêu cầu sửa.
  const pendingOnlyRequests = standaloneRequests.filter((request) => isPendingForUser(request.status));
  // Yêu cầu đã có kết luận (duyệt, từ chối, chuyển cơ sở, không cần duyệt nữa) đứng riêng: hiện ở "Tất cả" và "Dùng được".
  // Đã áp dụng xong (đã có lộ trình chạy) thì không hiện lại nữa – lộ trình đã nằm trong danh sách bên dưới.
  const decidedOnlyRequests = standaloneRequests
    .filter((request) => !isPendingForUser(request.status) && request.appliedAt == null);
  // Huy hiệu "tin mới" theo từng yêu cầu: dựng lại từ tin nhắn đã lưu khi mở app sau.
  useSyncRequestChats(doctorRequestsQuery.data, 'USER');
  // Thẻ theo dõi cũ đã bỏ: yêu cầu đang mở nằm ở khối "Đang chờ bác sĩ xác nhận", kết quả xem ở trang chi tiết của nó.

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

  // Bác sĩ đã duyệt và phương án người dùng chọn đã được lưu → kích hoạt thẳng, không bắt chọn lại.
  const activateApprovedMutation = useMutation({
    mutationFn: (requestId: number) => coachService.activateApproved(requestId),
    onSuccess: () => {
      notify.success('Lộ trình đã sẵn sàng', 'Mở lộ trình để bắt đầu tập theo phương án bác sĩ duyệt.');
      void queryClient.invalidateQueries({ queryKey: ['roadmap'] });
      void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
    },
    onError: (error) => notify.error('Chưa kích hoạt được', error instanceof ApiError ? error.message : 'Vui lòng thử lại.'),
  });

  /** Mở phương án đã duyệt: đã lưu phương án chọn thì kích hoạt luôn, chưa có mới mở màn chọn. */
  const startApproved = (request: DoctorReviewRequest) => {
    if (canActivateApproved(request) && !activateApprovedMutation.isPending) {
      activateApprovedMutation.mutate(request.id);
      return;
    }
    setApprovedRequestId(request.id);
  };

  const requestActivate = (item: RoadmapRecord) => {
    const isActive = item.status === 'ACTIVE' || activeRoadmap?.id === item.id;
    if (isActive) return;
    const current = activeRoadmap?.title;
    const message = current
      ? `Lộ trình "${current}" đang hoạt động. Nếu kích hoạt lộ trình "${item.title}", lộ trình "${current}" sẽ chuyển sang tạm dừng và bạn sẽ đi theo lộ trình "${item.title}". Bạn có đồng ý không?`
      : `Bật lộ trình "${item.title}" làm lộ trình đang hoạt động?`;
    setConfirm({
      title: current ? 'Đổi lộ trình hoạt động' : 'Bật lộ trình',
      message,
      confirmLabel: current ? 'Đồng ý, chuyển lộ trình' : 'Bật lộ trình',
      onConfirm: () => activateMutation.mutate(item.id),
    });
  };

  const filters: { key: StatusFilter; label: string; count: number }[] = [
    { key: 'ALL', label: 'Tất cả', count: roadmapList.length + standaloneRequests.length },
    { key: 'WAITING', label: 'Đang chờ duyệt', count: roadmapList.filter((item) => waitingRoadmapIds.has(item.id)).length + pendingOnlyRequests.length },
    { key: 'USABLE', label: 'Dùng được', count: roadmapList.filter((item) => !waitingRoadmapIds.has(item.id)).length + decidedOnlyRequests.length },
  ];
  // Yêu cầu đang chờ đã nằm dưới lộ trình của nó trong cây; chỉ hiện khối riêng khi chưa gắn lộ trình nào.
  const showPendingRequests = pendingOnlyRequests.length > 0 && (filter === 'ALL' || filter === 'WAITING');
  // Yêu cầu đã có kết luận hiện ở "Tất cả" và "Dùng được" (kể cả khi có yêu cầu khác đang chờ).
  const showDecidedRequests = decidedOnlyRequests.length > 0 && (filter === 'ALL' || filter === 'USABLE');

  return <Screen title="Lộ trình của bạn" subtitle="Danh sách lộ trình và tạo lộ trình mới" activeTab="Roadmap">
    <Card>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Lộ trình của tôi</Text>
          <Text style={styles.headerSubtitle}>
            {activeRoadmap ? 'Có lộ trình đang hoạt động' : 'Chưa có lộ trình nào đang hoạt động.'}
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
      {/* Lộ trình hiện tại: luôn nằm ngay trên cùng và bấm là mở, kể cả khi danh sách dài hoặc đang lọc. */}
      {activeRoadmap ? <Pressable
        onPress={() => navigationService.navigate('RoadmapDetail', { id: activeRoadmap.id })}
        accessibilityRole="button"
        accessibilityLabel={`Mở lộ trình đang hoạt động ${activeRoadmap.title}`}
        style={({ pressed }) => [styles.activeBanner, pressed && { opacity: 0.75 }]}
      >
        <View style={styles.activeDotWrap}>
          <Ionicons name="play" size={12} color={colors.textInverse} />
        </View>
        <View style={styles.activeBannerBody}>
          <Text style={styles.activeBannerLabel}>ĐANG ĐI THEO</Text>
          <Text style={styles.activeBannerTitle} numberOfLines={1}>{activeRoadmap.title}</Text>
          <Text style={styles.activeBannerMeta} numberOfLines={1}>
            Lộ trình #{activeRoadmap.id} · {activeRoadmap.durationWeeks ?? 0} tuần
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.success} />
      </Pressable> : null}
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



    {showPendingRequests ? pendingOnlyRequests.map((request) => <Pressable key={request.id} onPress={() => navigationService.navigate('RoadmapDetail', { requestId: request.id })}
      accessibilityRole="button" accessibilityLabel={`Xem yêu cầu ${request.id}`}
      style={({ pressed }) => [styles.pendingItem, { marginTop: 10 }, pressed && { opacity: 0.75 }]}>
      <View style={{ flex: 1 }}>
        <View style={styles.pendingTitleRow}>
          <Text style={styles.pendingTitle} numberOfLines={1}>Yêu cầu #{request.id} · {openReviewLabel(request.status)}</Text>
          <UnreadChatBadge requestId={request.id} />
        </View>
        <Text style={styles.pendingReason} numberOfLines={2}>{request.reason}</Text>
      </View>
      <Ionicons name="chevron-forward" size={14} color={colors.warning} />
    </Pressable>) : null}

    {showDecidedRequests ? decidedOnlyRequests.map((request) => {
      // Đã duyệt nhưng chưa áp dụng → có nút kích hoạt ngay trên thẻ.
      const readyToActivate = request.status === 'COMPLETED' && !request.appliedAt;
      // Đã lưu phương án chọn → nút kích hoạt thẳng; chưa có → mở màn chọn phương án.
      const direct = canActivateApproved(request);
      const activating = direct && activateApprovedMutation.isPending;
      return <View key={`decided-${request.id}`} style={[styles.pendingItem, styles.decidedCard, decidedStyle(request.status)]}>
      <Pressable onPress={() => navigationService.navigate('RoadmapDetail', { requestId: request.id })}
        accessibilityRole="button" accessibilityLabel={`Xem yêu cầu ${request.id}`}
        style={({ pressed }) => [styles.decidedOpen, pressed && { opacity: 0.75 }]}>
        <View style={{ flex: 1 }}>
          <View style={styles.pendingTitleRow}>
            <Text style={styles.pendingTitle} numberOfLines={1}>Yêu cầu #{request.id} · {reviewResultLabel(request)}</Text>
            <UnreadChatBadge requestId={request.id} />
          </View>
          <Text style={styles.pendingReason} numberOfLines={2}>{request.reason}</Text>
        </View>
        <Ionicons name="chevron-forward" size={14} color={decidedStyle(request.status).borderColor as string} />
      </Pressable>
      {readyToActivate ? <Pressable
        onPress={() => startApproved(request)}
        disabled={activating}
        accessibilityRole="button"
        accessibilityLabel={`Kích hoạt lộ trình của yêu cầu ${request.id}`}
        style={({ pressed }) => [styles.activateRow, (pressed || activating) && { opacity: 0.7 }]}
      >
        <Ionicons name="play-circle-outline" size={16} color={colors.success} />
        <Text style={[styles.activateText, { color: colors.success }]}>{activating ? 'Đang kích hoạt…' : direct ? 'Kích hoạt lộ trình này' : 'Chọn phương án để bắt đầu'}</Text>
      </Pressable> : null}
    </View>;
    }) : null}

    {historyQuery.isPending ? <LoadingState label="Đang tải danh sách lộ trình..." /> : null}
    {historyQuery.isError ? <ErrorState message="Không thể tải danh sách lộ trình." onRetry={() => void historyQuery.refetch()} /> : null}

    {!historyQuery.isPending && !historyQuery.isError && filteredList.length === 0 ? <Card>
      <Text style={styles.emptyTitle}>Chưa có lộ trình nào</Text>
      <Text style={styles.emptyText}>
        {filter === 'ALL' ? 'Bấm dấu + để tạo lộ trình đầu tiên.' : 'Không có lộ trình nào trong mục này.'}
      </Text>
    </Card> : null}

    {roadmapTree(filteredList).map(({ item, depth, stage, lines }) => {
      const waiting = waitingRoadmapIds.has(item.id);
      const isActive = item.status === 'ACTIVE' || activeQuery.data?.id === item.id;
      const meta = waiting
        ? { label: 'Chờ bác sĩ duyệt', color: colors.warning, bg: colors.warningSoft }
        : statusMeta[item.status] ?? { label: 'Tạm dừng', color: colors.textSecondary, bg: colors.secondarySoft };
      // Chỉ lộ trình đã hoàn thành và lộ trình đang chờ bác sĩ duyệt mới không có nút kích hoạt.
      const canActivate = !isActive && !waiting && item.status !== 'COMPLETED';
      const pendingChildren = requestsByRoadmap.get(item.id) ?? [];
      return <View key={item.id} style={styles.treeRow}>
        {depth > 0 ? <View style={[styles.treeBranch, { left: (depth - 1) * 30 }]}>
          <View style={styles.treeLineTop} />
          <View style={styles.treeDot} />
          {lines[depth - 1] ? <View style={styles.treeLineBottom} /> : null}
        </View> : null}
        <View style={[styles.itemWrap, { marginLeft: depth * 30 }, isActive && styles.itemActive]}>
        {/* Vạch màu trạng thái bên trái: phân biệt nhanh các lộ trình có tên giống nhau. */}
        <View style={[styles.itemAccent, { backgroundColor: meta.color }]} />
        <Pressable
          onPress={() => navigationService.navigate('RoadmapDetail', { id: item.id })}
          accessibilityRole="button"
          accessibilityLabel={`Xem chi tiết ${item.title}`}
          style={({ pressed }) => [{ padding: 14 }, pressed && { opacity: 0.78 }]}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ flex: 1, gap: 4 }}>
              {/* Số lộ trình + giai đoạn: nhiều lộ trình cùng tên vẫn biết đang xem cái nào. */}
              <View style={styles.chipRow}>
                <View style={styles.idChip}>
                  <Text style={styles.idChipText} numberOfLines={1}>Lộ trình #{item.id}</Text>
                </View>
                <View style={[styles.stageChip, { backgroundColor: meta.bg }]}>
                  <Text style={[styles.stageText, { color: meta.color }]} numberOfLines={1}>Giai đoạn {stage + 1}</Text>
                </View>
                {isActive ? <View style={styles.activeChip}>
                  <Ionicons name="play" size={8} color={colors.textInverse} />
                  <Text style={styles.activeChipText} numberOfLines={1}>Đang dùng</Text>
                </View> : null}
              </View>
              <Text style={styles.itemTitle} numberOfLines={2}>{item.title}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: meta.bg }]}>
              <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
            </View>
          </View>
          {item.previousRoadmapId ? <View style={styles.chainRow}>
            <Ionicons name="git-branch-outline" size={13} color={colors.primary} />
            <Text style={styles.chainText} numberOfLines={1}>Nối tiếp lộ trình #{item.previousRoadmapId}</Text>
          </View> : null}
          {item.nextRoadmapId ? <View style={styles.chainRow}>
            <Ionicons name="arrow-forward-circle-outline" size={13} color={colors.success} />
            <Text style={styles.chainText} numberOfLines={1}>Đã có lộ trình tiếp theo #{item.nextRoadmapId}</Text>
          </View> : null}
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
          <Text style={styles.activateText}>{activeRoadmap ? 'Kích hoạt lộ trình này' : 'Bật lộ trình này'}</Text>
        </Pressable> : null}
        </View>
        {pendingChildren.map((request) => {
          // Đã ghép xong thì không hiện thẻ nữa – phần lộ trình mới đã là nhánh con trong danh sách bên dưới.
          if (request.status === 'COMPLETED' && request.appliedAt) return null;
          const approved = request.status === 'COMPLETED';
          const tint = approved ? colors.success : colors.warning;
          const title = approved ? 'Bác sĩ đã duyệt · chờ ghép' : openReviewLabel(request.status);
          return <View key={`pending-${request.id}`} style={styles.treeRow}>
            <View style={[styles.treeBranch, { left: depth * 30 }]}>
              <View style={styles.treeLineTop} />
              <View style={[styles.treeDot, { borderColor: tint }]} />
            </View>
            <Pressable onPress={() => navigationService.navigate('RoadmapDetail', { requestId: request.id })}
              accessibilityRole="button" accessibilityLabel={approved ? `Xem kết luận bác sĩ của yêu cầu ${request.id}` : `Xem yêu cầu ${request.id}`}
              style={({ pressed }) => [styles.pendingItem, styles.itemChild, { marginLeft: (depth + 1) * 30 }, approved && { borderColor: colors.success, backgroundColor: colors.successSoft }, pressed && { opacity: 0.75 }]}>
              <View style={{ flex: 1 }}>
                <View style={styles.pendingTitleRow}>
                  <Text style={styles.pendingTitle} numberOfLines={1}>Yêu cầu #{request.id} · {title}</Text>
                  <UnreadChatBadge requestId={request.id} />
                </View>
                <Text style={styles.pendingReason} numberOfLines={2}>{approved
                  ? 'Mở để xem kết luận bác sĩ và chọn phương án bắt đầu.'
                  : request.mergeIntoRoadmapId ? 'Lộ trình tiếp theo ghép vào lộ trình này' : request.reason}</Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={tint} />
            </Pressable>
          </View>;
        })}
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
  itemChild: { marginTop: 0 } as const,
  itemWrap: { marginTop: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' } as const,
  // Lộ trình đang dùng: viền đậm + nền xanh nhạt để nhìn ra ngay trong danh sách.
  itemActive: { borderWidth: 2, borderColor: colors.success, backgroundColor: colors.successSoft } as const,
  activeChip: { flexDirection: 'row', alignItems: 'center', flexShrink: 0, gap: 3, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: colors.success } as const,
  activeChipText: { color: colors.textInverse, fontSize: 9, fontWeight: '800', letterSpacing: 0.2 } as const,
  activeBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.success, backgroundColor: colors.successSoft } as const,
  activeBannerBody: { flex: 1 } as const,
  activeBannerLabel: { color: colors.success, fontSize: 10, fontWeight: '800', letterSpacing: 0.4 } as const,
  activeBannerTitle: { marginTop: 2, color: colors.textPrimary, fontSize: 14, fontWeight: '800' } as const,
  activeBannerMeta: { marginTop: 2, color: colors.textSecondary, fontSize: 11 } as const,
  activeDotWrap: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.success } as const,
  itemAccent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 } as const,
  stageChip: { alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill } as const,
  stageText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.2 } as const,
  chipRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap', gap: 4 } as const,
  idChip: { flexShrink: 0, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: colors.primarySoft } as const,
  idChipText: { color: colors.primary, fontSize: 9, fontWeight: '700', letterSpacing: 0.2 } as const,
  treeRow: { position: 'relative' } as const,
  treeBranch: { position: 'absolute', top: 0, bottom: 0, width: 30 } as const,
  treeLineTop: { position: 'absolute', left: 9, top: 0, height: '50%', width: 2, backgroundColor: colors.primary, opacity: 0.4 } as const,
  treeLineBottom: { position: 'absolute', left: 9, top: '50%', bottom: 0, width: 2, backgroundColor: colors.primary, opacity: 0.4 } as const,
  treeDot: { position: 'absolute', left: 5, top: '50%', marginTop: -5, width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.background } as const,
  itemTitle: { flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: '800' } as const,
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' } as const,
  badgeText: { ...typography.captionBold, fontSize: 10 } as const,
  itemOverview: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 6 } as const,
  itemMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 } as const,
  chainRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 } as const,
  chainText: { flex: 1, color: colors.primary, fontSize: 11, fontWeight: '700' } as const,
  itemMeta: { flex: 1, color: colors.textSecondary, fontSize: 11 } as const,
  activateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 42, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.primarySoft } as const,
  activateText: { color: colors.primary, fontSize: 12, fontWeight: '800' } as const,
  pendingHeader: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' } as const,
  pendingSub: { marginTop: 4, color: colors.textSecondary, fontSize: 12, lineHeight: 18 } as const,
  pendingItem: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 11, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.warningSoft } as const,
  decidedCard: { flexDirection: 'column', alignItems: 'stretch', gap: 0, padding: 0, overflow: 'hidden' } as const,
  decidedOpen: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11 } as const,
  pendingTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  pendingTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' } as const,
  chatBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.aiAccentSoft } as const,
  chatBadgeText: { color: colors.aiAccent, fontSize: 10, fontWeight: '800' } as const,
  pendingReason: { marginTop: 3, color: colors.textSecondary, fontSize: 11, lineHeight: 16 } as const,
};
