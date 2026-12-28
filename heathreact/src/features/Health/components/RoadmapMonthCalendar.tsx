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
  /**
   * Ngày cuối của phần lộ trình cũ (sau khi ghép lộ trình tiếp theo).
   * Ngày sau mốc này thuộc phần MỚI → vẽ khác màu để phân biệt.
   */
  mergedFromDate?: string | null;
  /**
   * Phần lộ trình hiện tại đã KẾT THÚC (hoàn thành / đã có lộ trình tiếp theo):
   * lịch tháng chỉ còn hiện các ngày đã tập thật, không vẽ các ngày chưa tập.
   */
  finished?: boolean;
  /**
   * Ngày của các buổi ĐÃ HOÀN THÀNH (yyyy-mm-dd) → tô xanh lá.
   * Quy ước màu: đã xong = xanh lá, còn đang chạy = xanh thương hiệu thương hiệu.
   */
  completedDates?: string[];
  /**
   * Phần lịch của lộ trình TIẾP THEO (đã duyệt nhưng chưa ghép, hoặc lộ trình kế tiếp đã tạo):
   * hiện chung trên lịch để người dùng thấy lịch đầy đủ của cả nhánh.
   */
  nextPart?: {
    days: RoadmapDayDetail[];
    startDate?: string | null;
    weeks?: number | null;
    /** Ngày cuối thật của phần tiếp theo (từ lịch đã sinh) – chặn lịch theo thứ tràn ra ngoài. */
    endDate?: string | null;
    completedDates?: string[];
  } | null;
}

/** Phần lịch: phần hiện tại (lộ trình cha) hoặc phần tiếp theo (lộ trình con). */
type Part = 'current' | 'next';

