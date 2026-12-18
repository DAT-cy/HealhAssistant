import React, { useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import AppModal from '@/components/ui/AppModal';
import AppButton from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { Pressable } from '@/components/ui/Pressable';
import ProgressBar from '@/components/ui/ProgressBar';
import { ApiError } from '@/api/client';
import { coachService, type RoadmapEvaluation } from '@/api/services/coach.service';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { notify } from '@/utils/notify';

interface Props {
  roadmapId: number;
  visible: boolean;
  onClose: () => void;
  /** Đánh giá sớm: người dùng chủ động kết thúc trước khi hoàn thành 100%. */
  early: boolean;
  /** Phần trăm hoàn thành hiện tại để nhắc người dùng trước khi kết thúc. */
  progressPercent: number;
  onEvaluated: (evaluation: RoadmapEvaluation) => void;
}

/**
 * Kết thúc & đánh giá lộ trình: cân nặng hiện tại là bắt buộc, ảnh cân nặng là tùy chọn (để đối chiếu).
 * Dùng cho cả hai trường hợp: hoàn thành 100% và đánh giá sớm.
 */
export default function RoadmapEvaluationModal({ roadmapId, visible, onClose, early, progressPercent, onEvaluated }: Props) {
  const queryClient = useQueryClient();
  const [weight, setWeight] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  const [message, setMessage] = useState('');

  const weightNumber = Number(weight.replace(',', '.'));
  const validWeight = Number.isFinite(weightNumber) && weightNumber >= 10 && weightNumber <= 400;
  const canSubmit = validWeight;

  const pick = async (useCamera: boolean) => {
    try {
      if (useCamera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) { setMessage('Cần cấp quyền camera để chụp ảnh cân nặng.'); return; }
        const shot = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.7 });
        if (!shot.canceled && shot.assets?.[0]) { setPhoto(shot.assets[0]); setMessage(''); }
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.7 });
      if (!picked.canceled && picked.assets?.[0]) { setPhoto(picked.assets[0]); setMessage(''); }
    } catch {
      setMessage('Không mở được camera hoặc thư viện ảnh.');
    }
  };

  const reset = () => { setWeight(''); setNote(''); setPhoto(null); setMessage(''); };

  const evaluate = useMutation({
    mutationFn: () => coachService.evaluateRoadmap(roadmapId, { weightKg: weightNumber, photo, note, early }),
    onSuccess: async (evaluation) => {
      notify.success('Đã đánh giá lộ trình', `Điểm ${evaluation.score}/100 · ${evaluation.finalWeightKg} kg`);
      reset();
      await queryClient.invalidateQueries({ queryKey: ['roadmap'] });
      onEvaluated(evaluation);
      onClose();
    },
    onError: (error) => setMessage(error instanceof ApiError ? error.message : 'Chưa gửi được đánh giá, vui lòng thử lại.'),
  });

  const close = () => { if (evaluate.isPending) return; reset(); onClose(); };

  return <AppModal visible={visible} animationType="slide" onRequestClose={close} presentationStyle="pageSheet">
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>{early ? 'ĐÁNH GIÁ SỚM' : 'HOÀN THÀNH LỘ TRÌNH'}</Text>
          <Text style={styles.title}>{early ? 'Kết thúc và đánh giá ngay?' : 'Đánh giá lộ trình của bạn'}</Text>
        </View>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Đóng" hitSlop={8}>
          <Ionicons name="close" size={24} color={colors.textPrimary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={[styles.noteBox, early && styles.noteBoxEarly]}>
          <Ionicons name={early ? 'alert-circle-outline' : 'checkmark-circle-outline'} size={16} color={early ? colors.warning : colors.success} />
          <Text style={styles.noteText}>
            {early
              ? `Lộ trình mới hoàn thành ${progressPercent}%. Đánh giá sớm sẽ KẾT THÚC lộ trình và không thao tác buổi tập tiếp được nữa.`
              : 'Bạn đã hoàn thành 100% lộ trình. Nhập cân nặng hiện tại để AI so sánh với lúc bắt đầu và tổng kết toàn bộ dữ liệu đã thu thập.'}
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Ảnh cân nặng <Text style={styles.optional}>(tùy chọn)</Text></Text>
        <Text style={styles.hint}>Chụp màn hình cân điện tử / cân cơ hoặc ảnh chỉ số cân nặng để đối chiếu thêm.</Text>
        {photo ? <View style={styles.photoRow}>
          <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityLabel="Ảnh cân nặng đã chọn" />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.photoDone}><Ionicons name="checkmark-circle" size={13} color={colors.success} /> Đã chọn ảnh cân nặng</Text>
            <Pressable onPress={() => setPhoto(null)} accessibilityRole="button" accessibilityLabel="Đổi ảnh khác" style={styles.photoChange}>
              <Text style={styles.photoChangeText}>Chọn ảnh khác</Text>
            </Pressable>
          </View>
        </View> : <View style={styles.photoActions}>
          <Pressable onPress={() => void pick(true)} accessibilityRole="button" accessibilityLabel="Chụp ảnh cân nặng" style={styles.photoAction}>
            <Ionicons name="camera-outline" size={18} color={colors.primary} />
            <Text style={styles.photoActionText}>Chụp ảnh</Text>
          </Pressable>
          <Pressable onPress={() => void pick(false)} accessibilityRole="button" accessibilityLabel="Chọn ảnh từ thư viện" style={styles.photoAction}>
            <Ionicons name="images-outline" size={18} color={colors.primary} />
            <Text style={styles.photoActionText}>Thư viện</Text>
          </Pressable>
        </View>}

        <AppInput label="Cân nặng hiện tại (kg)" required value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="Ví dụ: 62.5" />
        <AppInput label="Cảm nhận của bạn (tùy chọn)" value={note} onChangeText={setNote} placeholder="Khó/ dễ ở đâu, sức khỏe thay đổi thế nào..." multiline />

        {early ? <View style={styles.progressRow}>
          <ProgressBar value={progressPercent} height={6} style={{ flex: 1 }} />
          <Text style={styles.progressText}>{progressPercent}%</Text>
        </View> : null}

        {message ? <Text style={styles.error}>{message}</Text> : null}
        {evaluate.isPending ? <View style={styles.aiRow}>
          <ActivityIndicator size="small" color={colors.aiAccent} />
          <Text style={styles.aiText}>AI đang tổng hợp dữ liệu lộ trình…</Text>
        </View> : null}
      </ScrollView>

      <View style={styles.footer}>
        <View style={{ flex: 1 }}>
          <AppButton label="Hủy" variant="secondary" onPress={close} disabled={evaluate.isPending} />
        </View>
        <View style={{ flex: 2 }}>
          <AppButton
            label={early ? 'Kết thúc & đánh giá sớm' : 'Đánh giá lộ trình'}
            variant="ai"
            icon="sparkles-outline"
            loading={evaluate.isPending}
            disabled={!canSubmit || evaluate.isPending}
            onPress={() => { setMessage(''); evaluate.mutate(); }}
          />
        </View>
      </View>
    </View>
  </AppModal>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg, paddingTop: spacing.xl },
  eyebrow: { ...typography.overline, color: colors.aiAccent },
  title: { marginTop: 4, ...typography.heading2, color: colors.textPrimary },
  body: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  noteBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.successSoft },
  noteBoxEarly: { backgroundColor: colors.warningSoft },
  noteText: { flex: 1, ...typography.caption, color: colors.textPrimary, lineHeight: 18 },
  sectionTitle: { ...typography.label, color: colors.textPrimary },
  required: { color: colors.error },
  optional: { ...typography.caption, color: colors.textTertiary, fontWeight: '600' },
  hint: { ...typography.caption, color: colors.textSecondary, lineHeight: 17, marginTop: -6 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  photo: { width: 76, height: 96, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  photoDone: { ...typography.caption, color: colors.success, fontWeight: '800' },
  photoChange: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
  photoChangeText: { ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  photoActions: { flexDirection: 'row', gap: spacing.sm },
  photoAction: { flex: 1, minHeight: 76, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, backgroundColor: colors.surfaceRaised },
  photoActionText: { ...typography.caption, color: colors.primary, fontWeight: '800' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  progressText: { ...typography.caption, color: colors.primary, fontWeight: '800' },
  error: { ...typography.caption, color: colors.error, lineHeight: 18 },
  aiRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aiText: { flex: 1, ...typography.caption, color: colors.aiAccent },
  footer: { flexDirection: 'row', gap: spacing.sm, padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
});
