import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import Screen from '@/components/ui/Screen';
import AppButton from '@/components/ui/AppButton';
import SafetyBanner from '@/components/ui/SafetyBanner';
import Card from '@/components/ui/Card';
import { colors, radius, shadows, spacing } from '@/theme/tokens';
import { useWorkoutSession } from '@/hooks/useWorkoutSession';

export default function WorkoutPage() {
  const [started, setStarted] = useState(false);
  const [painReported, setPainReported] = useState(false);
  const session = useWorkoutSession();
  const feedback = session.feedback;

  useEffect(() => () => session.stop(), [session.stop]);

  const toggle = () => {
    if (started) {
      void session.end();
      setStarted(false);
      setPainReported(false);
    } else {
      session.start();
      setStarted(true);
      setPainReported(false);
    }
  };

  // Demo bridge: khi camera/pose pipeline được tích hợp, thay bằng góc + visibility từ landmark.
  const sendSampleFrame = () => { void session.track('squat', feedback?.phase === 'DOWN' ? 160 : 85, 0.92); };

  return <Screen title="Kiểm tra Squat" subtitle="Bài tập thử nghiệm bằng landmark mẫu; camera chưa được kết nối." showBack>
    <View style={styles.viewer} accessibilityLabel="Khu vực kiểm tra squat thử nghiệm">
      <View style={styles.viewerRing} />
      <Ionicons name="body-outline" size={58} color={colors.primary} />
      <Text style={styles.viewerTitle}>{started ? 'Đang gửi dữ liệu landmark mẫu...' : 'Chế độ thử nghiệm'}</Text>
      {started ? <Text style={styles.viewerSubtitle}>Kết quả không phải phân tích camera</Text> : null}
      <View style={styles.viewerBadge}><Ionicons name="videocam-off-outline" size={13} color={colors.textSecondary} /><Text style={styles.viewerBadgeText}>Chưa kết nối camera</Text></View>
    </View>

    <View style={styles.stats}>
      <StatTile label="Số lần lặp" value={String(feedback?.repetitionCount ?? 0)} />
      <StatTile label="Góc khớp" value={feedback?.jointAngle ? feedback.jointAngle.toFixed(0) : '--'} />
      <StatTile label="Trạng thái" value={feedback?.phase ?? 'SẴN SÀNG'} tone={feedback?.confident === false ? colors.warning : colors.primary} />
    </View>

    {feedback?.corrections?.length ? <Card style={styles.formCard}>
      <View style={styles.formHeading}><Ionicons name="alert-circle-outline" size={18} color={colors.warning} /><Text style={styles.formTitle}>Nhắc form</Text></View>
      <Text style={styles.formText}>{feedback.corrections[0]}</Text>
    </Card> : null}

    {feedback?.confident === false ? <Card style={styles.formCard}>
      <Text style={styles.formText}>Độ tin cậy thấp. Hãy chỉnh lại camera trước khi xem kết quả.</Text>
    </Card> : null}

    {session.state.status === 'error' ? <Text style={styles.error}>{session.state.message}</Text> : null}

    {started ? <Card style={styles.painCard}>
      <Text style={styles.painTitle}>Bạn có đang cảm thấy đau không?</Text>
      <Text style={styles.painSubtitle}>Hãy trả lời trước khi tiếp tục bài tập.</Text>
      <View style={styles.painRow}>
        <Pressable onPress={() => setPainReported(false)} style={({ pressed }) => [styles.painButton, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel="Không đau">
          <Ionicons name="checkmark-circle-outline" size={18} color={colors.success} />
          <Text style={styles.painButtonText}>Không đau</Text>
        </Pressable>
        <Pressable onPress={() => { setPainReported(true); void session.end(); setStarted(false); }} style={({ pressed }) => [styles.painButtonDanger, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel="Đau, dừng bài ngay">
          <Ionicons name="close-circle" size={18} color={colors.textInverse} />
          <Text style={styles.painButtonDangerText}>Đau — dừng bài</Text>
        </Pressable>
      </View>
    </Card> : null}

    {painReported ? <Text accessibilityLiveRegion="polite" style={styles.warningText}>Đã dừng bài vì bạn báo đau. Hãy nghỉ ngơi và tìm hỗ trợ phù hợp nếu cần.</Text> : null}

    <AppButton label={started ? 'Dừng bài' : 'Bắt đầu'} variant={started ? 'danger' : 'primary'} onPress={toggle} />

    {started ? <Pressable onPress={sendSampleFrame} style={({ pressed }) => [styles.linkButton, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel="Gửi mẫu landmark">
      <Text style={styles.linkText}>Kiểm tra kết nối pose engine</Text>
    </Pressable> : null}

    <SafetyBanner text="Nếu cảm thấy đau, hãy giảm tải hoặc dừng bài ngay. Công cụ không thay thế chẩn đoán hoặc điều trị y khoa." />
  </Screen>;
}

function StatTile({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return <View style={styles.statTile}>
    <Text style={[styles.statValue, tone ? { color: tone } : null]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>;
}

const styles = {
  viewer: { height: 270, borderRadius: radius.xxl, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center' as const, justifyContent: 'center' as const, overflow: 'hidden' as const, ...shadows.card },
  viewerRing: { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0, opacity: 0.6, borderWidth: 1, borderColor: colors.primarySoft, borderRadius: radius.xxl },
  viewerTitle: { color: colors.textPrimary, marginTop: 14, fontSize: 15, fontWeight: '800' as const },
  viewerSubtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 6 },
  viewerBadge: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, marginTop: 14, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.secondarySoft },
  viewerBadgeText: { color: colors.textSecondary, fontSize: 11, fontWeight: '600' as const },

  stats: { flexDirection: 'row' as const, gap: 8, marginTop: spacing.md },
  statTile: { flex: 1, alignItems: 'center' as const, paddingVertical: 16, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  statValue: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' as const },
  statLabel: { color: colors.textSecondary, fontSize: 11, marginTop: 4 },

  formCard: { backgroundColor: colors.warningSoft, borderColor: colors.warningSoft, marginTop: spacing.md },
  formHeading: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 7, marginBottom: 6 },
  formTitle: { color: colors.textPrimary, fontWeight: '800' as const, fontSize: 13 },
  formText: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },

  error: { color: colors.error, fontSize: 12, lineHeight: 18, marginTop: spacing.sm },
  warningText: { color: colors.warning, fontSize: 12, lineHeight: 18, marginTop: spacing.sm },

  painCard: { marginTop: spacing.md, backgroundColor: colors.errorSoft, borderColor: colors.errorSoft },
  painTitle: { color: colors.textPrimary, fontWeight: '800' as const, fontSize: 14 },
  painSubtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 5 },
  painRow: { flexDirection: 'row' as const, gap: 10, marginTop: 12 },
  painButton: { flex: 1, minHeight: 48, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center' as const, justifyContent: 'center' as const, flexDirection: 'row' as const, gap: 6 },
  painButtonText: { color: colors.success, fontWeight: '700' as const, fontSize: 13 },
  painButtonDanger: { flex: 1, minHeight: 48, borderRadius: radius.md, backgroundColor: colors.error, alignItems: 'center' as const, justifyContent: 'center' as const, flexDirection: 'row' as const, gap: 6 },
  painButtonDangerText: { color: colors.textInverse, fontWeight: '700' as const, fontSize: 13 },

  linkButton: { alignItems: 'center' as const, paddingVertical: 10 },
  linkText: { color: colors.aiAccent, fontSize: 12, fontWeight: '600' as const },
};
