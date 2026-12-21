import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { doctorService, type DoctorDashboard as DoctorDashboardData, type DoctorReviewRequest, type StructuredFeedback } from '@/api/services/doctor.service';
import { coachService, type RoadmapDayDetail } from '@/api/services/coach.service';
import { AdminHeader, AdminPageHeading, EmptyState, FilterChip, Notice, StatTile, StatusPill } from '@/components/ui/AdminUI';
import { AdminNavBar, useNavBarPresence, type DoctorTab } from '@/components/ui/AdminNavBar';
import { Pressable } from '@/components/ui/Pressable';
import NotificationBell from '@/components/ui/NotificationBell';
import { useUserStore } from '@/stores/user';
import { useRequestChatUnread, useSyncRequestChats } from '@/stores/reviewChat';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';
import { canDecide, doctorStatusLabel, severityLabel, severityTone, type ReviewAction } from '@/utils/doctorReview';
import ReviewDecisionModal from '../components/ReviewDecisionModal';
import ReviewDetail from '../components/ReviewDetail';
import DiseaseCatalogManager from '@/features/Admin/components/DiseaseCatalogManager';

import { useDoctorTab, type DoctorTabValue } from '@/stores/doctorTab';

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'Tất cả' },
  { value: 'ASSIGNED', label: 'Đã giao' },
  { value: 'IN_REVIEW', label: 'Đang kiểm tra' },
  { value: 'NEED_MORE_INFO', label: 'Chờ bổ sung' },
  { value: 'COMPLETED', label: 'Đã duyệt' },
  { value: 'REJECTED', label: 'Đã từ chối' },
];

/** Chu kỳ tự tải lại danh sách yêu cầu / tổng quan của bác sĩ. */
export const AUTO_REFRESH_MS = 20_000;

const errorMessage = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

