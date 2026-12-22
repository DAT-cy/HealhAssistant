import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import AppButton from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import SectionHeader from '@/components/ui/SectionHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Pressable } from '@/components/ui/Pressable';
import { ApiError } from '@/api/client';
import { useUserStore } from '@/stores/user';
import { notify } from '@/utils/notify';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import ProgressBar from '@/components/ui/ProgressBar';
import {
  ROADMAP_STATUS_LABELS,
  nutritionPhotoUrl,
  nutritionRoadmapService,
  type RoadmapStatus,
} from '@/api/services/nutrition-roadmap.service';

const STATUS_TONE: Record<RoadmapStatus, 'success' | 'warning' | 'primary' | 'neutral'> = {
  ACTIVE: 'success',
  PAUSED: 'neutral',
  COMPLETED: 'primary',
  ENDED_EARLY: 'warning',
  CANCELLED: 'warning',
  DRAFT: 'neutral',
};

/** Chi tiết lộ trình + nhập endline + đánh giá AI cuối kỳ + kết thúc sớm (mục 8). */
export default function NutritionEvaluationPage() {
  const params = useLocalSearchParams<{ roadmapId?: string }>();
  const roadmapId = Number(params.roadmapId);
  const queryClient = useQueryClient();
  const token = useUserStore((state) => state.token);
  const [weight, setWeight] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [confirmEndEarly, setConfirmEndEarly] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['nutrition-roadmap', 'detail', roadmapId],
    queryFn: () => nutritionRoadmapService.detail(roadmapId),
    enabled: Number.isFinite(roadmapId) && roadmapId > 0,
  });
  const evaluationQuery = useQuery({
    queryKey: ['nutrition-roadmap', 'evaluation', roadmapId],
    queryFn: () => nutritionRoadmapService.evaluation(roadmapId),
    enabled: Number.isFinite(roadmapId) && roadmapId > 0 && Boolean(detailQuery.data?.hasEvaluation),
    retry: false,
  });

  const refresh = async () => {
    await detailQuery.refetch();
    await queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap', 'list'] });
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 5], quality: 0.8 });
    if (!result.canceled && result.assets?.[0]) setPhoto(result.assets[0]);
  };

  const endlineMutation = useMutation({
    mutationFn: () => nutritionRoadmapService.submitEndline(roadmapId, Number(weight.replace(',', '.')), photo!, note),
    onSuccess: () => { notify.success('Đã lưu cân nặng kết thúc.'); setPhoto(null); setWeight(''); setNote(''); void refresh(); },
    onError: (error) => notify.error('Không lưu được dữ liệu kết thúc', error instanceof ApiError ? error.message : undefined),
  });
  const evaluateMutation = useMutation({
    mutationFn: () => nutritionRoadmapService.evaluate(roadmapId),
    onSuccess: () => { notify.success('Đã tạo báo cáo đánh giá AI.'); void refresh(); void queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap', 'evaluation', roadmapId] }); },
    onError: (error) => notify.error('Không tạo được đánh giá', error instanceof ApiError ? error.message : undefined),
  });
  const endEarlyMutation = useMutation({
    mutationFn: () => nutritionRoadmapService.endEarly(roadmapId, 'Người dùng kết thúc sớm'),
    onSuccess: () => { notify.info('Đã kết thúc lộ trình sớm.'); setConfirmEndEarly(false); void refresh(); },
    onError: (error) => notify.error('Không kết thúc được lộ trình', error instanceof ApiError ? error.message : undefined),
  });

  const detail = detailQuery.data;
  const evaluation = evaluationQuery.data;
  const weightNumber = Number(weight.replace(',', '.'));
  const canSubmitEndline = Boolean(photo) && Number.isFinite(weightNumber) && weightNumber > 20 && weightNumber < 400;

  return (
    <Screen title="Báo cáo lộ trình" subtitle="Kết thúc · Đánh giá AI" showBack>
      {detailQuery.isPending ? <LoadingState label="Đang tải lộ trình..." /> : null}
      {detailQuery.isError ? <ErrorState message="Không tải được lộ trình." onRetry={() => void detailQuery.refetch()} /> : null}

      {detail ? (
        <>
          <Card>
            <View style={styles.row}>
              <Text style={styles.title} numberOfLines={2}>{detail.name}</Text>
              <Badge label={ROADMAP_STATUS_LABELS[detail.status]} tone={STATUS_TONE[detail.status]} compact />
            </View>
            <Text style={styles.meta}>{detail.startDate} → {detail.endDate} · {detail.durationDays} ngày</Text>
            <View style={styles.progressRow}>
              <ProgressBar value={detail.progressPercent} height={7} style={{ flex: 1 }} />
              <Text style={styles.progressText}>{detail.progressPercent}%</Text>
            </View>
            <Text style={styles.meta}>{detail.completedMeals} bữa hoàn thành · {detail.skippedMeals} bỏ qua / {detail.totalMeals} bữa</Text>            {detail.endReason ? <Text style={styles.meta}>Lý do kết thúc: {detail.endReason}</Text> : null}
          </Card>

          <SectionHeader title="Cân nặng & hình ảnh" subtitle="Baseline khi bắt đầu · Endline khi kết thúc" />
          <Card>
            <WeightRow label="Bắt đầu" weightKg={detail.baseline?.weightKg ?? null} recordedAt={detail.baseline?.recordedAt ?? null} photoUrl={detail.baseline?.photoUrl ?? null} token={token} />
            <View style={styles.divider} />
            <WeightRow label="Kết thúc" weightKg={detail.endline?.weightKg ?? null} recordedAt={detail.endline?.recordedAt ?? null} photoUrl={detail.endline?.photoUrl ?? null} token={token} />
            <Text style={styles.privacy}>Ảnh cơ thể là dữ liệu riêng tư, chỉ bạn xem được.</Text>
          </Card>

          {detail.status === 'ACTIVE' ? (
            <>
              <SectionHeader title="Kết thúc lộ trình" subtitle="Nhập cân nặng endline và ảnh trước khi đánh giá" />
              <Card>
                <AppInput label="Cân nặng hiện tại (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="Ví dụ: 62.5" required />
                <View style={{ height: spacing.sm }} />
                <AppInput label="Ghi chú (tùy chọn)" value={note} onChangeText={setNote} placeholder="Cảm nhận sau lộ trình..." multiline />
                <Pressable onPress={() => void pickPhoto()} accessibilityRole="button" style={styles.photoPicker}>
                  <Ionicons name={photo ? 'checkmark-circle' : 'camera-outline'} size={20} color={photo ? colors.success : colors.primary} />
                  <Text style={styles.photoPickerText}>{photo ? 'Đã chọn ảnh endline' : 'Chọn ảnh endline'}</Text>
                </Pressable>
                <AppButton
                  label="Lưu cân nặng kết thúc"
                  icon="save-outline"
                  loading={endlineMutation.isPending}
                  disabled={!canSubmitEndline || endlineMutation.isPending}
                  onPress={() => endlineMutation.mutate()}
                />
              </Card>

              <Card>
                <Text style={styles.title}>Kết thúc sớm</Text>
                <Text style={styles.meta}>Dừng lộ trình trước ngày dự kiến. Các bữa đã hoàn thành vẫn được giữ lại để đánh giá.</Text>
                {confirmEndEarly ? (
                  <View style={styles.confirmRow}>
                    <View style={{ flex: 1 }}><AppButton label="Hủy" variant="secondary" onPress={() => setConfirmEndEarly(false)} /></View>
                    <View style={{ flex: 1 }}><AppButton label="Xác nhận kết thúc" variant="danger" loading={endEarlyMutation.isPending} onPress={() => endEarlyMutation.mutate()} /></View>
                  </View>
                ) : (
                  <View style={{ marginTop: spacing.sm }}><AppButton label="Kết thúc sớm" variant="secondary" icon="stop-circle-outline" onPress={() => setConfirmEndEarly(true)} /></View>
                )}
              </Card>
            </>
          ) : null}

          {detail.endline ? (
            <Card variant="ai">
              <View style={styles.row}>
                <Ionicons name="sparkles" size={18} color={colors.aiAccent} />
                <Text style={styles.title}>Đánh giá cuối kỳ bằng AI</Text>
              </View>
              <Text style={styles.meta}>
                AI so sánh cân nặng baseline/endline và tỷ lệ hoàn thành bữa ăn để tổng kết. Báo cáo không thay thế tư vấn y tế.
              </Text>
              <View style={{ marginTop: spacing.sm }}>
                <AppButton
                  label={detail.hasEvaluation ? 'Tạo lại đánh giá' : 'Tạo báo cáo đánh giá'}
                  variant="ai"
                  icon="sparkles-outline"
                  loading={evaluateMutation.isPending}
                  onPress={() => evaluateMutation.mutate()}
                />
              </View>
            </Card>
          ) : null}

          {detail.hasEvaluation ? (
            <>
              <SectionHeader title="Báo cáo đánh giá" />
              {evaluationQuery.isPending ? <LoadingState label="Đang tải báo cáo..." /> : null}
              {evaluationQuery.isError ? <ErrorState message="Không tải được báo cáo đánh giá." onRetry={() => void evaluationQuery.refetch()} /> : null}
              {evaluation ? (
                <Card>
                  <View style={styles.row}>
                    <Badge label={evaluation.weightChange} tone="primary" />
                    {evaluation.mealCompletionRate != null ? <Badge label={`Hoàn thành ${Math.round(evaluation.mealCompletionRate)}%`} tone="success" /> : null}
                  </View>
                  {evaluation.eligibleMeals != null ? (
                    <Text style={styles.meta}>
                      {evaluation.completedMeals ?? 0} hoàn thành · {evaluation.skippedMeals ?? 0} chủ động bỏ qua · {evaluation.missedMeals ?? 0} bỏ lỡ / {evaluation.eligibleMeals} bữa
                    </Text>
                  ) : null}
                  {evaluation.totalDays != null ? (
                    <Text style={styles.meta}>
                      {evaluation.completedDays ?? 0} ngày hoàn thành · {evaluation.skippedDays ?? 0} ngày bỏ qua · {evaluation.missedDays ?? 0} ngày bỏ lỡ{evaluation.pendingDays ? ` · ${evaluation.pendingDays} ngày chưa xử lý` : ''} / {evaluation.totalDays} ngày
                    </Text>
                  ) : null}
                  <Text style={styles.summary}>{evaluation.summary}</Text>
                  {evaluation.aiAssessment ? (
                    <View style={styles.aiAssessment}>
                      <View style={styles.aiHeader}>
                        <Ionicons name="sparkles" size={14} color={colors.aiAccent} />
                        <Text style={styles.aiTitle}>Nhận định tổng hợp</Text>
                      </View>
                      <Text style={styles.aiText}>{evaluation.aiAssessment}</Text>
                    </View>
                  ) : null}
                  <ReportList title="Điểm mạnh" items={evaluation.strengths} tone={colors.success} icon="trending-up-outline" />
                  <ReportList title="Điểm cần cải thiện" items={evaluation.gaps} tone={colors.warning} icon="alert-circle-outline" />
                  <ReportList title="Khuyến nghị" items={evaluation.recommendations} tone={colors.primary} icon="bulb-outline" />
                  <ReportList title="Giới hạn của đánh giá" items={evaluation.limitations} tone={colors.textSecondary} icon="information-circle-outline" />
                  <Text style={styles.model}>Tạo lúc {new Date(evaluation.createdAt).toLocaleString('vi-VN')} · {evaluation.modelVersion}</Text>
                </Card>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function WeightRow({ label, weightKg, recordedAt, photoUrl, token }: { label: string; weightKg: number | null; recordedAt: string | null; photoUrl: string | null; token: string | null }) {
  const uri = nutritionPhotoUrl(photoUrl);
  return (
    <View style={styles.weightRow}>
      {uri ? (
        <Image source={{ uri, headers: token ? { Authorization: `Bearer ${token}` } : undefined }} style={styles.photo} accessibilityLabel={`Ảnh ${label.toLowerCase()}`} />
      ) : (
        <View style={styles.photoEmpty}><Ionicons name="image-outline" size={20} color={colors.textTertiary} /></View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.weightLabel}>{label}</Text>
        <Text style={styles.weightValue}>{weightKg != null ? `${weightKg} kg` : 'Chưa ghi nhận'}</Text>
        {recordedAt ? <Text style={styles.meta}>{new Date(recordedAt).toLocaleDateString('vi-VN')}</Text> : null}
      </View>
    </View>
  );
}

function ReportList({ title, items, tone, icon }: { title: string; items: string[]; tone: string; icon: keyof typeof Ionicons.glyphMap }) {
  if (!items.length) return null;
  return (
    <View style={styles.reportBlock}>
      <Text style={[styles.reportTitle, { color: tone }]}>{title.toUpperCase()}</Text>
      {items.map((item, index) => (
        <View key={`${title}-${index}`} style={styles.reportItem}>
          <Ionicons name={icon} size={13} color={tone} style={{ marginTop: 2 }} />
          <Text style={styles.reportText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  title: { flex: 1, ...typography.heading3, color: colors.textPrimary },
  meta: { ...typography.caption, color: colors.textSecondary, lineHeight: 18, marginTop: 6 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  progressText: { ...typography.caption, color: colors.primary, fontWeight: '800' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  photo: { width: 62, height: 78, borderRadius: radius.md, backgroundColor: colors.secondarySoft },
  photoEmpty: { width: 62, height: 78, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  weightLabel: { ...typography.overline, color: colors.textSecondary },
  weightValue: { ...typography.heading3, color: colors.textPrimary, marginTop: 2 },
  privacy: { ...typography.micro, color: colors.textTertiary, marginTop: spacing.md },
  photoPicker: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: spacing.md, marginVertical: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, backgroundColor: colors.surfaceRaised },
  photoPickerText: { ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  confirmRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  summary: { ...typography.body, color: colors.textPrimary, lineHeight: 21, marginTop: spacing.md },
  aiAssessment: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.aiAccentSoft, gap: 6 },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  aiTitle: { ...typography.overline, color: colors.aiAccent },
  aiText: { ...typography.caption, color: colors.textPrimary, lineHeight: 19 },
  reportBlock: { marginTop: spacing.md, gap: 5 },
  reportTitle: { ...typography.overline },
  reportItem: { flexDirection: 'row', gap: 7 },
  reportText: { flex: 1, ...typography.caption, color: colors.textPrimary, lineHeight: 18 },
  model: { ...typography.micro, color: colors.textTertiary, marginTop: spacing.md },
});
