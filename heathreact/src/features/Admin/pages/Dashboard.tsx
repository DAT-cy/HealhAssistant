import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { adminService, type AdminDashboard, type AdminUser } from '@/api/services/admin.service';
import { useUserStore } from '@/stores/user';
import {
  AdminHeader,
  AdminPageHeading,
  EmptyState,
  FilterChip,
  Notice,
  SearchField,
  SectionCard,
  StatRow,
  StatusPill,
  type UiTone,
} from '@/components/ui/AdminUI';

type Metric = { key: keyof AdminDashboard; label: string; icon: keyof typeof Ionicons.glyphMap; tone: UiTone };

const metrics: Metric[] = [
  { key: 'totalUsers', label: 'Người dùng', icon: 'people-outline', tone: 'primary' },
  { key: 'activeUsers', label: 'Đang hoạt động', icon: 'pulse-outline', tone: 'success' },
  { key: 'totalDoctors', label: 'Bác sĩ', icon: 'medkit-outline', tone: 'info' },
  { key: 'totalDocuments', label: 'Tài liệu', icon: 'documents-outline', tone: 'warning' },
  { key: 'totalRoadmaps', label: 'Lộ trình AI', icon: 'map-outline', tone: 'primary' },
  { key: 'roadmapsConfirmed', label: 'Đã xác nhận', icon: 'checkmark-circle-outline', tone: 'success' },
];

