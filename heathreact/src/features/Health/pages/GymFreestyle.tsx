import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TextInput, View } from 'react-native';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import SectionHeader from '@/components/ui/SectionHeader';
import SafetyBanner from '@/components/ui/SafetyBanner';
import { Pressable } from '@/components/ui/Pressable';
import AppButton from '@/components/ui/AppButton';
import { ApiError } from '@/api/client';
import { gymWorkoutService, type ExerciseGuide, type GymPoseFeedback, type GymWorkoutSession } from '@/api/services/gym-workout.service';
import { colors, radius, spacing, typography } from '@/theme/tokens';

/**
 * Gym tự tập (khác Lộ trình) – chọn bài → nhập mong muốn → xem mô tả động tác →
 * tập trước camera với góp ý realtime dựa trên tài liệu form đã duyệt (RAG).
 * Không cần roadmapId/planSlotId, không ghi nhận kết quả.
 */
type Stage = 'pick' | 'describe' | 'train';

export default function GymFreestyle() {
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [stage, setStage] = useState<Stage>('pick');
  const [cameraActive, setCameraActive] = useState(false);
  const [facing, setFacing] = useState<CameraType>('back');
  const [selectedCode, setSelectedCode] = useState('');
  const [goal, setGoal] = useState('');
  const [session, setSession] = useState<GymWorkoutSession | null>(null);
  const [feedback, setFeedback] = useState<GymPoseFeedback | null>(null);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [reportedPain, setReportedPain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [liveMode, setLiveMode] = useState(false);
  const loopBusy = useRef(false);
  const liveModeRef = useRef(false);
  const facingRef = useRef<CameraType>('back');
  const sessionRef = useRef<GymWorkoutSession | null>(null);
  const premiumRef = useRef(false);

  useEffect(() => { facingRef.current = facing; }, [facing]);
  useEffect(() => { sessionRef.current = session; }, [session]);

  const exerciseQuery = useQuery({ queryKey: ['gym', 'exercise-options'], queryFn: gymWorkoutService.exerciseOptions });
  const premiumQuery = useQuery({ queryKey: ['feature-access', 'AI_GYM_CAMERA'], queryFn: gymWorkoutService.premiumAccess });
  const formGuideQuery = useQuery({
    queryKey: ['gym', 'form-guide', selectedCode],
    queryFn: () => gymWorkoutService.formGuide(selectedCode),
    enabled: Boolean(selectedCode),
  });
  const exercises: ExerciseGuide[] = exerciseQuery.data?.exercises ?? [];
  const hiddenExercises = exerciseQuery.data?.hidden ?? [];
  const premium = premiumQuery.data?.enabled === true;
  useEffect(() => { premiumRef.current = premium; }, [premium]);
  const selectedExercise = exercises.find((exercise) => exercise.code === selectedCode) ?? null;
  const checklist = formGuideQuery.data?.checklist ?? [];
  const safetyNotes = formGuideQuery.data?.safetyNotes ?? [];
  const sources = formGuideQuery.data?.sources ?? [];

  const beginWorkout = async () => {
    if (!selectedExercise || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const opened = await gymWorkoutService.startFree(selectedExercise.code, goal);
      setSession(opened);
      setFeedback(null);
      setReportedPain(false);
      setStage('train');
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Không thể bắt đầu buổi tập.');
    } finally {
      setBusy(false);
    }
  };

  const enableCamera = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        setMessage('Quyền camera bị từ chối. Bạn vẫn có thể tập theo mô tả động tác.');
        return;
      }
    }
    setCameraActive(true);
    setMessage('');
  };

  const analyzeFrame = async (currentSession: GymWorkoutSession, currentFacing: CameraType): Promise<GymPoseFeedback | null> => {
    if (!camera.current) return null;
    const photo = await camera.current.takePictureAsync({ quality: 0.55, base64: false, exif: false, shutterSound: false });
    if (!photo?.uri) throw new Error('Camera không trả về ảnh.');
    setCapturedUri(photo.uri);
    return gymWorkoutService.analyzePhoto(currentSession.id, { uri: photo.uri, mimeType: 'image/jpeg', fileName: 'pose-check.jpg' }, currentFacing);
  };

  const takePhoto = async () => {
    if (!camera.current || !session || !premium || busy || reportedPain || liveMode) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await analyzeFrame(session, facing);
      if (result) setFeedback(result);
    } catch (error) {
      setMessage(describeError(error));
    } finally {
      setBusy(false);
    }
  };

  const describeError = (error: unknown): string => {
    if (error instanceof ApiError && error.status === 403) return 'Phân tích AI camera là tính năng Premium và quyền này chưa được cấp cho tài khoản.';
    if (error instanceof ApiError && error.status === 429) return 'Đang gửi ảnh quá nhanh. Chờ vài giây rồi thử lại.';
    if (error instanceof ApiError) return error.message;
    return error instanceof Error ? error.message : 'Không thể phân tích ảnh.';
  };

  // Realtime: tự chụp frame theo chu kỳ và cập nhật góp ý. Backend giới hạn 5 giây/ảnh và 10 ảnh/buổi,
  // nên chu kỳ tối thiểu 6 giây; tự dừng khi hết lượt phân tích hoặc gặp lỗi giới hạn.
  useEffect(() => {
    liveModeRef.current = liveMode;
    if (!liveMode) return;
    let cancelled = false;
    const interval = setInterval(async () => {
      const currentSession = sessionRef.current;
      if (loopBusy.current || !liveModeRef.current || !currentSession || !premiumRef.current) return;
      loopBusy.current = true;
      try {
        const result = await analyzeFrame(currentSession, facingRef.current);
        if (cancelled || !result) return;
        setFeedback(result);
        if (result.analysesRemaining <= 0) {
          setLiveMode(false);
          setMessage('Đã dùng hết 10 lần phân tích của buổi tập. Bạn vẫn có thể xem mô tả động tác hoặc bắt đầu buổi mới.');
        }
      } catch (error) {
        if (cancelled) return;
        setLiveMode(false);
        setMessage(`${describeError(error)} Đã tạm dừng realtime.`);
      } finally {
        loopBusy.current = false;
      }
    }, 6000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [liveMode]);

  const endWorkout = async (pain: boolean) => {
    if (!session || busy) return;
    setBusy(true);
    setMessage('');
    try {
      await gymWorkoutService.finish(session.id, { reportedPain: pain });
      setSession(null);
      setCameraActive(false);
      setLiveMode(false);
      setCapturedUri(null);
      setFeedback(null);
      setGoal('');
      setReportedPain(false);
      setStage('pick');
      setMessage(pain ? 'Đã dừng buổi tập vì bạn báo đau.' : 'Đã kết thúc buổi tập.');
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Không thể kết thúc buổi tập.');
    } finally {
      setBusy(false);
    }
  };

  const backToPick = () => {
    setSelectedCode('');
    setGoal('');
    setMessage('');
    setStage('pick');
  };

  return (
    <Screen title="Gym tự tập" subtitle="Tự chọn bài · camera góp ý tư thế · không cần Lộ trình" activeTab="Roadmap" showBack>
      <SafetyBanner text="AI chỉ góp ý tư thế từ ảnh tĩnh. Không đếm rep, không chẩn đoán. Dừng ngay nếu đau nhói, chóng mặt hoặc khó thở." />

      {stage === 'pick' ? (
        <>
          <SectionHeader title="Chọn bài tập" subtitle="Danh sách đã lọc theo bệnh lý của bạn" />
          {exerciseQuery.isPending ? <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} /> : null}
          {exerciseQuery.isError ? <Text style={styles.warning}>Không tải được danh sách bài tập.</Text> : null}
          {hiddenExercises.length ? (
            <Card style={styles.hiddenCard}>
              <Ionicons name="shield-checkmark-outline" size={16} color={colors.warning} />
              <Text style={styles.hiddenText}>
                Đã ẩn {hiddenExercises.length} bài không phù hợp với {[...new Set(hiddenExercises.flatMap((item) => item.diseases))].join(', ')}: {hiddenExercises.map((item) => item.name).join(', ')}.
              </Text>
            </Card>
          ) : null}
          {exercises.map((exercise) => (
            <Pressable
              key={exercise.code}
              onPress={() => { setSelectedCode(exercise.code); setStage('describe'); setMessage(''); }}
              accessibilityRole="radio"
              accessibilityState={{ selected: selectedCode === exercise.code }}
              style={[styles.exerciseRow, selectedCode === exercise.code && styles.exerciseRowActive]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.exerciseName}>{exercise.name}</Text>
                <Text style={styles.exerciseMeta}>{exercise.muscleGroup} · {exercise.difficulty}{exercise.equipment ? ` · ${exercise.equipment}` : ''}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </Pressable>
          ))}
        </>
      ) : null}

      {stage === 'describe' && selectedExercise ? (
        <>
          <Pressable onPress={backToPick} accessibilityRole="button" style={styles.backRow}>
            <Ionicons name="arrow-back" size={16} color={colors.primary} />
            <Text style={styles.backText}>Chọn bài khác</Text>
          </Pressable>

          <Card style={styles.guideCard}>
            <View style={styles.guideHead}>
              <Text style={styles.guideTitle}>Mô tả động tác · {selectedExercise.name}</Text>
              {sources.length ? <Badge label="Có tài liệu RAG" tone="success" /> : null}
            </View>
            <Text style={styles.exerciseMeta}>{selectedExercise.muscleGroup} · {selectedExercise.difficulty}{selectedExercise.equipment ? ` · ${selectedExercise.equipment}` : ''}</Text>
            {formGuideQuery.isPending ? <ActivityIndicator color={colors.primary} style={{ marginTop: 8 }} /> : null}
            {checklist.length ? checklist.map((line, index) => (
              <View key={line} style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{index + 1}</Text></View>
                <Text style={styles.guideText}>{line}</Text>
              </View>
            )) : <Text style={styles.guideText}>{selectedExercise.instructions}</Text>}
            {safetyNotes.length ? safetyNotes.map((note) => <Text key={note} style={styles.warning}>{note}</Text>) : null}
            {selectedExercise.safetyNotes && !safetyNotes.length ? <Text style={styles.warning}>{selectedExercise.safetyNotes}</Text> : null}
            {sources.length ? <Text style={styles.sourceText}>Nguồn đã duyệt: {sources.map((source) => source.title).join(' · ')}</Text> : null}
          </Card>

          <SectionHeader title="Mong muốn buổi tập" subtitle="Điền mục tiêu hôm nay để AI góp ý sát hơn" />
          <TextInput
            value={goal}
            onChangeText={setGoal}
            placeholder="Ví dụ: tập 3 hiệp × 10 lần, muốn sửa lưng cong khi squat..."
            maxLength={300}
            multiline
            style={styles.goalInput}
          />
          <Text style={styles.helper}>{goal.length}/300 ký tự · không bắt buộc</Text>
          <AppButton label="Bắt đầu tập trước camera" icon="videocam" onPress={() => void beginWorkout()} disabled={busy} loading={busy} />
        </>
      ) : null}

      {stage === 'train' && session ? (
        <>
          <Card style={styles.liveCard}>
            <View style={styles.liveTop}>
              <Ionicons name="barbell" size={16} color={colors.primary} />
              <Text style={styles.liveTitle}>Đang tập · {selectedExercise?.name ?? session.exerciseCode}</Text>
            </View>
            <Text style={styles.liveMeta}>Buổi #{session.id} · tự tập qua camera</Text>
            {session.notes ? <Text style={styles.liveGoal}>Mong muốn: {session.notes}</Text> : null}
            <Pressable onPress={() => setStage('describe')} accessibilityRole="button" style={styles.backRow}>
              <Ionicons name="information-circle-outline" size={15} color={colors.primary} />
              <Text style={styles.backText}>Xem lại mô tả động tác</Text>
            </Pressable>
          </Card>

          {cameraActive ? (
            <View style={styles.cameraBox}>
              <CameraView ref={camera} style={{ flex: 1 }} facing={facing} mode="picture" mute onMountError={(event) => setMessage(`Không mở được camera: ${event.message}`)} />
              <View style={styles.cameraOverlay}>
                <View style={styles.cameraHint}><Text style={styles.cameraHintText}>Đặt toàn thân vào khung · đủ sáng</Text></View>
                {liveMode ? <View style={styles.liveBadge}><View style={styles.liveDot} /><Text style={styles.liveBadgeText}>LIVE · 6s/ảnh</Text></View> : null}
                <Pressable onPress={() => setFacing((value) => (value === 'back' ? 'front' : 'back'))} accessibilityRole="button" accessibilityLabel="Đổi camera trước hoặc sau" style={styles.cameraFlip}>
                  <Ionicons name="camera-reverse-outline" size={19} color="#FFF" />
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable onPress={() => void enableCamera()} accessibilityRole="button" style={styles.cameraPlaceholder}>
              <Ionicons name="camera-outline" size={32} color={colors.primary} />
              <Text style={styles.cameraPlaceholderTitle}>{permission?.granted ? 'Mở camera trước/sau' : 'Cấp quyền và mở camera'}</Text>
              <Text style={styles.cameraPlaceholderMeta}>Chỉ xin quyền khi bạn mở camera</Text>
            </Pressable>
          )}

          {cameraActive ? (
            <View style={styles.cameraActions}>
              <AppButton
                label={liveMode ? 'Dừng đánh giá realtime' : 'Bật đánh giá realtime'}
                icon={liveMode ? 'stop-circle-outline' : 'radio-outline'}
                variant={liveMode ? 'danger' : 'primary'}
                onPress={() => setLiveMode((value) => !value)}
                disabled={!premium || reportedPain}
              />
              <AppButton label={busy ? 'Đang phân tích...' : 'Chụp ảnh kiểm tra'} icon="scan-outline" variant="secondary" onPress={() => void takePhoto()} disabled={!premium || busy || reportedPain || liveMode} />
              <AppButton label="Đóng camera" variant="ghost" onPress={() => { setLiveMode(false); setCameraActive(false); }} />
            </View>
          ) : null}

          {premiumQuery.isPending ? <Text style={styles.helper}>Đang kiểm tra quyền Premium...</Text> : !premium ? (
            <Card style={styles.premiumCard}>
              <Text style={styles.premiumTitle}>Phân tích ảnh AI nâng cao là tính năng Premium</Text>
              <Text style={styles.helper}>Bạn vẫn dùng được camera preview và xem mô tả động tác. Quyền được xác minh ở backend.</Text>
            </Card>
          ) : (
            <Text style={styles.premiumOk}>Premium · tối đa 10 ảnh/buổi, cách nhau ít nhất 5 giây ({10 - (feedback?.analysesRemaining ?? 10)} đã dùng)</Text>
          )}

          {capturedUri ? <Image source={{ uri: capturedUri }} accessibilityLabel="Ảnh tư thế vừa chụp" resizeMode="cover" style={styles.captured} /> : null}
          {busy ? <ActivityIndicator color={colors.primary} style={{ marginTop: 12 }} /> : null}

          {feedback ? (
            <Card style={feedback.safetyConcern ? styles.feedbackDanger : styles.feedbackCard}>
              <Text style={[styles.feedbackTitle, feedback.safetyConcern && { color: colors.error }]}>
                {feedback.confidence === 'LOW' ? 'Chưa đủ góc nhìn' : feedback.safetyConcern ? 'Ưu tiên dừng và kiểm tra an toàn' : `Nhận xét · độ tin cậy ${feedback.confidence}`}
              </Text>
              <Text style={styles.feedbackText}>{feedback.feedback}</Text>
              {feedback.corrections.map((correction) => <Text key={correction} style={styles.correction}>• {correction}</Text>)}
              <Text style={styles.correction}>{feedback.nextStep}</Text>
              <Text style={styles.warning}>Số lần lặp không được đo từ ảnh tĩnh.</Text>
            </Card>
          ) : (
            <Card style={styles.feedbackCard}>
              <Text style={styles.feedbackTitle}>Sẵn sàng góp ý tư thế</Text>
              <Text style={styles.feedbackText}>Mở camera và bật realtime, hoặc chụp một ảnh kiểm tra. Nếu tư thế chưa chuẩn, AI sẽ chỉ ra điểm cần sửa dựa trên hướng dẫn tập đã duyệt.</Text>
            </Card>
          )}

          <View style={styles.endActions}>
            <Pressable onPress={() => setReportedPain((value) => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: reportedPain }} style={styles.painRow}>
              <Ionicons name={reportedPain ? 'checkbox' : 'square-outline'} size={19} color={reportedPain ? colors.error : colors.textSecondary} />
              <Text style={[styles.painText, reportedPain && { color: colors.error }]}>Tôi cảm thấy đau và muốn dừng buổi tập</Text>
            </Pressable>
            <AppButton label={reportedPain ? 'Dừng buổi tập vì đau' : 'Kết thúc buổi tập'} variant={reportedPain ? 'danger' : 'secondary'} disabled={busy} loading={busy} onPress={() => void endWorkout(reportedPain)} />
          </View>
        </>
      ) : null}

      {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hiddenCard: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: colors.warningSoft, borderColor: colors.warningSoft },
  hiddenText: { flex: 1, color: colors.textPrimary, fontSize: 11, lineHeight: 16 },
  exerciseRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginTop: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  exerciseRowActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  exerciseName: { ...typography.heading3, color: colors.textPrimary },
  exerciseMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 3 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  backText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  guideCard: { gap: spacing.sm },
  guideHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  guideTitle: { ...typography.heading3, color: colors.textPrimary, flex: 1 },
  guideText: { ...typography.caption, color: colors.textSecondary, lineHeight: 18, flex: 1 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stepNumber: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  stepNumberText: { ...typography.caption, color: colors.primary, fontWeight: '800' },
  sourceText: { ...typography.caption, color: colors.primary, marginTop: 4 },
  warning: { ...typography.caption, color: colors.warning, lineHeight: 16, marginTop: 6 },
  goalInput: { minHeight: 84, padding: 10, marginTop: spacing.sm, color: colors.textPrimary, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, fontSize: 12, textAlignVertical: 'top' },
  liveCard: { gap: 4 },
  liveTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveTitle: { ...typography.heading3, color: colors.textPrimary, flex: 1 },
  liveMeta: { ...typography.caption, color: colors.textSecondary },
  liveGoal: { ...typography.caption, color: colors.primary, marginTop: 2 },
  cameraBox: { height: 300, marginTop: spacing.md, overflow: 'hidden', borderRadius: radius.md, backgroundColor: '#2A2429' },
  cameraOverlay: { position: 'absolute', top: 9, left: 9, right: 9, flexDirection: 'row', justifyContent: 'space-between' },
  cameraHint: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.62)' },
  cameraHintText: { color: '#FFF', fontSize: 10 },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, backgroundColor: 'rgba(178,92,141,0.92)' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFF' },
  liveBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
  cameraFlip: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.62)' },
  cameraPlaceholder: { height: 150, marginTop: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  cameraPlaceholderTitle: { ...typography.heading3, color: colors.textPrimary, marginTop: 7 },
  cameraPlaceholderMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 3 },
  cameraActions: { gap: spacing.sm, marginTop: spacing.sm },
  premiumCard: { backgroundColor: colors.warningSoft, borderColor: colors.warningSoft },
  premiumTitle: { ...typography.heading3, color: colors.warning },
  premiumOk: { ...typography.caption, color: colors.primary, marginTop: spacing.sm },
  helper: { ...typography.caption, color: colors.textSecondary, lineHeight: 16, marginTop: 4 },
  captured: { width: 110, height: 110, marginTop: 10, borderRadius: radius.sm },
  feedbackCard: { backgroundColor: colors.surfaceRaised },
  feedbackDanger: { backgroundColor: colors.errorSoft, borderColor: colors.errorSoft },
  feedbackTitle: { ...typography.heading3, color: colors.primary },
  feedbackText: { ...typography.caption, color: colors.textPrimary, lineHeight: 17, marginTop: 6 },
  correction: { ...typography.caption, color: colors.textSecondary, lineHeight: 15, marginTop: 5 },
  endActions: { gap: 6, marginTop: spacing.sm },
  painRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  painText: { ...typography.caption, color: colors.textPrimary, flex: 1 },
  message: { ...typography.caption, color: colors.warning, lineHeight: 16, marginTop: 10 },
});
