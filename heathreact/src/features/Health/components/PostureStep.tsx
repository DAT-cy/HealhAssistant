import React, { useEffect, useState } from 'react';
import { Image, Platform, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset } from 'expo-image-picker';
import { postureService } from '@/api/services/posture.service';
import type { PostureAngle, PostureImageAssessmentResponse } from '@/api/types';
import { postureAngleView } from '@/api/types';
import { Pressable } from '@/components/ui/Pressable';
import Card from '@/components/ui/Card';
import AppButton from '@/components/ui/AppButton';
import { colors } from '@/theme/tokens';
import { ApiError } from '@/api/client';
import { normalizeImage } from '@/utils/imageFile';
import { styles } from './PostureStep.styles';

/** Ba góc ảnh cho phép tải lên: chính diện ở giữa, nghiêng trái và nghiêng phải hai bên. Đều tuỳ chọn. */
const ANGLES: { angle: PostureAngle; label: string; hint: string }[] = [
  { angle: 'LEFT', label: 'Nghiêng trái', hint: 'Đứng nghiêng, thấy rõ vành tai – vai – hông' },
  { angle: 'FRONT', label: 'Chính diện', hint: 'Đứng thẳng, thấy rõ hai vai và hai hông' },
  { angle: 'RIGHT', label: 'Nghiêng phải', hint: 'Đứng nghiêng, thấy rõ vành tai – vai – hông' },
];

type SlotStatus = 'idle' | 'loading' | 'success' | 'error';
interface Slot { asset: ImagePickerAsset | null; status: SlotStatus; result: PostureImageAssessmentResponse | null; message: string }

const emptySlot = (): Slot => ({ asset: null, status: 'idle', result: null, message: '' });

const angleLabel = (angle: PostureAngle) => ANGLES.find((item) => item.angle === angle)?.label ?? angle;

/** Giới hạn độ dài trường postureSummary (backend @Size(max=500)); chừa biên an toàn sau khi cắt. */
const MAX_SUMMARY_LENGTH = 480;

/** Cắt ở ranh giới từ/câu để không làm gãy giữa chừng, rồi thêm dấu ba chấm nếu bị cắt. */
function truncateSummary(text: string, max = MAX_SUMMARY_LENGTH): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const boundary = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf(' '));
  const head = boundary > max * 0.7 ? cut.slice(0, boundary + (cut[boundary] === ' ' ? 0 : 1)) : cut;
  return `${head.trimEnd()}…`;
}

/** Gộp kết quả các góc đã đánh giá thành một dòng ngữ cảnh gửi cho AI khi lập lộ trình. */
function buildSummary(slots: Record<PostureAngle, Slot>): string {
  const reliable = ANGLES.map((item) => item.angle).filter((angle) => slots[angle].result?.reliable);
  if (!reliable.length) return '';
  const measured = reliable.find((angle) => slots[angle].result?.shoulderImbalanceDegrees !== null);
  const metrics = measured ? (() => {
    const result = slots[measured].result!;
    return `Vai lệch ${(result.shoulderImbalanceDegrees ?? 0).toFixed(1)}°, chậu nghiêng ${(result.pelvicTiltDegrees ?? 0).toFixed(1)}°, đầu đưa trước ${(result.forwardHeadDegrees ?? 0).toFixed(1)}°. `;
  })() : '';
  const header = `Đã đánh giá ${reliable.length}/3 góc ảnh. ${metrics}`;
  const conditions = reliable.map((angle) => {
    const text = slots[angle].result!.overallCondition.replace(/[.!?]+$/, '').trim();
    return `${angleLabel(angle)}: ${text}`;
  });
  const recommendations = Array.from(new Set(reliable.flatMap((angle) => slots[angle].result!.recommendations))).slice(0, 3);
  // Giữ nguyên phần đầu (số liệu + "Đã đánh giá N/3 góc ảnh" + điều kiện đầu tiên), cắt dần phần đuôi cho vừa 480 ký tự.
  const conditionParts = conditions.map((item, index) => index === conditions.length - 1 ? `${item}. ` : `${item}; `);
  const budget = MAX_SUMMARY_LENGTH - header.length;
  const keptConditions: string[] = [];
  let used = 0;
  for (const part of conditionParts) {
    if (keptConditions.length && used + part.length > budget) break;
    keptConditions.push(part);
    used += part.length;
  }
  const recText = recommendations.length ? `Gợi ý: ${recommendations.join('; ')}.` : '';
  const availableForRecs = MAX_SUMMARY_LENGTH - header.length - used;
  const recs = recText && availableForRecs > 8 ? truncateSummary(recText, availableForRecs) : '';
  return truncateSummary(`${header}${keptConditions.join(' ')}${recs ? ` ${recs}` : ''}`);
}

