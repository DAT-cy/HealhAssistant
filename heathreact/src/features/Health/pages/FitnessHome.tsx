import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import SafetyBanner from '@/components/ui/SafetyBanner';
import SectionHeader from '@/components/ui/SectionHeader';
import ProgressBar from '@/components/ui/ProgressBar';
import AppButton from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { navigationService } from '@/routes';
import {
  formatShortDate,
  loadWorkoutEngineState,
  newId,
  saveWorkoutEngineState,
  sessionVolume,
  sessionsThisWeek,
  workoutPlan,
  type RecoveryCheckin,
  type WorkoutEngineState,
} from '../services/workoutEngine';

/**
 * Fitness Home – màn hình tổng quan module Tập luyện Gym
 * (BA-02-WORKOUT-ENGINE.md, mục 14: Fitness Home).
 *
 * Hiển thị: buổi tập hôm nay, tiến độ tuần, trạng thái phục hồi gần nhất,
 * lịch tập mẫu và cảnh báo an toàn. Dữ liệu đọc từ Workout Engine cục bộ
 * (offline-first), chưa phụ thuộc backend.
 */

const ScaleField = ({
  label,
  value,
  onChange,
  lowLabel,
  highLabel,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  lowLabel: string;
  highLabel: string;
}) => (
  <View style={styles.scaleField}>
    <Text style={styles.scaleLabel}>{label}</Text>
    <View style={styles.scaleRow}>
      {[1, 2, 3, 4, 5].map((point) => (
        <Pressable
          key={point}
          onPress={() => onChange(point)}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === point }}
          accessibilityLabel={`${label}: ${point} trên 5`}
          style={[styles.scaleDot, value === point && styles.scaleDotActive]}
        >
          <Text style={[styles.scaleDotText, value === point && styles.scaleDotTextActive]}>{point}</Text>
        </Pressable>
      ))}
    </View>
    <View style={styles.scaleLegend}>
      <Text style={styles.scaleLegendText}>{lowLabel}</Text>
      <Text style={styles.scaleLegendText}>{highLabel}</Text>
    </View>
  </View>
);

