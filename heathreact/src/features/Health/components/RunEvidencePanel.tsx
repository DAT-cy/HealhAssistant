import React, { useState } from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';
import { Pressable } from '@/components/ui/Pressable';
import { ApiError } from '@/api/client';
import { coachService, type RoadmapPlanSlot, type RoadmapVerification } from '@/api/services/coach.service';
import { colors, radius } from '@/theme/tokens';

interface Props {
  roadmapId: number;
  slot: RoadmapPlanSlot;
  /** Đã hoàn thành / bỏ qua / quá ngày: chỉ xem, không gửi thêm. */
  readOnly: boolean;
  /** Ẩn mục tiêu/điều kiện đạt vì thẻ buổi tập phía trên đã hiển thị. */
  showTarget?: boolean;
  onVerified: () => void;
}

const OUTCOME: Record<RoadmapVerification['outcome'], { label: string; color: string; bg: string; icon: 'checkmark-circle' | 'alert-circle' | 'image-outline' }> = {
  MET: { label: 'AI xác nhận đạt mục tiêu', color: colors.success, bg: colors.successSoft, icon: 'checkmark-circle' },
  NOT_MET: { label: 'Chưa đạt mục tiêu', color: colors.warning, bg: colors.warningSoft, icon: 'alert-circle' },
  NEED_MORE_EVIDENCE: { label: 'Cần thêm bằng chứng', color: colors.info, bg: colors.infoSoft, icon: 'image-outline' },
};

/**
 * Panel gửi ảnh kết quả cho AI xác minh buổi chạy bộ/đi bộ:
 * chọn nhiều ảnh → xem lại/xoá → gửi → hiện kết quả AI đọc được và còn thiếu chỉ số nào.
 * Mục tiêu gốc của buổi hiển thị ở trên để người dùng biết cần đạt gì.
 */
