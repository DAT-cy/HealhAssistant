import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Pressable } from '@/components/ui/Pressable';
import Card from '@/components/ui/Card';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { RoadmapDayDetail } from '@/api/services/coach.service';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

interface Props {
  days: RoadmapDayDetail[];
  /** Lộ trình đang xem – màn chi tiết ngày cần id này để tải đúng lịch (không có khi chỉ mở từ yêu cầu bác sĩ). */
  roadmapId?: number;
  /** Ngày bắt đầu (yyyy-mm-dd). Không có thì tính từ hôm nay. */
  startDate?: string | null;
  /** Số tuần lặp lịch. Mặc định 1 tuần. */
  weeks?: number | null;
  /**
   * Màn mở khi bấm ngày có buổi tập:
   * - 'roadmap-day-detail' (mặc định): xem bài tập chi tiết của ngày.
   * - 'roadmap-day': thực hiện buổi tập (bắt đầu/hoàn thành/bỏ qua).
   */
  dayRoute?: 'roadmap-day' | 'roadmap-day-detail';
}

interface Occurrence {
  date: string;
  session: RoadmapDayDetail;
}

/** Số dư luôn không âm (JS % có thể âm với số bị chia âm). */
function floorMod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

/** Cộng ngày (UTC) vào một ngày ISO, trả về yyyy-mm-dd. */
function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

function localDateIso(): string {
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return today.toISOString().slice(0, 10);
}

