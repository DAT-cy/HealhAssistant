import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import AppButton from '@/components/ui/AppButton';
import Badge from '@/components/ui/Badge';
import SafetyBanner from '@/components/ui/SafetyBanner';
import SectionHeader from '@/components/ui/SectionHeader';
import ProgressBar from '@/components/ui/ProgressBar';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import {
  DEFAULT_LOAD_STEP_KG,
  LOAD_UNIT,
  currentLoadFor,
  evaluateProgression,
  findExercise,
  loadWorkoutEngineState,
  newId,
  saveWorkoutEngineState,
  workoutDayFor,
  workoutPlan,
  type DecisionStatus,
  type LoggedSet,
  type PlannedExercise,
  type ProgressionRecommendation,
  type RecommendationType,
  type WorkoutDay,
  type WorkoutEngineState,
  type WorkoutSessionRecord,
} from '../services/workoutEngine';

/**
 * Active Workout – thực hiện buổi tập và ghi nhận kết quả từng set
 * (BA-02-WORKOUT-ENGINE.md, UC-04 + UC-06).
 *
 * - Ghi nhận reps/load/RPE theo từng set, có nghỉ giữa set.
 * - Kết thúc buổi tập -> lưu session offline -> Engine đề xuất tăng/giữ/giảm tải.
 * - Người dùng là người quyết định chấp nhận/từ chối, engine không tự áp dụng.
 */

interface SetDraft {
  reps: number;
  load: number;
  /** RPE riêng của từng set (BR-026: dữ liệu tự đánh giá, tùy chọn). */
  rpe?: number;
  done: boolean;
}

/** Bản nháp của buổi tập đang thực hiện cho một bài cụ thể. */
interface WorkoutDraft {
  exerciseId: string;
  sets: Record<number, SetDraft>;
  rpe: number | null;
  restLeft: number;
  painReported: boolean;
  recommendation: ProgressionRecommendation | null;
  message: string | null;
}

const recommendationMeta: Record<RecommendationType, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  Increase: { label: 'Tăng tải', tone: 'success' },
  Maintain: { label: 'Giữ tải', tone: 'info' },
  Reduce: { label: 'Giảm tải', tone: 'warning' },
  DeloadReview: { label: 'Xem xét giảm tải', tone: 'warning' },
  Substitute: { label: 'Thay bài', tone: 'neutral' },
  NoRecommendation: { label: 'Chưa đủ dữ liệu', tone: 'neutral' },
};