export default function FitnessHomePage() {
  const [engine, setEngine] = useState<WorkoutEngineState | null>(null);
  const [checkinOpen, setCheckinOpen] = useState(false);
  const [energy, setEnergy] = useState(3);
  const [sleepQuality, setSleepQuality] = useState(3);
  const [soreness, setSoreness] = useState(2);
  const [painFlag, setPainFlag] = useState(false);
  const [note, setNote] = useState('');
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadWorkoutEngineState().then((state) => {
      if (!cancelled) setEngine(state);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const today = new Date();
  const todayIndex = (today.getDay() + 6) % 7; // 0 = Thứ hai
  const todayDay = workoutPlan.find((day) => day.weekdays.includes(today.getDay())) ?? null;
  const completedThisWeek = engine ? sessionsThisWeek(engine.sessions) : 0;
  const plannedThisWeek = workoutPlan.reduce((total, day) => total + day.weekdays.length, 0);
  const weekPercent = plannedThisWeek ? Math.min(100, (completedThisWeek / plannedThisWeek) * 100) : 0;
  const latestCheckin: RecoveryCheckin | undefined = engine?.checkins[0];
  const lastSession = engine?.sessions[0];
  // UC-07 / BR-031: tín hiệu phục hồi kém chỉ tạo cảnh báo thận trọng, KHÔNG tự kết luận y khoa.
  const lowRecovery = latestCheckin
    ? latestCheckin.energy <= 2 || latestCheckin.sleepQuality <= 2 || latestCheckin.soreness >= 4
    : false;

  const saveCheckin = async () => {
    const base = engine ?? { sessions: [], checkins: [], decisions: [], safetyHold: null, appliedLoads: {} };
    const checkin: RecoveryCheckin = {
      id: newId('checkin'),
      date: new Date().toISOString(),
      energy,
      sleepQuality,
      soreness,
      painFlag,
      note: note.trim(),
    };
    const safetyHold = painFlag
      ? {
          active: true,
          reason: 'Bạn báo đau/khó chịu trong check-in phục hồi.',
          createdAt: checkin.date,
        }
      : base.safetyHold?.active && !painFlag
        ? {
            ...base.safetyHold,
            active: false,
            clearedAt: checkin.date,
          }
        : base.safetyHold;
    const next: WorkoutEngineState = { ...base, checkins: [checkin, ...base.checkins], safetyHold };
    setEngine(next);
    await saveWorkoutEngineState(next);
    setCheckinOpen(false);
    setNote('');
    setSavedMessage(painFlag ? 'Đã lưu check-in. Tạm dừng tăng tải và ưu tiên nghỉ ngơi.' : 'Đã lưu check-in phục hồi.');
  };

  return (
    <Screen title="Tập luyện Gym" subtitle="Kế hoạch, buổi tập và tăng tải lũy tiến" activeTab="Roadmap">
      {engine?.safetyHold?.active ? <SafetyBanner text={`Đang tạm dừng tăng tải: ${engine.safetyHold.reason}`} /> : null}

      <Card variant="primary">
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}>
            <Ionicons name="barbell" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroLabel}>HÔM NAY · {today.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })}</Text>
            <Text style={styles.heroTitle}>{todayDay ? todayDay.title : 'Ngày nghỉ / hồi phục'}</Text>
          </View>
        </View>
        <Text style={styles.heroMeta}>{todayDay ? todayDay.focus : 'Đi bộ nhẹ hoặc giãn cơ để hồi phục tốt hơn.'}</Text>
        <View style={styles.heroButton}>
          <AppButton
            label={todayDay ? 'Bắt đầu buổi tập' : 'Tập tự do'}
            icon="play"
            variant="secondary"
            onPress={() => navigationService.navigate('ActiveWorkout')}
          />
        </View>
      </Card>

      <Card style={styles.weekCard}>
        <View style={styles.weekTop}>
          <View>
            <Text style={styles.weekTitle}>Tiến độ tuần này</Text>
            <Text style={styles.weekMeta}>{completedThisWeek}/{plannedThisWeek} buổi đã hoàn thành</Text>
          </View>
          <Badge label={`${Math.round(weekPercent)}%`} tone="success" />
        </View>
        <ProgressBar value={weekPercent} height={8} />
        <View style={styles.weekDays}>
          {workoutPlan.length
            ? Array.from({ length: 7 }, (_, index) => {
                const dayIndex = (todayIndex + index) % 7;
                const isToday = index === 0;
                const hasPlan = workoutPlan.some((day) => day.weekdays.includes((dayIndex + 1) % 7));
                const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
                return (
                  <View key={labels[dayIndex]} style={[styles.weekDay, isToday && styles.weekDayToday]}>
                    <Text style={[styles.weekDayLabel, isToday && styles.weekDayLabelToday]}>{labels[dayIndex]}</Text>
                    <View style={[styles.weekDayDot, hasPlan && styles.weekDayDotPlan, isToday && styles.weekDayDotToday]} />
                  </View>
                );
              })
            : null}
        </View>
      </Card>

      <SectionHeader
        title="Phục hồi hôm nay"
        subtitle={latestCheckin ? `Check-in ${formatShortDate(latestCheckin.date)}` : 'Chưa check-in – không đồng nghĩa đã hồi phục'}
        action={
          <Pressable onPress={() => setCheckinOpen((value) => !value)} accessibilityRole="button" accessibilityLabel="Mở check-in phục hồi">
            <Text style={styles.link}>{checkinOpen ? 'Đóng' : latestCheckin ? 'Check-in lại' : 'Check-in'}</Text>
          </Pressable>
        }
      />

      {latestCheckin && !checkinOpen ? (
        <Card style={styles.recoveryCard}>
          <RecoveryStat icon="battery-half-outline" label="Năng lượng" value={`${latestCheckin.energy}/5`} />
          <RecoveryStat icon="moon-outline" label="Giấc ngủ" value={`${latestCheckin.sleepQuality}/5`} />
          <RecoveryStat icon="body-outline" label="Mỏi cơ" value={`${latestCheckin.soreness}/5`} />
          <RecoveryStat icon="alert-circle-outline" label="Đau" value={latestCheckin.painFlag ? 'Có' : 'Không'} warn={latestCheckin.painFlag} />
        </Card>
      ) : null}

      {latestCheckin && !checkinOpen && lowRecovery ? (
        <Card style={styles.recoveryHint}>
          <Ionicons name="information-circle-outline" size={18} color={colors.warning} />
          <Text style={styles.recoveryHintText}>
            Hôm nay nên giữ hoặc giảm tải, ưu tiên ngủ đủ và nghỉ ngơi. Đây chỉ là gợi ý dựa trên tự đánh giá của bạn, không phải kết luận y khoa.
          </Text>
        </Card>
      ) : null}

      {checkinOpen || !latestCheckin ? (
        <Card style={styles.checkinCard}>
          <ScaleField label="Năng lượng" value={energy} onChange={setEnergy} lowLabel="Kiệt sức" highLabel="Sung sức" />
          <ScaleField label="Chất lượng giấc ngủ" value={sleepQuality} onChange={setSleepQuality} lowLabel="Rất kém" highLabel="Rất tốt" />
          <ScaleField label="Mức mỏi cơ" value={soreness} onChange={setSoreness} lowLabel="Không mỏi" highLabel="Rất mỏi" />
          <Pressable
            onPress={() => setPainFlag((value) => !value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: painFlag }}
            style={styles.painRow}
          >
            <Ionicons name={painFlag ? 'checkbox' : 'square-outline'} size={20} color={painFlag ? colors.error : colors.textSecondary} />
            <Text style={styles.painText}>Tôi đang đau hoặc thấy khó chịu</Text>
          </Pressable>
          <AppInput label="Ghi chú (tùy chọn)" value={note} onChangeText={setNote} placeholder="Ví dụ: đau vai nhẹ sau buổi trước" multiline />
          <AppButton label="Lưu check-in" icon="checkmark-circle-outline" onPress={() => void saveCheckin()} />
        </Card>
      ) : null}

      {savedMessage ? <Text accessibilityLiveRegion="polite" style={styles.savedMessage}>{savedMessage}</Text> : null}

      {lastSession ? (
        <>
          <SectionHeader title="Buổi tập gần nhất" subtitle={formatShortDate(lastSession.date)} />
          <Card style={styles.lastSession}>
            <View style={styles.lastSessionTop}>
              <Text style={styles.lastSessionTitle} numberOfLines={1}>{lastSession.exerciseName}</Text>
              <Badge
                label={lastSession.status === 'Completed' ? 'Hoàn thành' : 'Hoàn thành một phần'}
                tone={lastSession.status === 'Completed' ? 'success' : 'warning'}
                compact
              />
            </View>
            <Text style={styles.lastSessionMeta}>
              {lastSession.sets.length} set · tổng volume {Math.round(sessionVolume(lastSession))} kg·reps
            </Text>
          </Card>
        </>
      ) : null}

      <SectionHeader title="Lịch tập mẫu" subtitle="3 buổi/tuần cho người mới" />
      {workoutPlan.map((day) => (
        <Card key={day.id} style={styles.planCard}>
          <View style={styles.planTop}>
            <View style={styles.planIcon}>
              <Ionicons name="calendar-outline" size={17} color={colors.info} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.planTitle}>{day.title}</Text>
              <Text style={styles.planMeta}>{day.focus}</Text>
            </View>
            <Text style={styles.planDays}>{day.weekdays.map((weekday) => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][weekday]).join(' · ')}</Text>
          </View>
          {day.exercises.map((exercise) => (
            <View key={exercise.id} style={styles.planExercise}>
              <Text style={styles.planExerciseName}>{exercise.name}</Text>
              <Text style={styles.planExerciseMeta}>{exercise.sets}×{exercise.repMin}-{exercise.repMax}</Text>
            </View>
          ))}
        </Card>
      ))}

      <SafetyBanner text="Nội dung tập luyện chỉ mang tính tham khảo, không thay thế chỉ định y khoa. Đau kéo dài hoặc chấn thương hãy gặp chuyên gia y tế." />
    </Screen>
  );
}