export default function DoctorDashboard() {
  const insets = useSafeAreaInsets();
  const logout = useUserStore((state) => state.logout);
  const username = useUserStore((state) => state.username);
  const queryClient = useQueryClient();
  const routeParams = useLocalSearchParams<{ tab?: string; requestId?: string }>();
  const requestedTab = routeParams.tab;
  const requestedRequestId = Number(routeParams.requestId);
  const tab = useDoctorTab((state) => state.tab);
  const setTab = useDoctorTab((state) => state.setTab);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(Number.isFinite(requestedRequestId) && requestedRequestId > 0 ? requestedRequestId : null);

  // Tab dùng chung với menu ở layout; mỗi lần mở trang lại lấy theo tham số route (mặc định Tổng quan).
  useEffect(() => {
    if (requestedTab === 'reviews' || requestedTab === 'diseases') setTab(requestedTab);
    else setTab('overview');
    if (Number.isFinite(requestedRequestId) && requestedRequestId > 0) { setSelectedId(requestedRequestId); setTab('reviews'); }
    // Chỉ chạy khi tham số route đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedTab, requestedRequestId, setTab]);
  const [pendingAction, setPendingAction] = useState<ReviewAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dashboard = useQuery({ queryKey: ['doctor', 'dashboard'], queryFn: doctorService.dashboard, refetchInterval: AUTO_REFRESH_MS });
  const reviews = useQuery({ queryKey: ['doctor', 'reviews', statusFilter], queryFn: () => doctorService.reviews(statusFilter), enabled: tab === 'reviews', refetchInterval: AUTO_REFRESH_MS, refetchOnMount: 'always' });
  const selected = reviews.data?.find((request) => request.id === selectedId) ?? null;
  useSyncRequestChats(reviews.data, 'DOCTOR');

  useEffect(() => {
    void doctorService.heartbeat().then(() => queryClient.invalidateQueries({ queryKey: ['doctor', 'dashboard'] })).catch(() => {});
    const timer = setInterval(() => { void doctorService.heartbeat().catch(() => {}); }, 120000);
    return () => clearInterval(timer);
  }, [queryClient]);

  const refreshDoctorData = () => queryClient.invalidateQueries({ queryKey: ['doctor'] });

  const decide = useMutation({
    mutationFn: ({ id, action, note, structured }: { id: number; action: ReviewAction; note: string; structured?: StructuredFeedback }) => structured ? doctorService.decide(id, action, note, structured) : doctorService.decide(id, action, note),
    onSuccess: (_result, variables) => {
      setPendingAction(null);
      setActionError(null);
      setSelectedId(null);
      setNotice(`Đã gửi quyết định cho yêu cầu #${variables.id}.`);
      void refreshDoctorData();
    },
    onError: (error) => setActionError(errorMessage(error, 'Không thể cập nhật yêu cầu.')),
  });

  const openDecision = (action: ReviewAction) => { setActionError(null); setPendingAction(action); };
  const closeDecision = () => { if (!decide.isPending) { setPendingAction(null); setActionError(null); } };

  const [daysError, setDaysError] = useState<string | null>(null);
  const saveDays = useMutation({
    mutationFn: ({ id, days }: { id: number; days: RoadmapDayDetail[] }) => coachService.doctorSaveRequestDays(id, days),
    onSuccess: () => { setDaysError(null); setNotice('Đã lưu chỉnh sửa lịch tập / món ăn.'); void refreshDoctorData(); },
    onError: (error) => setDaysError(errorMessage(error, 'Không lưu được chỉnh sửa.')),
  });
  const aiReviseDays = useMutation({
    mutationFn: ({ id, instruction }: { id: number; instruction: string }) => coachService.doctorAiReviseRequestDays(id, instruction),
    onSuccess: () => { setDaysError(null); setNotice('AI đã điều chỉnh lịch theo chỉ dẫn của bác sĩ.'); void refreshDoctorData(); },
    onError: (error) => setDaysError(errorMessage(error, 'AI chưa điều chỉnh được, hãy thử lại.')),
  });
  const sendMessage = useMutation({
    mutationFn: ({ id, content }: { id: number; content: string }) => doctorService.sendMessage(id, content),
    onSuccess: () => { setDaysError(null); void refreshDoctorData(); },
    onError: (error) => setDaysError(errorMessage(error, 'Không gửi được tin nhắn.')),
  });

  const changeTab = (next: DoctorTabValue) => { setTab(next); setSelectedId(null); setNotice(null); };
  const online = !!dashboard.data?.online;
  const toProcess = (dashboard.data?.pending ?? 0) + (dashboard.data?.inReview ?? 0);
  const identity = `BS. ${username || 'bác sĩ'}`;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <AdminHeader icon="medkit-outline" identity={identity} onLogout={() => void logout()} />
      <View style={styles.subHeader}>
        <Text style={styles.presence} numberOfLines={1}>{online ? 'Đang trực · hệ thống ưu tiên giao yêu cầu cho bạn' : 'Ngoại tuyến · mở ứng dụng để nhận yêu cầu ưu tiên'}</Text>
        <Text style={styles.greeting} numberOfLines={1}>
          {online ? 'Đang trực' : 'Ngoại tuyến'}
        </Text>
        <NotificationBell tint={colors.primary} testID="doctor-notification-bell" />
      </View>
      <ScrollView
        testID="doctor-scroll"
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 12) + 104 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void refreshDoctorData()} tintColor={colors.primary} />}
      >
        {notice ? <Notice type="success" text={notice} /> : null}
        {tab === 'overview' ? (
          <Overview data={dashboard.data} loading={dashboard.isPending} toProcess={toProcess} onOpenRequests={() => changeTab('reviews')} />
        ) : tab === 'diseases' ? (
          <DiseaseCatalogManager />
        ) : selected ? (
          <ReviewDetail
            request={selected}
            onBack={() => setSelectedId(null)}
            onDecide={openDecision}
            onSaveDays={(days) => saveDays.mutate({ id: selected.id, days })}
            onAiReviseDays={(instruction) => aiReviseDays.mutate({ id: selected.id, instruction })}
            onSendMessage={(content) => sendMessage.mutate({ id: selected.id, content })}
            onStartChat={(content) => decide.mutate({ id: selected.id, action: 'NEED_MORE_INFO', note: content })}
            sendingMessage={sendMessage.isPending}
            savingDays={saveDays.isPending}
            aiRevisingDays={aiReviseDays.isPending}
            daysError={daysError}
          />
        ) : (
          <ReviewList
            data={reviews.data ?? []}
            loading={reviews.isPending}
            error={reviews.isError}
            statusFilter={statusFilter}
            onFilter={setStatusFilter}
            onOpen={(id) => { setNotice(null); setSelectedId(id); }}
          />
        )}
      </ScrollView>
      <ReviewDecisionModal
        action={pendingAction}
        requestId={selected?.id ?? null}
        submitting={decide.isPending}
        error={actionError}
        onCancel={closeDecision}
        onSubmit={(note, structured) => { if (selected && pendingAction) decide.mutate({ id: selected.id, action: pendingAction, note, structured }); }}
      />
      {/* Khi chạy độc lập (test/story) tự dựng menu; trong layout thật menu đã có sẵn. */}
      {!useNavBarPresence() ? <AdminNavBar isDoctor active="dashboard" tab={tab} onSelectTab={changeTab} badge={toProcess} /> : null}
    </SafeAreaView>
  );
}