/**
 * Bước 2: quét tư thế từ ảnh (tuỳ chọn). Người dùng tải tối đa 3 ảnh – chính diện và 2 bên –
 * mỗi ảnh được AI đánh giá riêng, kết quả gộp lại thành ngữ cảnh cho lộ trình. Bỏ qua được.
 */
export default function PostureStep({ setSummary }: { setSummary: (value: string) => void }) {
  const [slots, setSlots] = useState<Record<PostureAngle, Slot>>({ FRONT: emptySlot(), LEFT: emptySlot(), RIGHT: emptySlot() });
  const [busy, setBusy] = useState(false);
  /** Khung ảnh đang mở tuỳ chọn nguồn ảnh (chụp / chọn từ album); null là đóng. */
  const [sheet, setSheet] = useState<PostureAngle | null>(null);

  const update = (angle: PostureAngle, changes: Partial<Slot>) => {
    setSlots((current) => ({ ...current, [angle]: { ...current[angle], ...changes } }));
  };

  // Đồng bộ ngữ cảnh tư thế cho bước sau; phải nằm ngoài updater của setSlots (updater phải thuần, không gọi setState khác).
  useEffect(() => { setSummary(buildSummary(slots)); }, [slots, setSummary]);

  const choose = (angle: PostureAngle, asset: ImagePickerAsset) => update(angle, { asset, status: 'idle', result: null, message: '' });

  const pickLibrary = async (angle: PostureAngle) => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { update(angle, { status: 'error', message: 'Cần quyền truy cập ảnh để tải ảnh lên.' }); return; }
      // iOS luôn cắt vuông khi allowsEditing → dễ mất đầu/chân của ảnh toàn thân; đã tự chuẩn hoá kích thước khi gửi.
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: Platform.OS !== 'ios', aspect: [3, 4], quality: 0.6 });
      if (!picked.canceled && picked.assets?.[0]) choose(angle, picked.assets[0]);
    } catch {
      update(angle, { status: 'error', message: 'Không mở được thư viện ảnh. Vui lòng thử lại.' });
    }
  };

  const capture = async (angle: PostureAngle) => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) { update(angle, { status: 'error', message: 'Cần quyền camera để chụp ảnh tư thế.' }); return; }
      const shot = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: Platform.OS !== 'ios', aspect: [3, 4], quality: 0.6, cameraType: angle === 'FRONT' ? ImagePicker.CameraType.front : ImagePicker.CameraType.back });
      if (!shot.canceled && shot.assets?.[0]) choose(angle, shot.assets[0]);
    } catch {
      // Web không hỗ trợ camera kiểu này → hướng người dùng sang chọn ảnh từ album.
      update(angle, { status: 'error', message: 'Thiết bị này không mở được camera. Hãy chọn ảnh từ album.' });
    }
  };

  /** Bấm khung ảnh: mở tuỳ chọn chụp ảnh mới hoặc chọn ảnh có sẵn từ album. */
  const open = (angle: PostureAngle) => { if (!busy) setSheet(angle); };

  // Web không có camera native → nút "Chụp ảnh" mở album để chọn ảnh.
  const takePhoto = async (angle: PostureAngle) => { setSheet(null); await (Platform.OS === 'web' ? pickLibrary(angle) : capture(angle)); };

  const uploadPhoto = async (angle: PostureAngle) => { setSheet(null); await pickLibrary(angle); };

  /** Đánh giá tuần tự từng ảnh đã chọn (tránh gọi AI song song quá tải) rồi gộp kết quả. */
  const analyzeAll = async () => {
    // Ưu tiên ảnh chưa đánh giá / độ tin cậy thấp; xong hết rồi thì đánh giá lại toàn bộ ảnh đang có.
    const pending = ANGLES.map((item) => item.angle).filter((angle) => slots[angle].asset && (!slots[angle].result || !slots[angle].result!.reliable));
    const todo = pending.length ? pending : ANGLES.map((item) => item.angle).filter((angle) => slots[angle].asset);
    if (!todo.length) return;
    setBusy(true);
    try {
      for (const angle of todo) {
        const asset = slots[angle].asset!;
        update(angle, { status: 'loading', message: '' });
        try {
          // Ảnh từ album iOS có thể là HEIC/PNG nặng – chuẩn hoá về JPEG nhẹ trước khi gửi AI.
          const normalized = await normalizeImage(asset.uri, asset.fileName ?? 'posture.jpg');
          const upload = { ...asset, uri: normalized.uri, fileName: normalized.name, mimeType: normalized.type };
          // Chỉ ghi nhận kết quả khi ảnh này vẫn là ảnh đang chọn (người dùng có thể đổi/xoá ảnh giữa chừng).
          if (slots[angle].asset?.uri !== asset.uri) continue;
          const result = await postureService.assessImage(upload, postureAngleView(angle));
          update(angle, { status: 'success', result });
        } catch (error) {
          if (slots[angle].asset?.uri !== asset.uri) continue;
          // Hiện đầy đủ thông báo backend (kèm mã lỗi + HTTP status) để biết chính xác vì sao thất bại.
          const message = error instanceof ApiError
            ? `${error.message}${error.code || error.status ? ` [${error.code ?? 'HTTP'} ${error.status}]` : ''}`
            : error instanceof Error ? error.message : 'Không thể phân tích ảnh tư thế.';
          update(angle, { status: 'error', message });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  // Gỡ ảnh đang kẹt "AI đang phân tích" khi đổi/xoá ảnh giữa chừng để không khoá nút đánh giá mãi.
  const remove = (angle: PostureAngle) => update(angle, emptySlot());
  const hasAsset = ANGLES.some((item) => slots[item.angle].asset);
  const hasPending = ANGLES.some((item) => slots[item.angle].asset && (!slots[item.angle].result || !slots[item.angle].result!.reliable));
  const waiting = ANGLES.some((item) => slots[item.angle].status === 'loading');
  // Chỉ khoá nút khi đang gọi AI; đánh giá xong vẫn bấm lại được để đánh giá lại.
  const analyzeLabel = busy ? 'AI đang đánh giá…' : hasPending ? 'Xác nhận & đánh giá' : hasAsset ? 'Đánh giá lại' : 'Xác nhận & đánh giá';
  const summary = buildSummary(slots);
  // Có ít nhất một kết quả AI (kể cả khi ảnh chưa đủ rõ) → hiện thẻ để giải thích AI thấy gì.
  const hasResult = ANGLES.some((item) => slots[item.angle].result);
  const failedAngles = ANGLES.filter((item) => slots[item.angle].status === 'error');
  const successfulAngles = ANGLES.filter((item) => slots[item.angle].result?.reliable).length;

  return <ScrollView contentContainerStyle={styles.body}>
    <View style={styles.grid}>
      {ANGLES.map(({ angle, label, hint }) => {
        const slot = slots[angle];
        return <View key={angle} style={styles.slot}>
          <Pressable onPress={() => open(angle)} disabled={busy} accessibilityRole="button" accessibilityLabel={`${slot.asset ? 'Đổi' : 'Thêm'} ảnh ${label}`} style={[styles.slotFrame, slot.asset && styles.slotFrameFilled]}>
            {slot.asset ? <Image source={{ uri: slot.asset.uri }} style={styles.slotPhoto} resizeMode="cover" /> : <Ionicons name={angle === 'FRONT' ? 'body-outline' : 'accessibility-outline'} size={26} color={colors.textSecondary} />}
            {slot.result ? <View style={styles.slotBadge}><Ionicons name={slot.result.reliable ? 'checkmark-circle' : 'alert-circle'} size={13} color={slot.result.reliable ? colors.success : colors.warning} /></View> : null}
          </Pressable>
          <Text style={styles.slotLabel}>{label}</Text>
          <Text style={styles.slotHint}>{slot.status === 'loading' ? 'AI đang phân tích…' : slot.status === 'error' ? slot.message : slot.result ? (slot.result.reliable ? 'Đã đánh giá' : 'Ảnh chưa đủ rõ') : hint}</Text>
          {slot.asset ? <View style={styles.slotActions}>
            <Pressable onPress={() => remove(angle)} accessibilityRole="button" accessibilityLabel={`Xoá ảnh ${label}`} style={styles.slotAction}>
              <Ionicons name="trash-outline" size={15} color={colors.error} />
            </Pressable>
          </View> : null}
        </View>;
      })}
    </View>

    <AppButton label={analyzeLabel} icon="checkmark-circle-outline" onPress={() => void analyzeAll()} loading={busy} disabled={busy || waiting || !hasAsset} />
    {busy ? <Text style={styles.hint}>AI đang đánh giá các ảnh đã chọn, vui lòng đợi…</Text> : null}
    {!busy && failedAngles.length ? <Text style={styles.hint}>
      {failedAngles.length === ANGLES.length
        ? 'Chưa đánh giá được ảnh nào do lỗi kết nối AI. Vui lòng kiểm tra mạng và bấm đánh giá lại.'
        : `${failedAngles.map((item) => angleLabel(item.angle)).join(', ')} chưa đánh giá được (${successfulAngles}/3 góc thành công). Bạn có thể bấm đánh giá lại hoặc tiếp tục với các góc đã có kết quả.`}
    </Text> : null}

    {hasResult ? <Card style={styles.summaryCard}>
      <View style={styles.summaryRow}>
        <Ionicons name="sparkles-outline" size={14} color={colors.aiAccent} />
        <Text style={styles.summaryTitle}>Đánh giá tình trạng cơ thể</Text>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => { ANGLES.forEach((item) => remove(item.angle)); }} accessibilityRole="button">
          <Text style={styles.clearText}>Xoá hết</Text>
        </Pressable>
      </View>
      {ANGLES.map(({ angle }) => {
        const result = slots[angle].result;
        if (!result) return null;
        return <View key={angle} style={styles.summaryBlock}>
          <View style={styles.summaryAngleRow}>
            <Text style={styles.summaryAngle}>{angleLabel(angle)}</Text>
            <View style={[styles.reliabilityTag, !result.reliable && styles.reliabilityTagWarn]}>
              <Ionicons name={result.reliable ? 'checkmark-circle' : 'alert-circle'} size={11} color={result.reliable ? colors.success : colors.warning} />
              <Text style={[styles.reliabilityText, !result.reliable && styles.reliabilityTextWarn]}>{result.reliable ? 'Đánh giá được' : 'Ảnh chưa đủ rõ'}</Text>
            </View>
          </View>
          {result.shoulderImbalanceDegrees !== null ? <View style={styles.metrics}>
            <MetricTile label="Chênh lệch vai" value={`${result.shoulderImbalanceDegrees.toFixed(1)}°`} />
            <MetricTile label="Nghiêng chậu" value={`${(result.pelvicTiltDegrees ?? 0).toFixed(1)}°`} />
            <MetricTile label="Đầu đưa trước" value={`${(result.forwardHeadDegrees ?? 0).toFixed(1)}°`} />
          </View> : null}
          <Text style={styles.summaryText}>{result.overallCondition}</Text>
          {result.observedIssues.length ? <View style={styles.findings}>
            {result.observedIssues.map((issue) => <View key={issue} style={styles.findingRow}>
              <View style={styles.findingDot} />
              <Text style={styles.findingText}>{issue}</Text>
            </View>)}
          </View> : null}
          {result.recommendations.length ? <View style={styles.findings}>
            <Text style={styles.recommendTitle}>Gợi ý</Text>
            {result.recommendations.map((item) => <View key={item} style={styles.findingRow}>
              <Ionicons name="fitness-outline" size={11} color={colors.primary} style={styles.findingIcon} />
              <Text style={styles.findingText}>{item}</Text>
            </View>)}
          </View> : null}
        </View>;
      })}
    </Card> : null}

    <Text style={styles.hint}>Kết quả chỉ hỗ trợ chọn bài tập, không thay thế chẩn đoán y khoa.</Text>

    {sheet ? <View style={styles.sheet}>
      <View style={styles.sheetHead}>
        <Text style={styles.sheetTitle}>{`Ảnh ${angleLabel(sheet)}`}</Text>
        <Pressable onPress={() => setSheet(null)} accessibilityRole="button" accessibilityLabel="Đóng">
          <Ionicons name="close" size={20} color={colors.textSecondary} />
        </Pressable>
      </View>
      <View style={styles.sheetActions}>
        <View style={{ flex: 1 }}><AppButton label={Platform.OS === 'web' ? 'Chọn ảnh' : 'Chụp ảnh'} icon="camera-outline" variant="ai" onPress={() => void takePhoto(sheet)} /></View>
        <View style={{ flex: 1 }}><AppButton label="Chọn từ album" icon="image-outline" variant="secondary" onPress={() => void uploadPhoto(sheet)} /></View>
      </View>
    </View> : null}
  </ScrollView>;
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return <View style={styles.metricTile}>
    <Text style={styles.metricValue}>{value}</Text>
    <Text style={styles.metricLabel}>{label}</Text>
  </View>;
}