interface Occurrence {
  date: string;
  session: RoadmapDayDetail;
  part: Part;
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

/** "HH:mm" → số phút trong ngày (null nếu không có). */
function minutesOf(value: string | null | undefined) {
  const match = /^(\d{2}):(\d{2})/.exec(value ?? '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/**
 * Ngày đã trôi qua hẳn: trước hôm nay, hoặc là hôm nay mà mọi buổi/bữa đều đã hết giờ.
 * Dùng để không tô một ngày đã qua bằng màu "phần tiếp theo" (chưa tới) nữa.
 */
function isPastDay(iso: string, sessions: RoadmapDayDetail[], today: string, nowMinutes: number) {
  if (iso < today) return true;
  if (iso > today) return false;
  return sessions.every((session) => {
    const end = minutesOf(session.endTime ?? session.startTime);
    return end != null && end <= nowMinutes;
  });
}

/** Lịch tháng của lộ trình vận động: mỗi ngày có buổi tập là một ô có chấm, bấm để xem buổi của ngày đó. */
export default function RoadmapMonthCalendar({ days, roadmapId, startDate, weeks, dayRoute = 'roadmap-day-detail', completedDates, nextPart, finished = false, mergedFromDate }: Props) {
  const firstDate = startDate && /^\d{4}-\d{2}-\d{2}/.test(startDate) ? startDate.slice(0, 10) : localDateIso();
  const today = localDateIso();
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  // Phần lộ trình tiếp theo bắt đầu ngay sau tuần cuối của phần hiện tại nếu không được chỉ định ngày.
  const nextFirstDate = nextPart
    ? (nextPart.startDate && /^\d{4}-\d{2}-\d{2}/.test(nextPart.startDate) ? nextPart.startDate.slice(0, 10) : addDays(firstDate, Math.max(1, weeks ?? 1) * 7))
    : null;
  const [cursor, setCursor] = useState(() => {
    const base = firstDate <= today && today <= addDays(firstDate, Math.max(0, (weeks ?? 1) * 7 - 1)) ? today : firstDate;
    const [year, month] = base.split('-').map(Number);
    return { month, year };
  });
  const [selected, setSelected] = useState<string | null>(null);
  // Ngày đã hoàn thành xong (của phần hiện tại và phần tiếp theo) → tô xanh lá.
  const completedSet = useMemo(() => new Set([...(completedDates ?? []), ...(nextPart?.completedDates ?? [])].map((date) => date.slice(0, 10))), [completedDates, nextPart]);

  const occurrences = useMemo(() => {
    /** Trải lịch của một phần (mục theo tuần lặp đủ số tuần, mục có ngày giữ nguyên ngày) trong đúng khoảng [partStart, until]. */
    const expand = (partDays: RoadmapDayDetail[], partStart: string, partWeeks: number | null | undefined, until: string | null, part: Part): Occurrence[] => {
      const list: Occurrence[] = [];
      const weekCount = Math.max(1, partWeeks ?? 1);
      partDays.forEach((session) => {
        if (session.date) {
          // Buổi đã có ngày cụ thể: giữ đúng ngày đó, nhưng vẫn phải nằm trong khoảng của chính phần này
          // (dữ liệu cũ có thể chứa mục của tuần sau → không vẽ sang ngày ngoài lộ trình).
          const date = session.date.slice(0, 10);
          if (date < partStart || (until && date > until)) return;
          list.push({ date, session, part });
          return;
        }
        // dayOfWeek: 1 = Thứ 2 … 7 = Chủ nhật. Ngày bắt đầu có thứ = ((date + 6) % 7) + 1.
        const [year, month, day] = partStart.split('-').map(Number);
        const startDow = ((new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7) + 1;
        // Cùng công thức với backend (RoadmapLifecycleService): luôn tiến tới ngày khớp kế tiếp,
        // nếu không thứ đứng trước ngày bắt đầu trong tuần (vd. thứ 2) sẽ rơi ra ngoài lộ trình.
        const offset = floorMod(session.dayOfWeek - startDow, 7);
        const occurrencesCount = Math.max(1, Math.ceil((weekCount * 7 - offset) / 7));
        for (let week = 0; week < occurrencesCount; week += 1) {
          const date = addDays(partStart, week * 7 + offset);
          // Phần cũ không tràn sang ngày đã thuộc phần tiếp theo.
          if (until && date > until) continue;
          list.push({ date, session, part });
        }
      });
      return list;
    };
    // Phần ghép: phần cũ không vẽ sang ngày đã thuộc phần lộ trình mới.
    const currentUntil = [addDays(firstDate, Math.max(1, weeks ?? 1) * 7 - 1), mergedFromDate ? mergedFromDate.slice(0, 10) : null]
      .filter((date): date is string => Boolean(date)).sort()[0] ?? null;
    const merged = [
      // Phần cha chỉ vẽ trong đúng thời lượng của nó.
      ...expand(days, firstDate, weeks, currentUntil, 'current'),
      ...(nextPart ? expand(nextPart.days, nextFirstDate!, nextPart.weeks, nextPart.endDate ? nextPart.endDate.slice(0, 10) : null, 'next') : []),
    ];
    // Cùng buổi có thể xuất hiện ở cả hai nguồn (lịch đã lưu + lịch đang chờ duyệt) → chỉ giữ một.
    const finishedDates = new Set((completedDates ?? []).map((date) => date.slice(0, 10)));
    const seen = new Set<string>();
    return merged.filter((item) => {
      // Phần đã kết thúc (xong sớm): chỉ giữ đúng những ngày đã tập thật, không vẽ các ngày còn lại.
      if (item.part === 'current' && finished && !finishedDates.has(item.date)) return false;
      const key = `${item.date}|${item.session.sessionName}|${item.session.startTime ?? ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [days, firstDate, weeks, nextPart, nextFirstDate, finished, completedDates, mergedFromDate]);

  const byDate = useMemo(() => {
    const map = new Map<string, RoadmapDayDetail[]>();
    occurrences.forEach((item) => map.set(item.date, [...(map.get(item.date) ?? []), item.session]));
    return map;
  }, [occurrences]);

  // Ngày thuộc phần lộ trình TIẾP THEO (lộ trình con nối sau) → vẽ khác màu để phân biệt với phần cha.
  // Ngày đã trôi qua hẳn không còn là "tiếp theo": không tô xanh dương cho ngày đã qua chưa tập.
  const nextDates = useMemo(() => new Set(occurrences
    .filter((item) => item.part === 'next' && !isPastDay(item.date, byDate.get(item.date) ?? [], today, nowMinutes))
    .map((item) => item.date)), [occurrences, byDate, today, nowMinutes]);
  // Ngày có buổi của phần cha: ngày trùng cả hai phần vẫn giữ màu của lộ trình chính.
  const currentDates = useMemo(() => new Set(occurrences.filter((item) => item.part === 'current').map((item) => item.date)), [occurrences]);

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
      <View style={[styles.summaryPill, { backgroundColor: colors.primarySoft }]}>
        <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
        <Text style={styles.summaryText}>{byDate.size} ngày có buổi tập</Text>
      </View>
      <View style={[styles.summaryPill, { backgroundColor: colors.primarySoft }]}>
        <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
        <Text style={styles.summaryText}>{nextPart ? 'Phần trước' : 'Đang chạy'}</Text>
      </View>
      <View style={[styles.summaryPill, { backgroundColor: colors.successSoft }]}>
        <View style={[styles.legendDot, { backgroundColor: colors.success }]} />
        <Text style={styles.summaryText}>Đã xong</Text>
      </View>
      {nextPart ? <View style={[styles.summaryPill, { backgroundColor: colors.infoSoft }]}>
        <View style={[styles.legendDot, { backgroundColor: colors.info }]} />
        <Text style={styles.summaryText}>Phần tiếp theo</Text>
      </View> : null}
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
        // Quy ước màu: ngày đã hoàn thành xong → xanh lá; ngày đã trôi qua → trung tính;
        // phần lộ trình tiếp theo → xanh dương nhạt; còn lại (đang chạy) → xanh thương hiệu.
        const isDone = completedSet.has(iso);
        const isNext = nextDates.has(iso) && !currentDates.has(iso);
        const isPast = !isDone && !isNext && isPastDay(iso, sessions, today, nowMinutes);
        const tint = isDone ? colors.success : isPast ? colors.textTertiary : isNext ? colors.info : colors.primary;
        return <Pressable
          key={iso}
          disabled={!hasSession}
          onPress={() => {
            setSelected(isSelected ? null : iso);
            // Bấm ngày có buổi → mở màn chi tiết ngày để xem tập những gì (chỉ khi có id lộ trình).
            if (hasSession && canOpenDayDetail) router.push({ pathname: `/(user)/${dayRoute}`, params: { id: String(roadmapId), date: iso } });
          }}
          accessibilityRole="button"
          accessibilityLabel={hasSession ? `Ngày ${dayNumber}, ${sessions.length} buổi tập${isDone ? ', đã hoàn thành' : ''}${isPast ? ', đã qua' : ''}${isNext ? ', phần lộ trình tiếp theo' : ''}` : `Ngày ${dayNumber}`}
          style={({ pressed }) => [
            styles.cell,
            hasSession && { backgroundColor: isDone ? colors.successSoft : isPast ? colors.surfaceRaised : isNext ? colors.infoSoft : colors.primarySoft },
            isToday && styles.todayCell,
            isSelected && styles.selectedCell,
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text style={[styles.dayNumber, hasSession && { color: tint }, isToday && !hasSession && styles.todayNumber]}>{dayNumber}</Text>
          {hasSession ? <View style={[styles.cellDot, { backgroundColor: tint }]} /> : null}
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
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: spacing.sm },
  summaryPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.primarySoft },
  summaryText: { ...typography.micro, color: colors.textPrimary, fontWeight: '700' },
  weekRow: { flexDirection: 'row', marginTop: spacing.lg, marginBottom: spacing.xs },
  weekday: { flex: 1, textAlign: 'center', ...typography.micro, color: colors.textTertiary, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, gap: 3 },
  // Quy ước màu: buổi còn đang chạy → xanh thương hiệu; ngày đã qua → trung tính; buổi đã xong → xanh lá; phần tiếp theo → xanh dương nhạt.
  sessionCell: { backgroundColor: colors.primarySoft },
  doneSessionCell: { backgroundColor: colors.successSoft },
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
