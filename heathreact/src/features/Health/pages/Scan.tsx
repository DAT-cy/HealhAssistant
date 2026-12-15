import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import AppButton from '@/components/ui/AppButton';
import Badge from '@/components/ui/Badge';
import SafetyBanner from '@/components/ui/SafetyBanner';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { postureService } from '@/api/services/posture.service';
import type { PostureRequest } from '@/api/services/posture.service';
import { PostureAssessmentResponse } from '@/api/types';
import { ApiError } from '@/api/client';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

// Fixture chỉ dùng để kiểm tra endpoint khi camera pose pipeline chưa được cài.
// Trong production, thay body này bằng landmark từ MediaPipe; không gửi ảnh/video.
const demoLandmark = { x: 0, y: 0, z: 0, visibility: 0.92 };
const demoRequest: PostureRequest = {
  leftShoulder: { ...demoLandmark, x: -0.2 }, rightShoulder: { ...demoLandmark, x: 0.2 },
  leftHip: { ...demoLandmark, x: -0.18, y: -0.5 }, rightHip: { ...demoLandmark, x: 0.18, y: -0.5 },
  leftEar: { ...demoLandmark, x: -0.08, y: 0.45 }, rightEar: { ...demoLandmark, x: 0.08, y: 0.45 },
  neck: { ...demoLandmark, y: 0.3 }, view: 'FRONT',
};

export default function ScanPage() {
  const [view, setView] = useState<'FRONT' | 'SIDE'>('FRONT');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [result, setResult] = useState<PostureAssessmentResponse | null>(null);
  const [message, setMessage] = useState('');

  const assess = async () => {
    setStatus('loading');
    setMessage('');
    try {
      const response = await postureService.assess({ ...demoRequest, view });
      setResult(response);
      setStatus('success');
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof ApiError ? error.message : 'Không thể phân tích tư thế.');
    }
  };

  return <Screen title="Quét tư thế" subtitle="Đặt camera ngang tầm mắt và đứng cách xa 2 mét." showBack>
    <View style={styles.viewer} accessibilityLabel="Khung thử nghiệm landmark, chưa kết nối camera">
      <View style={styles.viewerGrid} />
      <Ionicons name="scan-outline" size={64} color={colors.aiAccent} />
      <Text style={styles.viewerTitle}>Khung kiểm tra thử nghiệm</Text>
      <Text style={styles.viewerSubtitle}>Camera chưa kết nối; kết quả dùng landmark mẫu</Text>
      <View style={styles.viewerBadge}><Ionicons name="videocam-off-outline" size={13} color={colors.textSecondary} /><Text style={styles.viewerBadgeText}>Chế độ mô phỏng</Text></View>
    </View>

    <View style={styles.segment}>
      <Pressable onPress={() => setView('FRONT')} style={[styles.segmentItem, view === 'FRONT' && styles.segmentItemActive]}>
        <Text style={[styles.segmentText, view === 'FRONT' && styles.segmentTextActive]}>Chính diện</Text>
      </Pressable>
      <Pressable onPress={() => setView('SIDE')} style={[styles.segmentItem, view === 'SIDE' && styles.segmentItemActive]}>
        <Text style={[styles.segmentText, view === 'SIDE' && styles.segmentTextActive]}>Nghiêng bên</Text>
      </Pressable>
    </View>

    {status === 'idle' ? <Card style={styles.guideCard}>
      <View style={styles.guideHeading}>
        <View style={styles.guideIcon}><Ionicons name="body-outline" size={18} color={colors.primary} /></View>
        <Text style={styles.guideTitle}>Hướng dẫn</Text>
      </View>
      <Text style={styles.guideText}>{view === 'FRONT' ? 'Đứng thẳng người, chụp chính diện, toàn bộ cơ thể nằm trong khung hình.' : 'Đứng nghiêng 90 độ so với camera, toàn bộ cơ thể nằm trong khung hình.'}</Text>
      <View style={styles.tipsRow}>
        {['Toàn thân trong khung', 'Ánh sáng đều', 'Nền đơn sắc'].map((tip) => <View key={tip} style={styles.tipChip}><Ionicons name="checkmark-circle" size={13} color={colors.success} /><Text style={styles.tipText}>{tip}</Text></View>)}
      </View>
    </Card> : null}

    {status === 'loading' ? <LoadingState label="Đang phân tích landmark..." /> : null}
    {status === 'error' ? <ErrorState message={message} onRetry={() => void assess()} /> : null}

    {result ? <Card>
      <View style={styles.resultHeading}>
        <Text style={styles.resultTitle}>Kết quả phân tích</Text>
        <Badge label={result.reliable ? 'Đủ tin cậy' : 'Độ tin cậy thấp'} tone={result.reliable ? 'success' : 'warning'} />
      </View>

      {result.reliable ? <View style={styles.metrics}>
        <MetricTile label="Chênh lệch vai" value={`${result.shoulderImbalanceDegrees.toFixed(1)}°`} />
        <MetricTile label="Nghiêng chậu" value={`${result.pelvicTiltDegrees.toFixed(1)}°`} />
        <MetricTile label="Đầu đưa trước" value={`${result.forwardHeadDegrees.toFixed(1)}°`} />
      </View> : <Text style={styles.unreliable}>Chưa hiển thị số đo vì landmark chưa đủ rõ. Hãy chỉnh camera và quét lại.</Text>}

      <Text style={styles.findingsTitle}>Nhận xét</Text>
      {result.findings.map((finding) => <View key={finding} style={styles.findingRow}>
        <View style={styles.findingDot} />
        <Text style={styles.findingText}>{finding}</Text>
      </View>)}
    </Card> : null}

    <AppButton label={result ? 'Quét lại' : 'Phân tích tư thế'} onPress={() => void assess()} loading={status === 'loading'} />
    <SafetyBanner text="Kết quả hỗ trợ tập luyện, không thay thế chẩn đoán hoặc điều trị y khoa." />
  </Screen>;
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return <View style={styles.metricTile}>
    <Text style={styles.metricValue}>{value}</Text>
    <Text style={styles.metricLabel}>{label}</Text>
  </View>;
}