export default function AdminDashboard() {
  const insets = useSafeAreaInsets();
  const username = useUserStore((state) => state.username);
  const logout = useUserStore((state) => state.logout);
  const [query, setQuery] = useState('');
  const [enabled, setEnabled] = useState<boolean | undefined>();
  const [notice, setNotice] = useState<string | null>(null);
  const dashboard = useQuery({ queryKey: ['admin', 'dashboard'], queryFn: adminService.dashboard });
  const users = useQuery({ queryKey: ['admin', 'users', query, enabled], queryFn: () => adminService.users(query, enabled) });
  const data = dashboard.data;
  const refresh = () => { void dashboard.refetch(); void users.refetch(); };

  const renderStats = (items: Metric[]) => (
    <StatRow items={items.map((metric) => ({ label: metric.label, value: data ? data[metric.key] : 0, tone: metric.tone, icon: metric.icon }))} />
  );

  return (
    <SafeAreaView style={styles.screen}>
      <AdminHeader icon="grid-outline" identity={`Quản trị viên · ${username || 'admin'}`} onLogout={() => void logout()} />
      <ScrollView
        refreshControl={<RefreshControl refreshing={dashboard.isRefetching || users.isRefetching} onRefresh={refresh} tintColor={colors.primary} />}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 104 }]}
      >
        <AdminPageHeading title="Tổng quan hệ thống" subtitle="Số liệu vận hành và quản lý tài khoản." />

        {dashboard.isPending ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.muted}>Đang tải số liệu…</Text>
          </View>
        ) : dashboard.isError ? (
          <Text style={styles.error}>Không thể tải dashboard. Hãy thử lại.</Text>
        ) : (
          <View style={styles.stats}>
            {renderStats(metrics.slice(0, 3))}
            {renderStats(metrics.slice(3))}
          </View>
        )}

        <Notice type="info" text="Cấp quyền bác sĩ để tài khoản vào được khu vực bác sĩ. Người đó cần đăng nhập lại." />
        {notice ? <Notice type="success" text={notice} /> : null}

        <View style={styles.listHead}>
          <Text style={styles.listTitle}>Người dùng</Text>
          <Text style={styles.count}>{users.data?.length ?? 0} bản ghi</Text>
        </View>

        <SearchField value={query} onChangeText={setQuery} placeholder="Tìm tên, email, tài khoản" />

        <View style={styles.chips}>
          <FilterChip label="Tất cả" active={enabled === undefined} onPress={() => setEnabled(undefined)} />
          <FilterChip label="Đang bật" active={enabled === true} onPress={() => setEnabled(true)} tone="success" />
          <FilterChip label="Đã khóa" active={enabled === false} onPress={() => setEnabled(false)} tone="error" />
        </View>

        {users.isPending ? (
          <ActivityIndicator color={colors.primary} style={styles.listLoading} />
        ) : users.data && users.data.length > 0 ? (
          <View style={styles.list}>
            {users.data.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                onChanged={(message) => { setNotice(message); void users.refetch(); void dashboard.refetch(); }}
              />
            ))}
          </View>
        ) : (
          <EmptyState title="Không có tài khoản" message="Thử đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái." />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const roleLabel = (role: AdminUser['role']) => (role === 'ROLE_ADMIN' ? 'Admin' : role === 'ROLE_DOCTOR' ? 'Bác sĩ' : 'Người dùng');

/** Một dòng người dùng: bật/khoá tài khoản và đổi vai trò Người dùng ⇄ Bác sĩ (có bước xác nhận). */
function UserRow({ user, onChanged }: { user: AdminUser; onChanged: (message: string) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = user.displayName || user.username;
  const nextRole: AdminUser['role'] = user.role === 'ROLE_DOCTOR' ? 'ROLE_USER' : 'ROLE_DOCTOR';
  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true); setError(null);
    try { await action(); setConfirming(false); onChanged(message); }
    catch (err) { setError(err instanceof Error && err.message ? err.message : 'Không cập nhật được.'); }
    finally { setBusy(false); }
  };

  return (
    <SectionCard style={styles.userCard}>
      <View style={styles.userTop}>
        <View style={styles.userCopy}>
          <Text style={styles.userName}>{name}</Text>
          <Text style={styles.userMeta}>{user.email || user.username} · {roleLabel(user.role)}</Text>
        </View>
        {user.role === 'ROLE_ADMIN' ? (
          <StatusPill label="ADMIN" tone="primary" />
        ) : (
          <Pressable
            disabled={busy}
            onPress={() => void run(() => adminService.setUserStatus(user.id, !user.enabled), `${user.enabled ? 'Đã khoá' : 'Đã mở'} tài khoản ${name}.`)}
            style={[styles.statusButton, user.enabled ? styles.statusOn : styles.statusOff]}
            accessibilityRole="button"
            accessibilityLabel={`${user.enabled ? 'Khoá' : 'Mở khoá'} ${name}`}
          >
            <Ionicons name={user.enabled ? 'lock-open-outline' : 'lock-closed-outline'} size={13} color={user.enabled ? colors.success : colors.error} />
            <Text style={user.enabled ? styles.statusOnText : styles.statusOffText}>{user.enabled ? 'Đang bật' : 'Đã khóa'}</Text>
          </Pressable>
        )}
      </View>

      {user.role !== 'ROLE_ADMIN' ? (
        confirming ? (
          <View style={styles.confirm}>
            <Text style={styles.confirmText}>
              {nextRole === 'ROLE_DOCTOR'
                ? `Cấp quyền bác sĩ cho ${name}?`
                : `Chuyển ${name} về người dùng thường? Người này sẽ không vào được khu vực bác sĩ.`}
            </Text>
            <View style={styles.confirmActions}>
              <Pressable disabled={busy} onPress={() => setConfirming(false)} style={styles.cancelButton} accessibilityRole="button">
                <Text style={styles.cancelText}>Huỷ</Text>
              </Pressable>
              <Pressable
                disabled={busy}
                onPress={() => void run(() => adminService.setUserRole(user.id, nextRole), `${name} giờ là ${roleLabel(nextRole)}.`)}
                style={styles.confirmButton}
                accessibilityRole="button"
                accessibilityLabel={`Xác nhận đổi vai trò ${name}`}
              >
                {busy ? <ActivityIndicator color={colors.textInverse} /> : <Text style={styles.confirmButtonText}>Xác nhận</Text>}
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => { setError(null); setConfirming(true); }}
            style={styles.roleButton}
            accessibilityRole="button"
            accessibilityLabel={`${nextRole === 'ROLE_DOCTOR' ? 'Đặt làm bác sĩ' : 'Đặt làm người dùng'} ${name}`}
          >
            <Ionicons name={nextRole === 'ROLE_DOCTOR' ? 'medkit-outline' : 'person-outline'} size={15} color={colors.primary} />
            <Text style={styles.roleButtonText}>{nextRole === 'ROLE_DOCTOR' ? 'Đặt làm bác sĩ' : 'Đặt làm người dùng'}</Text>
          </Pressable>
        )
      ) : null}

      {error ? <Text style={styles.roleError}>{error}</Text> : null}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 18, paddingTop: spacing.lg, gap: spacing.lg },
  stats: { gap: spacing.sm },
  loading: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  muted: { ...typography.caption, color: colors.textSecondary },
  error: { ...typography.body, padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.errorSoft, color: colors.error },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xs },
  listTitle: { ...typography.heading3, color: colors.textPrimary },
  count: { ...typography.caption, color: colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  list: { gap: spacing.md },
  listLoading: { marginTop: spacing.lg },

  userCard: { gap: spacing.sm },
  userTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  userCopy: { flex: 1, minWidth: 0, gap: 2 },
  userName: { ...typography.bodyMedium, fontWeight: '700', color: colors.textPrimary },
  userMeta: { ...typography.caption, color: colors.textSecondary },
  statusButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: spacing.md, borderRadius: radius.pill },
  statusOn: { backgroundColor: colors.successSoft },
  statusOff: { backgroundColor: colors.errorSoft },
  statusOnText: { fontSize: 12, fontWeight: '700', color: colors.success },
  statusOffText: { fontSize: 12, fontWeight: '700', color: colors.error },
  roleButton: { minHeight: 44, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: spacing.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised },
  roleButtonText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  confirm: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.warningSoft },
  confirmText: { ...typography.label, color: colors.textPrimary, lineHeight: 19 },
  confirmActions: { flexDirection: 'row', gap: spacing.sm },
  cancelButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  cancelText: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  confirmButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.primary },
  confirmButtonText: { fontSize: 13, fontWeight: '700', color: colors.textInverse },
  roleError: { ...typography.caption, color: colors.error },
});