function formatSeconds(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function defaultSetsFor(exercise: PlannedExercise, load: number): Record<number, SetDraft> {
  const next: Record<number, SetDraft> = {};
  for (let index = 1; index <= exercise.sets; index += 1) {
    next[index] = { reps: exercise.repMin, load, done: false };
  }
  return next;
}

export default function ActiveWorkoutPage() {
  const params = useLocalSearchParams<{ exercise?: string }>();
  const initialExerciseId = typeof params.exercise === 'string' ? params.exercise : undefined;

  const [engine, setEngine] = useState<WorkoutEngineState | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialExerciseId ?? null);
  const [draft, setDraft] = useState<WorkoutDraft | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadWorkoutEngineState().then((state) => {
      if (!cancelled) setEngine(state);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const today = useMemo(() => workoutDayFor(), []);
  const exercise = selectedId ? findExercise(selectedId) : undefined;
  const currentLoad = exercise && engine ? currentLoadFor(exercise, engine) : 0;

  // Sets mặc định theo kế hoạch; bản nháp của bài khác không bị dùng nhầm.
  const fallbackSets = useMemo(() => (exercise ? defaultSetsFor(exercise, currentLoad) : {}), [exercise, currentLoad]);
  const activeDraft = draft && exercise && draft.exerciseId === exercise.id ? draft : null;
  const sets = activeDraft?.sets ?? fallbackSets;
  const rpe = activeDraft?.rpe ?? null;
  const restLeft = activeDraft?.restLeft ?? 0;
  const painReported = activeDraft?.painReported ?? false;
  const recommendation = activeDraft?.recommendation ?? null;
  const message = activeDraft?.message ?? null;

  // Đồng hồ nghỉ giữa set.
  useEffect(() => {
    if (restLeft <= 0) return undefined;
    const timer = setTimeout(() => {
      setDraft((prev) => (prev ? { ...prev, restLeft: Math.max(0, prev.restLeft - 1) } : prev));
    }, 1000);
    return () => clearTimeout(timer);
  }, [restLeft]);

  const doneCount = Object.values(sets).filter((set) => set.done).length;

  /** Cập nhật bản nháp: tạo mới từ giá trị hiển thị hiện tại nếu chưa có. */
  const patchDraft = (patch: Partial<Omit<WorkoutDraft, 'exerciseId'>>) => {
    if (!exercise) return;
    setDraft((prev) => ({
      exerciseId: exercise.id,
      sets,
      rpe,
      restLeft,
      painReported,
      recommendation,
      message,
      ...(prev && prev.exerciseId === exercise.id ? prev : {}),
      ...patch,
    }));
  };

  const updateSet = (setNo: number, patch: Partial<SetDraft>) => {
    patchDraft({ sets: { ...sets, [setNo]: { ...sets[setNo], ...patch } } });
  };

  const toggleSetDone = (setNo: number, exerciseDef: PlannedExercise) => {
    const wasDone = sets[setNo]?.done;
    patchDraft({
      sets: { ...sets, [setNo]: { ...sets[setNo], done: !wasDone } },
      restLeft: wasDone ? 0 : exerciseDef.restSeconds,
    });
  };

  const finishWorkout = async () => {
    if (!exercise || !engine) return;
    const doneSets: LoggedSet[] = Object.entries(sets)
      .filter(([, set]) => set.done)
      .map(([setNo, set]) => ({ setNo: Number(setNo), reps: set.reps, load: set.load, rpe: set.rpe ?? rpe ?? undefined }))
      .sort((a, b) => a.setNo - b.setNo);

    if (!doneSets.length) {
      patchDraft({ message: 'Hoàn thành ít nhất 1 set trước khi kết thúc buổi tập.' });
      return;
    }
    if (doneSets.some((set) => !Number.isFinite(set.reps) || !Number.isFinite(set.load) || set.reps < 0 || set.load < 0)) {
      patchDraft({ message: 'Reps và tải phải là số không âm. Kiểm tra lại các set đã đánh dấu.' });
      return;
    }

    const session: WorkoutSessionRecord = {
      id: newId('session'),
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      date: new Date().toISOString(),
      status: doneSets.length < exercise.sets ? 'CompletedEarly' : 'Completed',
      sets: doneSets,
    };
    const next: WorkoutEngineState = { ...engine, sessions: [session, ...engine.sessions] };
    setEngine(next);
    await saveWorkoutEngineState(next);

    const result = evaluateProgression({
      exercise,
      currentLoad,
      sessions: next.sessions,
      safetyHold: next.safetyHold,
      painReported,
    });
    patchDraft({
      recommendation: result,
      restLeft: 0,
      message:
        session.status === 'CompletedEarly'
          ? 'Đã lưu buổi tập (hoàn thành một phần). Đề xuất dưới đây dựa trên dữ liệu thực tế.'
          : 'Đã lưu buổi tập. Xem đề xuất điều chỉnh tải bên dưới.',
    });
  };

  const decide = async (status: DecisionStatus) => {
    if (!engine || !recommendation) return;
    // BR-030: một đề xuất chỉ được quyết định một lần; đề xuất đã bị từ chối/để sau
    // giữ nguyên id nên không hiển thị lại quyết định trùng.
    const alreadyDecided = engine.decisions.some((decision) => decision.recommendationId === recommendation.id);
    const next: WorkoutEngineState = {
      ...engine,
      decisions: alreadyDecided
        ? engine.decisions
        : [
            {
              recommendationId: recommendation.id,
              exerciseId: recommendation.exerciseId,
              type: recommendation.type,
              status,
              suggestedLoad: recommendation.suggestedLoad,
              date: new Date().toISOString(),
            },
            ...engine.decisions,
          ],
      appliedLoads:
        status === 'Accepted' && recommendation.suggestedLoad !== null
          ? { ...engine.appliedLoads, [recommendation.exerciseId]: recommendation.suggestedLoad }
          : engine.appliedLoads,
    };
    setEngine(next);
    await saveWorkoutEngineState(next);
    setDraft(null);
    setSelectedId(null);
  };

  return (
    <Screen
      title={exercise ? exercise.name : 'Thực hiện buổi tập'}
      subtitle={exercise ? 'Ghi nhận reps, tải và cảm nhận từng set' : 'Chọn bài tập trong buổi tập hôm nay'}
      showBack
    >
      {engine?.safetyHold?.active ? <SafetyBanner text={`Đang tạm dừng tăng tải: ${engine.safetyHold.reason}`} /> : null}

      {!exercise ? (
        <>
          <TodayCard day={today} />
          {(today ? [today] : workoutPlan).map((day) => (
            <View key={day.id} style={styles.group}>
              <SectionHeader title={day.title} subtitle={day.focus} />
              {day.exercises.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => setSelectedId(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Chọn ${item.name}`}
                  style={({ pressed }) => [styles.pickRow, pressed && styles.pressed]}
                >
                  <View style={styles.pickIcon}>
                    <Ionicons name="barbell-outline" size={18} color={colors.primary} />
                  </View>
                  <View style={styles.pickCopy}>
                    <Text style={styles.pickTitle}>{item.name}</Text>
                    <Text style={styles.pickMeta}>
                      {item.sets} set × {item.repMin}-{item.repMax} reps · {item.muscle} · {item.equipment}
                    </Text>
                  </View>
                  <View style={styles.pickLoad}>
                    <Text style={styles.pickLoadText}>{engine ? currentLoadFor(item, engine) : item.baseLoad}</Text>
                    <Text style={styles.pickLoadUnit}>{LOAD_UNIT}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                </Pressable>
              ))}
            </View>
          ))}
        </>
      ) : (
        <>
          <Card style={styles.targetCard}>
            <View style={styles.targetTop}>
              <View style={styles.targetIcon}>
                <Ionicons name="fitness" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.targetTitle}>Mục tiêu hôm nay</Text>
                <Text style={styles.targetMeta}>
                  {exercise.sets} set × {exercise.repMin}-{exercise.repMax} reps · nghỉ {exercise.restSeconds}s
                </Text>
              </View>
              <Badge label={`${currentLoad} ${LOAD_UNIT}`} tone="primary" />
            </View>
            <View style={styles.targetProgress}>
              <ProgressBar value={(doneCount / exercise.sets) * 100} height={7} />
              <Text style={styles.targetProgressText}>{doneCount}/{exercise.sets} set hoàn thành</Text>
            </View>
          </Card>

          {Object.entries(sets).map(([setNo, set]) => (
            <Card key={setNo} style={set.done ? { ...styles.setCard, ...styles.setCardDone } : styles.setCard}>
              <View style={styles.setHeader}>
                <Text style={styles.setTitle}>Set {setNo}</Text>
                {set.done ? <Badge label="Đã hoàn thành" tone="success" compact /> : null}
              </View>
              <View style={styles.stepperRow}>
                <Stepper label="Reps" suffix="reps" value={set.reps} step={1} min={0} max={50} onChange={(reps) => updateSet(Number(setNo), { reps })} />
                <Stepper label="Tải" suffix={LOAD_UNIT} value={set.load} step={DEFAULT_LOAD_STEP_KG} min={0} max={500} onChange={(load) => updateSet(Number(setNo), { load })} />
              </View>
              <View style={styles.setRpeRow}>
                <Text style={styles.setRpeLabel}>RPE hiệp</Text>
                {[6, 7, 8, 9, 10].map((value) => (
                  <Pressable
                    key={value}
                    onPress={() => updateSet(Number(setNo), { rpe: set.rpe === value ? undefined : value })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: set.rpe === value }}
                    accessibilityLabel={`Set ${setNo} RPE ${value}`}
                    style={[styles.rpeChip, styles.setRpeChip, set.rpe === value && styles.rpeChipActive]}
                  >
                    <Text style={[styles.rpeText, set.rpe === value && styles.rpeTextActive]}>{value}</Text>
                  </Pressable>
                ))}
              </View>
              <AppButton
                label={set.done ? 'Bỏ đánh dấu' : 'Hoàn thành set'}
                variant={set.done ? 'secondary' : 'primary'}
                size="sm"
                icon={set.done ? 'refresh-outline' : 'checkmark'}
                onPress={() => toggleSetDone(Number(setNo), exercise)}
              />
            </Card>
          ))}

          {restLeft > 0 ? (
            <Card variant="ai" style={styles.restCard}>
              <Ionicons name="timer-outline" size={20} color={colors.aiAccent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.restTitle}>Nghỉ giữa set</Text>
                <Text style={styles.restMeta}>Hít thở đều, chuẩn bị set tiếp theo</Text>
              </View>
              <Text style={styles.restTime}>{formatSeconds(restLeft)}</Text>
            </Card>
          ) : null}

          <Card>
            <Text style={styles.blockLabel}>Cảm nhận gắng sức (RPE, tùy chọn)</Text>
            <View style={styles.rpeRow}>
              {[6, 7, 8, 9, 10].map((value) => (
                <Pressable
                  key={value}
                  onPress={() => patchDraft({ rpe: rpe === value ? null : value })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: rpe === value }}
                  accessibilityLabel={`RPE ${value}`}
                  style={[styles.rpeChip, rpe === value && styles.rpeChipActive]}
                >
                  <Text style={[styles.rpeText, rpe === value && styles.rpeTextActive]}>{value}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.rpeHint}>10 = gắng sức tối đa, 6 = còn dư nhiều reps</Text>
            <Pressable
              onPress={() => patchDraft({ painReported: !painReported })}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: painReported }}
              style={({ pressed }) => [styles.painRow, pressed && styles.pressed]}
            >
              <Ionicons name={painReported ? 'checkbox' : 'square-outline'} size={20} color={painReported ? colors.error : colors.textSecondary} />
              <Text style={styles.painText}>Tôi thấy đau hoặc khó chịu khi tập bài này</Text>
            </Pressable>
            {painReported ? <Text style={styles.painWarning}>Hãy giảm tải hoặc dừng bài này. Nếu đau kéo dài, liên hệ chuyên gia y tế.</Text> : null}
          </Card>

          {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text> : null}

          {recommendation ? (
            <Card variant="ai" style={styles.recommendCard}>
              <View style={styles.recommendTop}>
                <Ionicons name="sparkles" size={19} color={colors.aiAccent} />
                <Text style={styles.recommendTitle}>Đề xuất Progressive Overload</Text>
              </View>
              <View style={styles.recommendBadges}>
                <Badge label={recommendationMeta[recommendation.type].label} tone={recommendationMeta[recommendation.type].tone} />
                {recommendation.suggestedLoad !== null ? (
                  <Badge label={`${recommendation.currentLoad} → ${recommendation.suggestedLoad} ${LOAD_UNIT}`} tone="primary" />
                ) : null}
              </View>
              <Text style={styles.recommendReason}>{recommendation.reason}</Text>
              {recommendation.evidence.length ? (
                <View style={styles.evidence}>
                  {recommendation.evidence.map((line) => (
                    <Text key={line} style={styles.evidenceText}>· {line}</Text>
                  ))}
                </View>
              ) : null}
              <Text style={styles.recommendNote}>Đây là đề xuất, bạn quyết định áp dụng hay không.</Text>
              <AppButton label="Áp dụng cho lần sau" icon="checkmark-circle-outline" onPress={() => void decide('Accepted')} />
              <View style={styles.recommendActions}>
                <View style={{ flex: 1 }}><AppButton label="Bỏ qua" variant="ghost" onPress={() => void decide('Rejected')} /></View>
                <View style={{ flex: 1 }}><AppButton label="Để sau" variant="secondary" onPress={() => void decide('Deferred')} /></View>
              </View>
            </Card>
          ) : (
            <AppButton label="Kết thúc buổi tập" icon="flag-outline" onPress={() => void finishWorkout()} disabled={doneCount === 0} />
          )}

          <Pressable onPress={() => setSelectedId(null)} accessibilityRole="button" style={({ pressed }) => [styles.switchRow, pressed && styles.pressed]}>
            <Ionicons name="swap-horizontal-outline" size={17} color={colors.primary} />
            <Text style={styles.switchText}>Chọn bài khác</Text>
          </Pressable>
        </>
      )}
    </Screen>
  );
}

function TodayCard({ day }: { day: WorkoutDay | null }) {
  return (
    <Card variant="primary">
      <Text style={styles.todayLabel}>HÔM NAY</Text>
      <Text style={styles.todayTitle}>{day ? day.title : 'Ngày nghỉ / hồi phục'}</Text>
      <Text style={styles.todayMeta}>
        {day ? day.focus : 'Bạn có thể tập tự do một bài bên dưới hoặc đi bộ nhẹ nhàng.'}
      </Text>
    </Card>
  );
}

function Stepper({
  label,
  suffix,
  value,
  step,
  min,
  max,
  onChange,
}: {
  label: string;
  suffix: string;
  value: number;
  step: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const clamp = (next: number) => Math.min(max, Math.max(min, Math.round(next * 10) / 10));
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperControls}>
        <Pressable
          onPress={() => onChange(clamp(value - step))}
          accessibilityRole="button"
          accessibilityLabel={`Giảm ${label}`}
          style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
        >
          <Ionicons name="remove" size={18} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.stepperValue}>{value}<Text style={styles.stepperSuffix}> {suffix}</Text></Text>
        <Pressable
          onPress={() => onChange(clamp(value + step))}
          accessibilityRole="button"
          accessibilityLabel={`Tăng ${label}`}
          style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={18} color={colors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pickIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  pickCopy: { flex: 1, minWidth: 0 },
  pickTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  pickMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  pickLoad: { alignItems: 'center' },
  pickLoadText: { ...typography.heading3, color: colors.primary },
  pickLoadUnit: { ...typography.micro, color: colors.textTertiary },
  todayLabel: { ...typography.overline, color: 'rgba(255,255,255,0.8)' },
  todayTitle: { ...typography.heading2, color: colors.textInverse, marginTop: 4 },
  todayMeta: { ...typography.caption, color: 'rgba(255,255,255,0.9)', marginTop: 4 },
  targetCard: { gap: spacing.md },
  targetTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  targetIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  targetTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  targetMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  targetProgress: { gap: 6 },
  targetProgressText: { ...typography.caption, color: colors.textSecondary },
  setCard: { gap: spacing.md },
  setCardDone: { borderColor: colors.success, backgroundColor: colors.successSoft },
  setHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  setTitle: { ...typography.heading3, color: colors.textPrimary },
  setRpeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  setRpeLabel: { ...typography.caption, color: colors.textSecondary, marginRight: 4 },
  setRpeChip: { flex: 0, minWidth: 34, paddingHorizontal: 8 },
  stepperRow: { flexDirection: 'row', gap: spacing.md },
  stepper: { flex: 1, gap: 6 },
  stepperLabel: { ...typography.captionBold, color: colors.textSecondary },
  stepperControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: 4, borderRadius: radius.md, backgroundColor: colors.secondarySoft },
  stepButton: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  stepperValue: { ...typography.bodyMedium, color: colors.textPrimary, fontWeight: '700' },
  stepperSuffix: { ...typography.micro, color: colors.textTertiary, fontWeight: '400' },
  restCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  restTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  restMeta: { ...typography.caption, color: colors.textSecondary },
  restTime: { ...typography.heading1, color: colors.aiAccent, fontVariant: ['tabular-nums'] },
  blockLabel: { ...typography.bodyMedium, color: colors.textPrimary, marginBottom: spacing.sm },
  rpeRow: { flexDirection: 'row', gap: spacing.sm },
  rpeChip: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  rpeChipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  rpeText: { ...typography.bodyMedium, color: colors.textSecondary },
  rpeTextActive: { color: colors.primary, fontWeight: '700' },
  rpeHint: { ...typography.caption, color: colors.textTertiary, marginTop: 6 },
  painRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  painText: { ...typography.body, color: colors.textPrimary, flex: 1 },
  painWarning: { ...typography.caption, color: colors.error, marginTop: 6 },
  message: { ...typography.caption, color: colors.textSecondary, textAlign: 'center' },
  recommendCard: { gap: spacing.sm },
  recommendTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  recommendTitle: { ...typography.heading3, color: colors.textPrimary, flex: 1 },
  recommendBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  recommendReason: { ...typography.body, color: colors.textPrimary },
  evidence: { gap: 2, padding: spacing.sm, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.7)' },
  evidenceText: { ...typography.caption, color: colors.textSecondary },
  recommendNote: { ...typography.caption, color: colors.textSecondary, fontStyle: 'italic' },
  recommendActions: { flexDirection: 'row', gap: spacing.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: spacing.md },
  switchText: { ...typography.label, color: colors.primary },
  pressed: { opacity: 0.75 },
});
