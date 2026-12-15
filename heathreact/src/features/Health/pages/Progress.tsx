import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import { Ionicons } from '@expo/vector-icons';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import ProgressBar from '@/components/ui/ProgressBar';
import SectionHeader from '@/components/ui/SectionHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { progressService, ProgressSummaryResponse } from '@/api/services/progress.service';
import { healthTrackingService, WeightLog } from '@/api/services/health-tracking.service';
import { ApiError } from '@/api/client';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { navigationService } from '@/routes';

function localToday() {
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return today.toISOString().slice(0, 10);
}

export default function ProgressPage() {
  const [data, setData] = useState<ProgressSummaryResponse | null>(null);
  const [weights, setWeights] = useState<WeightLog[]>([]);
  const [measuredOn, setMeasuredOn] = useState(localToday());
  const [weightKg, setWeightKg] = useState('');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const loadWeights = useCallback(async () => {
    try {
      setWeights(await healthTrackingService.weights());
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Không thể tải lịch sử cân nặng.');
    }
  }, []);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      setData(await progressService.summary());
      await loadWeights();
      setStatus('success');
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof ApiError ? error.message : 'Không thể tải tiến độ.');
    }
  }, [loadWeights]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const saveWeight = async () => {
    const value = Number(weightKg);
    if (!Number.isFinite(value) || value <= 0) {
      setMessage('Nhập cân nặng lớn hơn 0 kg.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const saved = await healthTrackingService.saveWeight({ measuredOn, weightKg: value, note: note.trim() || undefined });
      setWeights((current) => [...current.filter((item) => item.measuredOn !== saved.measuredOn), saved].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn)));
      setWeightKg('');
      setNote('');
      setMessage('Đã lưu số đo cân nặng.');
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Không thể lưu cân nặng.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen title="Tiến độ" subtitle="Số liệu từ dữ liệu bạn đã ghi nhận">
      {status === 'loading' ? <LoadingState label="Đang tải tiến độ..." /> : null}
      {status === 'error' ? <ErrorState message={message} onRetry={() => void load()} /> : null}
      {data ? (
        <>
          <SectionHeader title="Tổng quan hoạt động" />
          <Card>
            <View style={styles.statGrid}>
              <StatTile label="Lần quét tư thế" value={String(data.postureScans)} icon="scan-outline" tint={colors.primary} />
              <StatTile label="Buổi tập đã lưu" value={String(data.workoutSessions)} icon="barbell-outline" tint={colors.success} />
              <StatTile label="Lộ trình đã tạo" value={String(data.roadmapsCreated)} icon="map-outline" tint={colors.aiAccent} />
            </View>
            <Text style={styles.statNote}>{data.message}</Text>
          </Card>
        </>
      ) : null}

      <Pressable onPress={() => navigationService.navigate('DailyCheckin')} accessibilityRole="button" style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}>
        <View style={styles.linkIcon}>
          <Ionicons name="journal-outline" size={19} color={colors.primary} />
        </View>
        <View style={styles.linkCopy}>
          <Text style={styles.linkTitle}>Nhật ký sức khỏe</Text>
          <Text style={styles.linkDetail}>Check-in, giấc ngủ, năng lượng và hoạt động</Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={colors.textTertiary} />
      </Pressable>

      <WeightTrend weights={weights} />

      <SectionHeader title="Ghi cân nặng" />
      <Card>
        <Text style={styles.hint}>Một số đo mỗi ngày; lưu lại cùng ngày sẽ cập nhật số đo đó.</Text>
        <View style={styles.fieldRow}>
          <View style={styles.fieldFlex}>
            <Text style={styles.fieldLabel}>Ngày đo</Text>
            <TextInput value={measuredOn} onChangeText={setMeasuredOn} placeholder="YYYY-MM-DD" placeholderTextColor={colors.textTertiary} accessibilityLabel="Ngày đo" style={styles.input} />
          </View>
          <View style={styles.fieldSmall}>
            <Text style={styles.fieldLabel}>Cân nặng (kg)</Text>
            <TextInput value={weightKg} onChangeText={setWeightKg} placeholder="kg" placeholderTextColor={colors.textTertiary} keyboardType="decimal-pad" accessibilityLabel="Cân nặng kg" style={styles.input} />
          </View>
        </View>
        <Text style={styles.fieldLabel}>Ghi chú (không bắt buộc)</Text>
        <TextInput value={note} onChangeText={setNote} placeholder="Ghi chú" placeholderTextColor={colors.textTertiary} maxLength={500} style={[styles.input, styles.inputMultiline]} />
        <Pressable onPress={() => void saveWeight()} disabled={saving} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, saving && styles.disabled]} accessibilityRole="button" accessibilityLabel="Lưu số đo cân nặng">
          <Text style={styles.primaryButtonText}>{saving ? 'Đang lưu...' : 'Lưu số đo'}</Text>
        </Pressable>
      </Card>

      <SectionHeader title="Lịch sử cân nặng" subtitle={`${weights.length} số đo đã lưu`} />
      <Card padded={false}>
        {weights.length === 0 ? (
          <Text style={[styles.hint, { padding: spacing.lg }]}>Chưa có số đo được lưu.</Text>
        ) : weights.slice().reverse().slice(0, 30).map((entry, index, list) => (
          <View key={entry.id} style={[styles.historyRow, index < list.length - 1 && styles.historyBorder]}>
            <View style={styles.historyCopy}>
              <Text style={styles.historyTitle}>{entry.weightKg} kg</Text>
              <Text style={styles.historyMeta}>
                {entry.measuredOn}{entry.note ? ` · ${entry.note}` : ''}
              </Text>
            </View>
            <Pressable
              onPress={() => void healthTrackingService.deleteWeight(entry.id).then(() => setWeights((items) => items.filter((item) => item.id !== entry.id))).catch((error: unknown) => setMessage(error instanceof ApiError ? error.message : 'Không thể xóa số đo.'))}
              accessibilityRole="button"
              accessibilityLabel="Xóa số đo"
              style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
            >
              <Ionicons name="trash-outline" size={18} color={colors.error} />
            </Pressable>
          </View>
        ))}
      </Card>
      {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text> : null}
    </Screen>
  );
}