function Overview({ data, loading, toProcess, onOpenRequests }: { data?: DoctorDashboardData; loading: boolean; toProcess: number; onOpenRequests: () => void }) {
  return (
    <>
      <AdminPageHeading title="Trọng tâm hôm nay" subtitle="Việc cần xử lý và tình trạng kiểm duyệt." />
      {/* Hành động chính ở ngay đầu màn, nằm trong vùng dễ chạm. */}
      <Pressable onPress={onOpenRequests} style={({ pressed }) => [styles.hero, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Xem yêu cầu cần xử lý">
        <View style={styles.heroIcon}><Ionicons name="clipboard-outline" size={22} color={colors.primary} /></View>
        <View style={styles.heroCopy}>
          <Text style={styles.heroLabel}>Cần xử lý</Text>
          <Text style={styles.heroValue}>{toProcess}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.primary} />
      </Pressable>
      {loading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : (
        <>
          <View style={styles.statGrid}>
            <StatTile label="Đang chờ" value={data?.pending ?? 0} tone="warning" icon="time-outline" />
            <StatTile label="Đang kiểm tra" value={data?.inReview ?? 0} tone="primary" icon="search-outline" />
            <StatTile label="Cần bổ sung" value={data?.needMoreInfo ?? 0} tone="info" icon="chatbubble-ellipses-outline" />
            <StatTile label="Đã xác nhận" value={data?.completed ?? 0} tone="success" icon="checkmark-done-outline" />
          </View>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Danh mục bệnh lý</Text>
            <View style={styles.panelRow}>
              <View style={styles.panelStat}><Text style={styles.panelValue}>{data?.managedDiseases ?? 0}</Text><Text style={styles.panelLabel}>Bệnh lý quản lý</Text></View>
              <View style={styles.divider} />
              <View style={styles.panelStat}><Text style={[styles.panelValue, { color: colors.warning }]}>{data?.diseasesRequiringReview ?? 0}</Text><Text style={styles.panelLabel}>Bắt buộc bác sĩ</Text></View>
            </View>
          </View>
        </>
      )}
    </>
  );
}

const STATUS_TONE: Record<string, 'warning' | 'primary' | 'info' | 'success' | 'error' | 'muted'> = {
  PENDING_ASSIGNMENT: 'warning', ASSIGNED: 'warning', IN_REVIEW: 'primary', NEED_MORE_INFO: 'info',
  COMPLETED: 'success', REJECTED: 'error', REVISION_REQUESTED: 'muted',
};

const formatTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : `${date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} ${date.toLocaleDateString('vi-VN')}`;
};

function UnreadChatBadge({ requestId }: { requestId: number }) {
  const unread = useRequestChatUnread(requestId);
  if (!unread) return null;
  return <StatusPill label={`${unread} tin mới`} tone="info" icon="chatbubble-ellipses-outline" />;
}