const styles = {
  viewer: { height: 300, borderRadius: radius.xxl, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center' as const, justifyContent: 'center' as const, overflow: 'hidden' as const, ...shadows.card },
  viewerGrid: { ...({ position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0, opacity: 0.5 }), borderWidth: 1, borderColor: colors.aiAccentSoft, borderRadius: radius.xxl },
  viewerTitle: { color: colors.textPrimary, marginTop: 14, fontSize: 15, fontWeight: '800' as const },
  viewerSubtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 5 },
  viewerBadge: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, marginTop: 14, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.secondarySoft },
  viewerBadgeText: { color: colors.textSecondary, fontSize: 11, fontWeight: '600' as const },

  segment: { flexDirection: 'row' as const, gap: 8, marginTop: spacing.md, padding: 4, borderRadius: radius.lg, backgroundColor: colors.secondarySoft },
  segmentItem: { flex: 1, paddingVertical: 11, borderRadius: radius.md, alignItems: 'center' as const },
  segmentItemActive: { backgroundColor: colors.surface, ...shadows.card },
  segmentText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' as const },
  segmentTextActive: { color: colors.primary },

  guideCard: { marginTop: spacing.md },
  guideHeading: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 9, marginBottom: 10 },
  guideIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: colors.primarySoft },
  guideTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' as const },
  guideText: { color: colors.textSecondary, lineHeight: 21, fontSize: 13 },
  tipsRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 7, marginTop: 12 },
  tipChip: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.successSoft },
  tipText: { color: colors.success, fontSize: 11, fontWeight: '700' as const },

  resultHeading: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const },
  resultTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' as const },
  metrics: { flexDirection: 'row' as const, gap: 8, marginTop: spacing.md },
  metricTile: { flex: 1, alignItems: 'center' as const, paddingVertical: 14, borderRadius: radius.lg, backgroundColor: colors.primarySofter },
  metricValue: { color: colors.primary, fontSize: 17, fontWeight: '800' as const },
  metricLabel: { color: colors.textSecondary, fontSize: 10, marginTop: 4, textAlign: 'center' as const },
  unreliable: { color: colors.warning, lineHeight: 20, marginTop: 13, fontSize: 13 },
  findingsTitle: { color: colors.textPrimary, fontWeight: '800' as const, marginTop: 16, marginBottom: 8, fontSize: 13 },
  findingRow: { flexDirection: 'row' as const, gap: 8, alignItems: 'flex-start' as const, marginBottom: 7 },
  findingDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary, marginTop: 7 },
  findingText: { flex: 1, color: colors.textSecondary, lineHeight: 20, fontSize: 12 },
};
