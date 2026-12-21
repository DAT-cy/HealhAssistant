import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import { Pressable } from '@/components/ui/Pressable';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { coachService, type RoadmapDay, type RoadmapPlanSlot, type RoadmapRecord } from '@/api/services/coach.service';
import { notify } from '@/utils/notify';
import { colors, radius } from '@/theme/tokens';
import RunEvidencePanel from '@/features/Health/components/RunEvidencePanel';
import SlotActivitySummary from '@/features/Health/components/SlotActivitySummary';

function shortTime(value: string) {
  return value.slice(0, 5);
}

/**
 * Mở ứng dụng chạy bộ/đi bộ bên ngoài: thử URL scheme trước, không mở được thì mở trang tải app.
 * Không có app nào thì người dùng vẫn theo dõi được trong app (phương án phụ).
 */
async function openRunningApp() {
  const schemes = Platform.OS === 'ios' ? ['strava://', 'nike://'] : ['strava://', 'nike://'];
  for (const scheme of schemes) {
    try {
      if (await Linking.canOpenURL(scheme)) { await Linking.openURL(scheme); return true; }
    } catch { /* thử scheme kế tiếp */ }
  }
  const store = Platform.OS === 'ios' ? 'https://apps.apple.com/app/strava-run-hike-walk/id426826309' : 'https://play.google.com/store/apps/details?id=com.strava';
  try { await Linking.openURL(store); return false; } catch { notify.error('Không mở được ứng dụng', 'Bạn vẫn có thể theo dõi trong app.'); return false; }
}

/** Mục tiêu của buổi (JSON do AI lập) → các chỉ số để nhắc lại trên đầu trang. */
function targetChips(slot: RoadmapPlanSlot): string[] {
  if (!slot.targetJson) return [];
  try {
    const target = JSON.parse(slot.targetJson) as { distanceKm?: number | null; steps?: number | null; durationMinutes?: number | null; intensity?: string | null };
    return [
      target.distanceKm ? `${target.distanceKm.toFixed(1)} km` : null,
      target.steps ? `${target.steps.toLocaleString('vi-VN')} bước` : null,
      target.durationMinutes ? `${target.durationMinutes} phút` : null,
      target.intensity ?? null,
    ].filter((item): item is string => Boolean(item));
  } catch { return []; }
}

/**
 * Trang riêng cho buổi chạy bộ/đi bộ: mở app chạy bộ, chọn ảnh kết quả và gửi AI xác nhận hoàn thành.
 * Tách khỏi thẻ buổi tập để thẻ ngoài không còn nút chọn ảnh/gửi AI.
 */
