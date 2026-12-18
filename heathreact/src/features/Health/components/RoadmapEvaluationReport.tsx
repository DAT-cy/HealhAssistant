import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Badge from '@/components/ui/Badge';
import ProgressBar from '@/components/ui/ProgressBar';
import type { RoadmapEvaluation } from '@/api/services/coach.service';
import { colors, radius, spacing, typography } from '@/theme/tokens';

interface Props {
  evaluation: RoadmapEvaluation;
}

/** Kết quả đánh giá cuối kỳ: so sánh cân nặng đầu/cuối, mức hoàn thành, nhận định AI và khuyến nghị. */
export default function RoadmapEvaluationReport({ evaluation }: Props) {
  const change = evaluation.weightChangeKg;
  const changeLabel = `${change > 0 ? '+' : ''}${change.toFixed(1)} kg`;
  const changeTone = change < 0 ? 'success' : change > 0 ? 'warning' : 'neutral';
  return <View style={styles.card}>
    <View style={styles.header}>
      <View style={styles.icon}><Ionicons name="sparkles" size={18} color={colors.aiAccent} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.title}>Kết quả đánh giá lộ trình</Text>
        <Text style={styles.meta}>{evaluation.early ? 'Đánh giá sớm' : 'Hoàn thành lộ trình'} · {evaluation.progressPercent}% · {new Date(evaluation.createdAt).toLocaleDateString('vi-VN')}</Text>
      </View>
      <View style={styles.score}>
        <Text style={styles.scoreValue}>{evaluation.score}</Text>
        <Text style={styles.scoreLabel}>/100</Text>
      </View>
    </View>

    <View style={styles.weightRow}>
      {evaluation.weightPhotoUrl ? <Image source={{ uri: evaluation.weightPhotoUrl }} style={styles.photo} accessibilityLabel="Ảnh cân nặng cuối kỳ" /> : null}
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.weightCaption}>Cân nặng</Text>
        <View style={styles.weightValues}>
          <Text style={styles.weightValue}>{evaluation.baselineWeightKg != null ? `${evaluation.baselineWeightKg} kg` : 'Chưa có'}</Text>
          <Ionicons name="arrow-forward" size={14} color={colors.textTertiary} />
          <Text style={[styles.weightValue, { color: colors.primary }]}>{evaluation.finalWeightKg} kg</Text>
        </View>
        <Badge label={evaluation.baselineWeightKg != null ? `Thay đổi ${changeLabel}` : `Hiện tại ${evaluation.finalWeightKg} kg`} tone={changeTone} compact />
      </View>
    </View>

    <View style={styles.progressBlock}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Mức độ hoàn thành</Text>
        <Text style={styles.labelValue}>{evaluation.completedSlots}/{evaluation.totalSlots} buổi</Text>
      </View>
      <ProgressBar value={evaluation.progressPercent} height={7} />
      <Text style={styles.smallMeta}>{evaluation.completedDays}/{evaluation.totalActiveDays} ngày hoàn thành · {evaluation.actualMinutes} phút vận động{evaluation.totalDistanceKm > 0 ? ` · ${evaluation.totalDistanceKm.toFixed(1)} km` : ''}{evaluation.skippedSlots ? ` · ${evaluation.skippedSlots} bỏ qua` : ''}</Text>
    </View>

    <Text style={styles.summary}>{evaluation.summary}</Text>

    {evaluation.aiAssessment ? <View style={styles.aiBox}>
      <View style={styles.aiHeader}>
        <Ionicons name="sparkles" size={13} color={colors.aiAccent} />
        <Text style={styles.aiTitle}>Nhận định tổng hợp</Text>
      </View>
      <Text style={styles.aiText}>{evaluation.aiAssessment}</Text>
    </View> : null}

    <ReportList title="Điểm mạnh" items={evaluation.strengths} tone={colors.success} icon="trending-up-outline" />
    <ReportList title="Cần cải thiện" items={evaluation.gaps} tone={colors.warning} icon="alert-circle-outline" />
    <ReportList title="Khuyến nghị" items={evaluation.recommendations} tone={colors.primary} icon="bulb-outline" />
    <ReportList title="Giới hạn của đánh giá" items={evaluation.limitations} tone={colors.textSecondary} icon="information-circle-outline" />
    <Text style={styles.model}>{evaluation.modelVersion} · Lộ trình đã kết thúc</Text>
  </View>;
}

function ReportList({ title, items, tone, icon }: { title: string; items: string[]; tone: string; icon: keyof typeof Ionicons.glyphMap }) {
  if (!items?.length) return null;
  return <View style={styles.reportBlock}>
    <Text style={[styles.reportTitle, { color: tone }]}>{title.toUpperCase()}</Text>
    {items.map((item, index) => <View key={`${title}-${index}`} style={styles.reportItem}>
      <Ionicons name={icon} size={13} color={tone} style={{ marginTop: 2 }} />
      <Text style={styles.reportText}>{item}</Text>
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: '#EAE2F8', backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: colors.aiAccentSoft },
  title: { ...typography.heading3, color: colors.textPrimary },
  meta: { marginTop: 2, ...typography.micro, color: colors.textSecondary },
  score: { flexDirection: 'row', alignItems: 'baseline', gap: 1 },
  scoreValue: { color: colors.aiAccent, fontSize: 24, fontWeight: '800' },
  scoreLabel: { ...typography.micro, color: colors.textTertiary },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: 2 },
  photo: { width: 64, height: 82, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  weightCaption: { ...typography.overline, color: colors.textSecondary },
  weightValues: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  weightValue: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  progressBlock: { gap: 6, marginTop: 2 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { ...typography.caption, color: colors.textPrimary, fontWeight: '800' },
  labelValue: { ...typography.caption, color: colors.primary, fontWeight: '800' },
  smallMeta: { ...typography.micro, color: colors.textSecondary, lineHeight: 16 },
  summary: { ...typography.body, color: colors.textPrimary, lineHeight: 21 },
  aiBox: { padding: spacing.md, gap: 6, borderRadius: radius.lg, backgroundColor: colors.aiAccentSoft },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  aiTitle: { ...typography.overline, color: colors.aiAccent },
  aiText: { ...typography.caption, color: colors.textPrimary, lineHeight: 19 },
  reportBlock: { marginTop: 4, gap: 5 },
  reportTitle: { ...typography.overline },
  reportItem: { flexDirection: 'row', gap: 7 },
  reportText: { flex: 1, ...typography.caption, color: colors.textPrimary, lineHeight: 18 },
  model: { ...typography.micro, color: colors.textTertiary, marginTop: 4 },
});