function ReviewList({ data, loading, error, statusFilter, onFilter, onOpen }: {
  data: DoctorReviewRequest[]; loading: boolean; error: boolean; statusFilter: string; onFilter: (value: string) => void; onOpen: (id: number) => void;
}) {
  return (
    <>
      <AdminPageHeading title="Yêu cầu kiểm tra" subtitle="Chạm vào yêu cầu để xem hồ sơ và quyết định." />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {STATUS_FILTERS.map((filter) => (
          <FilterChip key={filter.value || 'all'} label={filter.label} active={statusFilter === filter.value} onPress={() => onFilter(filter.value)} />
        ))}
      </ScrollView>
      <Text style={styles.resultCount}>{data.length} yêu cầu</Text>
      {loading ? <ActivityIndicator color={colors.primary} /> : error ? (
        <Notice type="error" text="Không tải được danh sách yêu cầu." />
      ) : data.length ? data.map((request) => {
        const tone = STATUS_TONE[request.status] ?? 'muted';
        const codes = (request.diseaseCodes || '').split(',').map((code) => code.trim()).filter(Boolean);
        return (
          <Pressable key={request.id} onPress={() => onOpen(request.id)} style={({ pressed }) => [styles.item, styles.reviewItem, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`Mở yêu cầu ${request.id}`}>
            <View style={styles.itemHeader}>
              <Text style={[styles.itemTitle, { flex: 1 }]}>Yêu cầu #{request.id}</Text>
              <UnreadChatBadge requestId={request.id} />
              {request.priority === 'HIGH' ? <StatusPill label="Ưu tiên" tone="error" /> : null}
              <StatusPill label={doctorStatusLabel(request.status)} tone={canDecide(request) ? tone : 'muted'} />
            </View>
            <Text style={styles.itemMeta}>Người dùng #{request.userId} · {formatTime(request.createdAt)}</Text>
            {codes.length ? <Text style={styles.codes} numberOfLines={1}>{codes.map((code) => code.toUpperCase().startsWith('CUSTOM:') ? `${code.slice(7)} · ngoài danh mục` : code).join(' · ')}</Text> : null}
            <Text style={styles.reason} numberOfLines={2}>{request.reason}</Text>
          </Pressable>
        );
      }) : <EmptyState title="Không có yêu cầu nào" message="Yêu cầu mới sẽ tự hiện ở đây. Kéo xuống để tải lại." />}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  subHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xl - 2, paddingVertical: spacing.sm, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  greeting: { flex: 1, color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  presence: { ...typography.heading3, color: colors.textPrimary },
  content: { padding: spacing.xl - 2, gap: spacing.md },
  loading: { marginVertical: spacing.xl },
  tabRow: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xl - 2, paddingVertical: spacing.sm, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 92, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.primarySoft, backgroundColor: colors.primarySofter, ...shadows.card },
  heroIcon: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  heroCopy: { flex: 1, gap: 2 },
  heroLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  heroValue: { color: colors.primary, fontSize: 32, fontWeight: '700', lineHeight: 38 },
  pressed: { opacity: 0.75 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  panel: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...shadows.card },
  panelTitle: { ...typography.heading3, color: colors.textPrimary },
  panelRow: { flexDirection: 'row', alignItems: 'center' },
  panelStat: { flex: 1, gap: 2 },
  panelValue: { color: colors.textPrimary, fontSize: 22, fontWeight: '700' },
  panelLabel: { color: colors.textSecondary, fontSize: 12 },
  divider: { width: 1, alignSelf: 'stretch', marginHorizontal: spacing.md, backgroundColor: colors.border },
  resultCount: { ...typography.caption, color: colors.textTertiary },
  item: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...shadows.card },
  reviewItem: { borderLeftWidth: 3, borderLeftColor: colors.primary },
  itemHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  itemTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  itemMeta: { color: colors.textSecondary, fontSize: 12 },
  codes: { color: colors.textSecondary, fontSize: 12 },
  reason: { color: colors.textPrimary, fontSize: 13, lineHeight: 19 },
  filters: { gap: spacing.sm },
});