/** Lịch tháng của lộ trình vận động: mỗi ngày có buổi tập là một ô có chấm, bấm để xem buổi của ngày đó. */
export default function RoadmapMonthCalendar({ days, roadmapId, startDate, weeks, dayRoute = 'roadmap-day-detail' }: Props) {
  const firstDate = startDate && /^\d{4}-\d{2}-\d{2}/.test(startDate) ? startDate.slice(0, 10) : localDateIso();
  const today = localDateIso();
  const [cursor, setCursor] = useState(() => {
    const base = firstDate <= today && today <= addDays(firstDate, Math.max(0, (weeks ?? 1) * 7 - 1)) ? today : firstDate;
    const [year, month] = base.split('-').map(Number);
    return { month, year };
  });
  const [selected, setSelected] = useState<string | null>(null);

  const occurrences = useMemo(() => {
    const list: Occurrence[] = [];
    const weekCount = Math.max(1, weeks ?? 1);
    days.forEach((session) => {
      if (session.date) {
        list.push({ date: session.date.slice(0, 10), session });
        return;
      }
      // dayOfWeek: 1 = Thứ 2 … 7 = Chủ nhật. Ngày bắt đầu có thứ = ((date + 6) % 7) + 1.
      const [year, month, day] = firstDate.split('-').map(Number);
      const startDow = ((new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7) + 1;
      // Cùng công thức với backend (RoadmapLifecycleService): luôn tiến tới ngày khớp kế tiếp,
      // nếu không thứ đứng trước ngày bắt đầu trong tuần (vd. thứ 2) sẽ rơi ra ngoài lộ trình.
      const offset = floorMod(session.dayOfWeek - startDow, 7);
      const occurrencesCount = Math.max(1, Math.ceil((weekCount * 7 - offset) / 7));
      for (let week = 0; week < occurrencesCount; week += 1) {
        list.push({ date: addDays(firstDate, week * 7 + offset), session });
      }
    });
    return list;
  }, [days, firstDate, weeks]);

  const byDate = useMemo(() => {
    const map = new Map<string, RoadmapDayDetail[]>();
    occurrences.forEach((item) => map.set(item.date, [...(map.get(item.date) ?? []), item.session]));
    return map;
  }, [occurrences]);

  const firstWeekday = (new Date(cursor.year, cursor.month - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(cursor.year, cursor.month, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const shiftMonth = (delta: number) => {
    const next = new Date(cursor.year, cursor.month - 1 + delta, 1);
    setCursor({ month: next.getMonth() + 1, year: next.getFullYear() });
  };

  const selectedSessions = selected ? byDate.get(selected) ?? [] : [];
  // Chỉ mở được màn chi tiết ngày khi có id lộ trình hợp lệ; nếu không, chỉ xem nhanh ngay trong lịch.
  const canOpenDayDetail = Number.isFinite(roadmapId) && (roadmapId ?? 0) > 0;

  return <Card>
    <View style={styles.monthHeader}>
      <Pressable onPress={() => shiftMonth(-1)} accessibilityRole="button" accessibilityLabel="Tháng trước" style={styles.monthButton}>
        <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
      </Pressable>
      <View style={{ alignItems: 'center' }}>
        <Text style={styles.monthTitle}>Tháng {cursor.month}</Text>
        <Text style={styles.monthYear}>{cursor.year}</Text>
      </View>
      <Pressable onPress={() => shiftMonth(1)} accessibilityRole="button" accessibilityLabel="Tháng sau" style={styles.monthButton}>
        <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
      </Pressable>
    </View>
    <View style={styles.summaryRow}>
      <View style={styles.summaryPill}>
        <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
        <Text style={styles.summaryText}>{byDate.size} ngày có buổi tập</Text>
      </View>
    </View>

    <View style={styles.weekRow}>
      {WEEKDAYS.map((label) => <Text key={label} style={styles.weekday}>{label}</Text>)}
    </View>

    <View style={styles.grid}>
      {cells.map((dayNumber, index) => {
        if (dayNumber == null) return <View key={`empty-${index}`} style={styles.cell} />;
        const iso = `${cursor.year}-${String(cursor.month).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
        const sessions = byDate.get(iso) ?? [];
        const hasSession = sessions.length > 0;
        const isToday = iso === today;
        const isSelected = iso === selected;
        return <Pressable
          key={iso}
          disabled={!hasSession}
          onPress={() => {
            setSelected(isSelected ? null : iso);
            // Bấm ngày có buổi → mở màn chi tiết ngày để xem tập những gì (chỉ khi có id lộ trình).
            if (hasSession && canOpenDayDetail) router.push({ pathname: `/(user)/${dayRoute}`, params: { id: String(roadmapId), date: iso } });
          }}
          accessibilityRole="button"
          accessibilityLabel={hasSession ? `Ngày ${dayNumber}, ${sessions.length} buổi tập` : `Ngày ${dayNumber}`}
          style={({ pressed }) => [
            styles.cell,
            hasSession && styles.sessionCell,
            isToday && styles.todayCell,
            isSelected && styles.selectedCell,
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text style={[styles.dayNumber, hasSession && { color: colors.primary }, isToday && !hasSession && styles.todayNumber]}>{dayNumber}</Text>
          {hasSession ? <View style={[styles.cellDot, { backgroundColor: colors.primary }]} /> : null}
        </Pressable>;
      })}
    </View>

    {selected ? <View style={styles.selectedBox}>
      <Text style={styles.selectedTitle}>{new Date(`${selected}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</Text>
      {selectedSessions.map((session, index) => <View key={`${session.startTime}-${index}`} style={styles.selectedRow}>
        <View style={styles.timeBadge}><Text style={styles.timeBadgeText}>{session.startTime}–{session.endTime}</Text></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.sessionName}>{session.sessionName}</Text>
          <Text style={styles.sessionMeta}>{session.focus} · {session.exercises.length} bài · {session.estimatedMinutes} phút</Text>
        </View>
      </View>)}
    </View> : null}

    <Text style={styles.legendHint}>{dayRoute === 'roadmap-day'
      ? 'Chạm vào ngày có buổi tập để mở màn thực hiện buổi tập của ngày đó.'
      : 'Chạm vào ngày có buổi tập để xem nhanh buổi của ngày đó; danh sách chi tiết bài tập ở bên dưới.'}</Text>
  </Card>;
}

const styles = StyleSheet.create({
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthButton: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
  monthTitle: { ...typography.heading3, color: colors.textPrimary },
  monthYear: { ...typography.micro, color: colors.textTertiary, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.sm },
  summaryPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.primarySoft },
  summaryText: { ...typography.micro, color: colors.textPrimary, fontWeight: '700' },
  weekRow: { flexDirection: 'row', marginTop: spacing.lg, marginBottom: spacing.xs },
  weekday: { flex: 1, textAlign: 'center', ...typography.micro, color: colors.textTertiary, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, gap: 3 },
  sessionCell: { backgroundColor: colors.primarySoft },
  todayCell: { borderWidth: 1.5, borderColor: colors.primary },
  selectedCell: { backgroundColor: colors.primary, borderWidth: 1.5, borderColor: colors.primaryDark },
  dayNumber: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  todayNumber: { color: colors.primary, fontWeight: '800' },
  cellDot: { width: 5, height: 5, borderRadius: 3 },
  selectedBox: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, gap: spacing.sm },
  selectedTitle: { ...typography.label, color: colors.textPrimary, textTransform: 'capitalize' },
  selectedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timeBadge: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  timeBadgeText: { color: colors.primary, fontSize: 10, fontWeight: '800' },
  sessionName: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
  sessionMeta: { marginTop: 2, color: colors.textSecondary, fontSize: 11 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendHint: { ...typography.micro, color: colors.textTertiary, marginTop: spacing.sm, lineHeight: 14 },
});