export default function RunningEvidencePage() {
  const { id, slot: slotParam, date } = useLocalSearchParams<{ id?: string; slot?: string; date?: string }>();
  const roadmapId = Number(id);
  const slotId = Number(slotParam);
  const dateIso = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  const queryClient = useQueryClient();

  const roadmapQuery = useQuery({
    queryKey: ['roadmap', 'detail', roadmapId],
    queryFn: () => coachService.getRoadmap(roadmapId),
    enabled: Number.isFinite(roadmapId) && roadmapId > 0,
  });
  const dayQuery = useQuery({
    queryKey: ['roadmap', 'schedule', roadmapId, 'day', dateIso],
    queryFn: () => coachService.scheduleDay(roadmapId, dateIso!),
    enabled: Boolean(dateIso) && Number.isFinite(roadmapId) && roadmapId > 0,
  });

  const roadmap = roadmapQuery.data as RoadmapRecord | undefined;
  const day = dayQuery.data as RoadmapDay | undefined;
  const slot = day?.slots.find((item) => item.id === slotId);

  // Mỗi lần mở trang: hỏi quyền vị trí (iPhone/Expo Go/trình duyệt) và kiểm tra tín hiệu GPS.
  const [gpsStatus, setGpsStatus] = useState('Đang xin quyền vị trí...');
  const [gpsReady, setGpsReady] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const requestGps = useCallback(async () => {
    setGpsBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setGpsReady(false);
        setGpsStatus(Platform.OS === 'web'
          ? 'Chưa cấp quyền vị trí · cho phép trình duyệt truy cập vị trí'
          : 'Chưa cấp quyền vị trí · Cài đặt iPhone > Expo Go/Health Assistant > Vị trí');
        return;
      }
      setGpsStatus('Đã cấp quyền · đang chờ tín hiệu GPS...');
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setGpsReady(true);
      const accuracy = current.coords.accuracy;
      setGpsStatus(accuracy != null && accuracy > 50
        ? `GPS yếu · sai số ±${Math.round(accuracy)} m, đứng nơi thoáng để đo chính xác`
        : `GPS sẵn sàng${accuracy != null ? ` · sai số ±${Math.round(accuracy)} m` : ''}`);
    } catch {
      setGpsReady(false);
      setGpsStatus('Chưa lấy được tín hiệu GPS · kiểm tra quyền vị trí');
    } finally {
      setGpsBusy(false);
    }
  }, []);
  useEffect(() => { void requestGps(); }, [requestGps]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'schedule', roadmapId] });
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'progress', roadmapId] });
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'active'] });
    void dayQuery.refetch();
  };

  const loading = roadmapQuery.isPending || dayQuery.isPending;
  const failed = roadmapQuery.isError || dayQuery.isError;

  return <Screen title="Chạy bộ" subtitle={slot ? `${shortTime(slot.startTime)} – ${shortTime(slot.endTime)} · ${slot.activity}` : 'Mở app, gửi ảnh kết quả để AI xác nhận'} showBack>
    {loading ? <LoadingState label="Đang tải buổi tập..." /> : null}
    {failed ? <ErrorState message="Không tải được buổi tập này." onRetry={() => { void roadmapQuery.refetch(); void dayQuery.refetch(); }} /> : null}

    {!loading && !failed && !slot ? <Card>
      <View style={styles.emptyRow}>
        <Ionicons name="alert-circle-outline" size={22} color={colors.textTertiary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.emptyTitle}>Không tìm thấy buổi tập</Text>
          <Text style={styles.emptyText}>Buổi tập có thể đã được cập nhật. Quay lại lịch hôm nay và mở lại nhé.</Text>
        </View>
      </View>
    </Card> : null}

    {slot ? <>
      <Card>
        <View style={styles.top}>
          <View style={styles.icon}><Ionicons name="walk-outline" size={18} color={colors.primary} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.time}>{shortTime(slot.startTime)} – {shortTime(slot.endTime)} · {slot.durationMinutes} phút</Text>
            <Text style={styles.name} numberOfLines={2}>{slot.activity}</Text>
          </View>
        </View>
        {targetChips(slot).length ? <View style={styles.targetBox}>
          <View style={styles.targetLabelRow}>
            <Ionicons name="locate-outline" size={13} color={colors.aiAccent} />
            <Text style={styles.targetLabel}>Mục tiêu trong ngày</Text>
          </View>
          <View style={styles.targetChipRow}>
            {targetChips(slot).map((chip) => <View key={chip} style={styles.targetChip}>
              <Text style={styles.targetChipText}>{chip}</Text>
            </View>)}
          </View>
        </View> : null}
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Mở app chạy bộ</Text>
        <Text style={styles.sectionHint}>Mở ứng dụng chạy bộ để ghi lại quãng đường, số bước bằng GPS và bộ đếm bước.</Text>
        <View style={styles.gpsRow}>
          <Ionicons name={gpsReady ? 'radio-outline' : 'alert-circle-outline'} size={14} color={gpsReady ? colors.success : colors.warning} />
          <Text style={styles.gpsText}>{gpsStatus}</Text>
        </View>
        {!gpsReady ? <Pressable onPress={() => void requestGps()} disabled={gpsBusy} accessibilityRole="button" accessibilityLabel="Bật quyền vị trí" style={[styles.gpsButton, gpsBusy && { opacity: 0.6 }]}>
          <Ionicons name="locate-outline" size={14} color={colors.primary} />
          <Text style={styles.gpsButtonText}>{gpsBusy ? 'Đang hỏi quyền...' : 'Bật quyền vị trí'}</Text>
        </Pressable> : null}
        <Pressable onPress={() => void openRunningApp()} accessibilityRole="button" accessibilityLabel="Mở app chạy bộ" style={styles.primaryButton}>
          <Ionicons name="open-outline" size={15} color={colors.textInverse} />
          <Text style={styles.primaryButtonText}>Mở app chạy bộ</Text>
        </Pressable>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Chọn ảnh kết quả</Text>
        <Text style={styles.sectionHint}>Chạy/đi xong, chọn ảnh kết quả từ app chạy bộ rồi gửi AI xác nhận hoàn thành.</Text>
        <RunEvidencePanel
          roadmapId={roadmapId}
          slot={slot}
          readOnly={roadmap?.status !== 'ACTIVE' || slot.verificationStatus === 'VERIFIED' || slot.status === 'COMPLETED'}
          onVerified={refresh}
        />
      </Card>

      {slot.status !== 'UPCOMING' ? <Card>
        <Text style={styles.sectionTitle}>Kết quả đã ghi nhận</Text>
        <SlotActivitySummary roadmapId={roadmapId} slotId={slot.id} targetJson={slot.targetJson} />
      </Card> : null}
    </> : null}
  </Screen>;
}

const styles = {
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 } as const,
  icon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: colors.primarySoft } as const,
  time: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  name: { marginTop: 2, color: colors.textSecondary, fontSize: 12 } as const,
  targetBox: { marginTop: 10, padding: 10, borderRadius: radius.md, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: '#EAE2F8', gap: 7 } as const,
  targetLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 } as const,
  targetLabel: { color: colors.aiAccent, fontSize: 10, fontWeight: '800' } as const,
  targetChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 } as const,
  targetChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surface } as const,
  targetChipText: { color: colors.aiAccent, fontSize: 10, fontWeight: '700' } as const,
  sectionTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' } as const,
  sectionHint: { marginTop: 4, marginBottom: 8, color: colors.textSecondary, fontSize: 11, lineHeight: 16 } as const,
  primaryButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.md, backgroundColor: colors.primary } as const,
  gpsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 9 } as const,
  gpsText: { flex: 1, color: colors.textSecondary, fontSize: 10, lineHeight: 15 } as const,
  gpsButton: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 9, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.primarySoft } as const,
  gpsButtonText: { color: colors.primary, fontSize: 11, fontWeight: '800' } as const,
  primaryButtonText: { color: colors.textInverse, fontSize: 12, fontWeight: '800' } as const,
  emptyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 } as const,
  emptyTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' } as const,
  emptyText: { marginTop: 3, color: colors.textSecondary, fontSize: 12, lineHeight: 18 } as const,
};