export default function RunEvidencePanel({ roadmapId, slot, readOnly, showTarget = true, onVerified }: Props) {
  const [assets, setAssets] = useState<ImagePickerAsset[]>([]);
  const [result, setResult] = useState<RoadmapVerification | null>(null);
  const [message, setMessage] = useState('');
  const queryClient = useQueryClient();

  const target = (() => {
    if (!slot.targetJson) return null;
    try { return JSON.parse(slot.targetJson) as { distanceKm?: number | null; steps?: number | null; durationMinutes?: number | null; intensity?: string | null; requiredMetrics?: string[]; completionCriteria?: string | null }; }
    catch { return null; }
  })();
  const targetParts = target ? [
    target.distanceKm ? `${target.distanceKm.toFixed(1)} km` : null,
    target.steps ? `${target.steps.toLocaleString('vi-VN')} bước` : null,
    target.durationMinutes ? `${target.durationMinutes} phút` : null,
    target.intensity ?? null,
  ].filter(Boolean) : [];

  const [submitting, setSubmitting] = useState(false);

  const pick = async () => {
    try {
      const selection = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 4, quality: 0.85 });
      if (selection.canceled) return;
      setMessage('');
      setAssets((current) => [...current, ...selection.assets].slice(0, 4));
    } catch {
      setMessage('Không mở được thư viện ảnh.');
    }
  };

  /** Gửi nhiều ảnh trong 1 request; lỗi có mã/HTTP/status để biết rõ AI không đánh giá được vì sao. */
  const submit = async () => {
    if (submitting || !assets.length) return;
    setSubmitting(true);
    setMessage('');
    setResult(null);
    try {
      const response = await coachService.uploadEvidence(roadmapId, slot.id, assets);
      setResult(response);
      if (response.outcome === 'MET') setAssets([]);
      await queryClient.invalidateQueries({ queryKey: ['activity-sessions', roadmapId, slot.id] });
      onVerified();
    } catch (error) {
      const message = error instanceof ApiError
        ? `${error.message}${error.code || error.status ? ` [${error.code ?? 'HTTP'} ${error.status}]` : ''}`
        : 'Chưa gửi được ảnh, vui lòng thử lại.';
      setMessage(message);
    } finally {
      setSubmitting(false);
    }
  };

  const verified = result?.outcome === 'MET' || slot.verificationStatus === 'VERIFIED';
  const statusLabel = slot.verificationStatus === 'VERIFIED' ? 'Đã xác minh'
    : slot.verificationStatus === 'NOT_MET' ? 'Chưa đạt – cần gửi thêm'
    : slot.verificationStatus === 'NEED_MORE_EVIDENCE' ? 'Cần ảnh rõ hơn'
    : null;

  return <View style={styles.panel}>
    {showTarget && targetParts.length ? <View style={styles.targetRow}>
      <Ionicons name="flag-outline" size={13} color={colors.primary} />
      <Text style={styles.targetText}>Mục tiêu buổi này: {targetParts.join(' · ')}</Text>
    </View> : null}
    {showTarget && target?.completionCriteria ? <Text style={styles.criteria}>{target.completionCriteria}</Text> : null}
    {statusLabel ? <Text style={[styles.criteria, { color: verified ? colors.success : colors.warning, fontWeight: '800' }]}>{statusLabel}</Text> : null}

    {!readOnly && !verified ? <View style={{ gap: 8 }}>
      <View style={styles.actions}>
        <Pressable onPress={() => void pick()} accessibilityRole="button" accessibilityLabel="Chọn ảnh kết quả tập luyện" style={styles.action}>
          <Ionicons name="images-outline" size={14} color={colors.primary} />
          <Text style={styles.actionText}>{assets.length ? 'Thêm ảnh' : 'Chọn ảnh kết quả'}</Text>
        </Pressable>
        {assets.length ? <Pressable onPress={() => setAssets([])} accessibilityRole="button" accessibilityLabel="Xoá ảnh đã chọn" style={styles.actionGhost}>
          <Text style={styles.actionGhostText}>Xoá ({assets.length})</Text>
        </Pressable> : null}
      </View>

      {assets.length ? <View style={styles.thumbs}>
        {assets.map((asset, index) => <View key={`${asset.uri}-${index}`} style={styles.thumbWrap}>
          <Image source={{ uri: asset.uri }} style={styles.thumb} accessibilityLabel={`Ảnh ${index + 1}`} />
          <Pressable onPress={() => setAssets((current) => current.filter((_, position) => position !== index))} accessibilityRole="button" accessibilityLabel={`Xoá ảnh ${index + 1}`} style={styles.thumbRemove}>
            <Ionicons name="close" size={10} color={colors.textInverse} />
          </Pressable>
        </View>)}
      </View> : null}

      <Pressable
        onPress={() => void submit()}
        disabled={!assets.length || submitting}
        accessibilityRole="button"
        accessibilityLabel="Gửi AI xác nhận hoàn thành"
        style={[styles.submit, (!assets.length || submitting) && styles.submitDisabled]}
      >
        {submitting ? <ActivityIndicator size="small" color={colors.textInverse} /> : <Ionicons name="sparkles" size={14} color={colors.textInverse} />}
        <Text style={styles.submitText}>{submitting ? 'AI đang đọc ảnh…' : assets.length > 1 ? `Gửi ${assets.length} ảnh cho AI xác nhận` : 'Gửi AI xác nhận hoàn thành'}</Text>
      </Pressable>
    </View> : null}

    {result ? <View style={[styles.resultBox, { backgroundColor: OUTCOME[result.outcome].bg }]}>
      <View style={styles.resultHeader}>
        <Ionicons name={OUTCOME[result.outcome].icon} size={14} color={OUTCOME[result.outcome].color} />
        <Text style={[styles.resultTitle, { color: OUTCOME[result.outcome].color }]}>{OUTCOME[result.outcome].label}</Text>
      </View>
      <Text style={styles.resultText}>{result.message}</Text>
      {result.outcome !== 'MET' ? <Text style={styles.resultHint}>Chưa được tính hoàn thành. Bạn có thể chạy/đi thêm rồi gửi ảnh mới.</Text> : null}
    </View> : null}
    {message ? <Text style={styles.error}>{message}</Text> : null}
  </View>;
}

const styles = {
  panel: { marginTop: 8, padding: 10, gap: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 5 } as const,
  targetText: { flex: 1, color: colors.textPrimary, fontSize: 11, fontWeight: '800' } as const,
  criteria: { color: colors.textSecondary, fontSize: 10, lineHeight: 15 } as const,
  actions: { flexDirection: 'row', gap: 6 } as const,
  action: { flex: 1, minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: radius.sm, backgroundColor: colors.primarySoft } as const,
  actionText: { color: colors.primary, fontSize: 11, fontWeight: '800' } as const,
  actionGhost: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 10, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border } as const,
  actionGhostText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' } as const,
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 } as const,
  thumbWrap: { width: 56, height: 56 } as const,
  thumb: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised } as const,
  thumbRemove: { position: 'absolute', top: -4, right: -4, width: 16, height: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.error } as const,
  submit: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.sm, backgroundColor: colors.primary } as const,
  submitDisabled: { opacity: 0.5 } as const,
  submitText: { color: colors.textInverse, fontSize: 11, fontWeight: '800' } as const,
  resultBox: { padding: 9, gap: 3, borderRadius: radius.sm } as const,
  resultHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 } as const,
  resultTitle: { fontSize: 11, fontWeight: '800' } as const,
  resultText: { color: colors.textPrimary, fontSize: 11, lineHeight: 16 } as const,
  resultHint: { color: colors.textSecondary, fontSize: 10, lineHeight: 14, fontStyle: 'italic' } as const,
  error: { color: colors.error, fontSize: 10, lineHeight: 15 } as const,
};