function RecoveryStat({ icon, label, value, warn = false }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; warn?: boolean }) {
  return (
    <View style={styles.recoveryStat}>
      <Ionicons name={icon} size={17} color={warn ? colors.error : colors.primary} />
      <Text style={styles.recoveryLabel}>{label}</Text>
      <Text style={[styles.recoveryValue, warn && { color: colors.error }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  heroLabel: { ...typography.overline, color: 'rgba(255,255,255,0.85)' },
  heroTitle: { ...typography.heading2, color: colors.textInverse, marginTop: 2 },
  heroMeta: { ...typography.caption, color: 'rgba(255,255,255,0.9)', marginTop: spacing.sm },
  heroButton: { marginTop: spacing.md },
  weekCard: { gap: spacing.md },
  weekTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  weekTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  weekMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  weekDays: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', gap: 5, paddingVertical: 4, minWidth: 32 },
  weekDayToday: { borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  weekDayLabel: { ...typography.micro, color: colors.textSecondary },
  weekDayLabelToday: { color: colors.primary },
  weekDayDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.secondary },
  weekDayDotPlan: { backgroundColor: colors.info },
  weekDayDotToday: { backgroundColor: colors.primary },
  link: { ...typography.label, color: colors.primary, fontWeight: '700' },
  recoveryCard: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  recoveryHint: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  recoveryHintText: { ...typography.caption, color: colors.textSecondary, flex: 1 },
  recoveryStat: { flexGrow: 1, minWidth: '42%', flexDirection: 'row', alignItems: 'center', gap: 6 },
  recoveryLabel: { ...typography.caption, color: colors.textSecondary, flex: 1 },
  recoveryValue: { ...typography.bodyMedium, color: colors.textPrimary, fontWeight: '700' },
  checkinCard: { gap: spacing.md },
  scaleField: { gap: 8 },
  scaleLabel: { ...typography.bodyMedium, color: colors.textPrimary },
  scaleRow: { flexDirection: 'row', gap: spacing.sm },
  scaleDot: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  scaleDotActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  scaleDotText: { ...typography.bodyMedium, color: colors.textSecondary },
  scaleDotTextActive: { color: colors.primary, fontWeight: '700' },
  scaleLegend: { flexDirection: 'row', justifyContent: 'space-between' },
  scaleLegendText: { ...typography.micro, color: colors.textTertiary },
  painRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  painText: { ...typography.body, color: colors.textPrimary, flex: 1 },
  savedMessage: { ...typography.caption, color: colors.success, textAlign: 'center' },
  lastSession: { gap: 6 },
  lastSessionTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  lastSessionTitle: { ...typography.bodyMedium, color: colors.textPrimary, flex: 1 },
  lastSessionMeta: { ...typography.caption, color: colors.textSecondary },
  planCard: { gap: spacing.sm },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  planIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.infoSoft },
  planTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  planMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 1 },
  planDays: { ...typography.micro, color: colors.info },
  planExercise: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  planExerciseName: { ...typography.body, color: colors.textPrimary },
  planExerciseMeta: { ...typography.captionBold, color: colors.textSecondary },
});