function StatTile({ label, value, icon, tint }: { label: string; value: string; icon: keyof typeof Ionicons.glyphMap; tint: string }) {
  return (
    <View style={styles.statTile}>
      <View style={[styles.statIcon, { backgroundColor: `${tint}18` }]}>
        <Ionicons name={icon} size={16} color={tint} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={2}>{label}</Text>
    </View>
  );
}

function WeightTrend({ weights }: { weights: WeightLog[] }) {
  const recent = weights.slice(-7);
  if (recent.length === 0) {
    return (
      <Card>
        <Text style={styles.trendTitle}>Xu hướng cân nặng</Text>
        <Text style={styles.hint}>Thêm số đo cân nặng để xem biểu đồ tiến triển của bạn.</Text>
      </Card>
    );
  }

  const values = recent.map((entry) => entry.weightKg);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(max - min, 1);
  const change = recent[recent.length - 1].weightKg - recent[0].weightKg;

  return (
    <Card>
      <View style={styles.trendHeader}>
        <View style={styles.trendCopy}>
          <Text style={styles.trendTitle}>Xu hướng cân nặng</Text>
          <Text style={styles.hint}>Từ {recent.length} lần đo đã lưu</Text>
        </View>
        <View style={styles.trendRight}>
          <Text style={styles.trendValue}>{recent[recent.length - 1].weightKg} kg</Text>
          {recent.length > 1 ? (
            <Badge label={`${change > 0 ? '+' : ''}${Math.round(change * 10) / 10} kg`} tone={change > 0 ? 'warning' : 'success'} />
          ) : null}
        </View>
      </View>
      {recent.length < 2 ? (
        <Text style={[styles.hint, { marginTop: spacing.lg }]}>Cần thêm số đo để so sánh xu hướng.</Text>
      ) : (
        <>
          <View style={styles.chart} accessibilityRole="image" accessibilityLabel={`Biểu đồ ${recent.length} lần đo cân nặng, từ ${min} đến ${max} kilôgam`}>
            {recent.map((entry) => {
              const ratio = (entry.weightKg - min) / spread;
              return (
                <View key={entry.id} style={styles.chartColumn}>
                  <View style={styles.chartBarWrap}>
                    <View style={[styles.chartBar, { height: 28 + ratio * 66, opacity: 0.55 + ratio * 0.45 }]} />
                  </View>
                  <Text style={styles.chartValue}>{entry.weightKg}</Text>
                </View>
              );
            })}
          </View>
          <View style={styles.chartFooter}>
            <Text style={styles.chartDate}>{recent[0].measuredOn}</Text>
            <Text style={styles.chartDate}>{recent[recent.length - 1].measuredOn}</Text>
          </View>
          <Text style={styles.chartNote}>Biểu đồ chỉ tổng hợp các số đo do bạn ghi nhận, không phải dự báo.</Text>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.5 },
  statGrid: { flexDirection: 'row', gap: spacing.sm },
  statTile: { flex: 1, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised, gap: 3 },
  statIcon: { width: 30, height: 30, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  statValue: { ...typography.heading1, color: colors.textPrimary },
  statLabel: { ...typography.caption, color: colors.textSecondary },
  statNote: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.md, lineHeight: 17 },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.primarySoft,
  },
  linkIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  linkCopy: { flex: 1, minWidth: 0 },
  linkTitle: { ...typography.heading3, color: colors.textPrimary },
  linkDetail: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  hint: { ...typography.caption, color: colors.textSecondary, lineHeight: 17 },
  fieldRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  fieldFlex: { flex: 2 },
  fieldSmall: { flex: 1 },
  fieldLabel: { ...typography.label, color: colors.textSecondary, marginBottom: 6, marginTop: spacing.md },
  input: { minHeight: 48, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised, color: colors.textPrimary, fontSize: 14 },
  inputMultiline: { minHeight: 72, paddingTop: spacing.md, textAlignVertical: 'top' },
  primaryButton: { minHeight: 50, marginTop: spacing.lg, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, backgroundColor: colors.primary },
  primaryButtonText: { ...typography.button, color: colors.textInverse },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  historyBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  historyCopy: { flex: 1 },
  historyTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  historyMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  deleteButton: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.errorSoft },
  message: { ...typography.captionBold, color: colors.textSecondary },
  trendHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  trendCopy: { flex: 1, minWidth: 0 },
  trendRight: { alignItems: 'flex-end', gap: 5 },
  trendTitle: { ...typography.heading2, color: colors.textPrimary },
  trendValue: { ...typography.heading3, color: colors.textPrimary },
  chart: { height: 116, marginTop: spacing.lg, flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  chartColumn: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', gap: 5 },
  chartBarWrap: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  chartBar: { width: '100%', maxWidth: 30, borderRadius: radius.sm, backgroundColor: colors.primary },
  chartValue: { ...typography.micro, color: colors.textTertiary },
  chartFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
  chartDate: { ...typography.micro, color: colors.textTertiary },
  chartNote: { ...typography.micro, color: colors.textTertiary, marginTop: spacing.sm, lineHeight: 15 },
});
