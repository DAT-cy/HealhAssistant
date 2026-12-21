import type { RoadmapSlotRequest, SessionPeriod } from '@/api/services/coach.service';

export const weekdays = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
export const periods: { key: SessionPeriod; label: string; icon: 'sunny-outline' | 'partly-sunny-outline' | 'moon-outline' }[] = [
  { key: 'MORNING', label: 'Sáng', icon: 'sunny-outline' },
  { key: 'AFTERNOON', label: 'Chiều', icon: 'partly-sunny-outline' },
  { key: 'EVENING', label: 'Tối', icon: 'moon-outline' },
];
export const activityTypes = [
  { key: 'RUNNING' as const, label: 'Chạy bộ' },
  { key: 'GYM' as const, label: 'Gym' },
  { key: 'WALKING' as const, label: 'Đi bộ' },
  { key: 'STRENGTH' as const, label: 'Sức mạnh' },
  { key: 'MOBILITY' as const, label: 'Giãn cơ' },
];

export interface ActivityOption { key: string; label: string; icon?: string | null }

/**
 * Chuyển danh mục bộ môn từ API thành lựa chọn loại hoạt động cho khung giờ.
 * Giữ thứ tự Admin cấu hình và bỏ trùng theo loại (nhiều bộ môn có thể cùng một loại, vd. Bơi lội/Nhảy dây = OTHER).
 */
export function toActivityOptions(sports: { activityType: string; name: string; icon?: string | null }[] | undefined | null): ActivityOption[] {
  if (!sports?.length) return activityTypes;
  const options: ActivityOption[] = [];
  const seen = new Set<string>();
  for (const sport of sports) {
    if (seen.has(sport.activityType)) continue;
    seen.add(sport.activityType);
    options.push({ key: sport.activityType, label: sport.name, icon: sport.icon ?? null });
  }
  return options.length ? options : activityTypes;
}

/** Chế độ dinh dưỡng áp dụng kèm lộ trình tập (gửi AI làm ngữ cảnh, không thay đổi lịch tập). */
export const nutritionModes = [
  { key: 'BALANCED', label: 'Cân bằng' },
  { key: 'WEIGHT_LOSS', label: 'Giảm cân' },
  { key: 'MUSCLE_GAIN', label: 'Tăng cơ' },
  { key: 'LOW_CARB', label: 'Ít tinh bột' },
  { key: 'VEGETARIAN', label: 'Ăn chay' },
] as const;
export type NutritionMode = typeof nutritionModes[number]['key'];

/** Tóm tắt chế độ dinh dưỡng theo ngày để đưa vào ngữ cảnh AI; rỗng khi người dùng không áp dụng. */
export function nutritionSummary(enabled: boolean, mode: NutritionMode, dates: string[]) {
  if (!enabled || !dates.length) return '';
  const label = nutritionModes.find((item) => item.key === mode)?.label ?? mode;
  const days = dates.slice().sort().map((date) => `${weekdays[dayOfWeekOf(date) - 1]} ${date.slice(8, 10)}/${date.slice(5, 7)}`);
  return `Chế độ dinh dưỡng: ${label} vào ${days.join(', ')}.`;
}

/** Giờ 3 bữa trong ngày (HH:mm) – người dùng chỉnh được, mặc định 07:00/12:00/18:30. */
export interface MealTimes { breakfast: string; lunch: string; dinner: string }

export const MEAL_LABELS: { key: keyof MealTimes; label: string }[] = [
  { key: 'breakfast', label: 'Sáng' },
  { key: 'lunch', label: 'Trưa' },
  { key: 'dinner', label: 'Tối' },
];

export function defaultMealTimes(): MealTimes {
  return { breakfast: '07:00', lunch: '12:00', dinner: '18:30' };
}

/** Giờ bữa phải đúng HH:mm và tăng dần (sáng < trưa < tối). Trả lý do chặn hoặc chuỗi rỗng. */
export function mealTimeError(times: MealTimes | undefined) {
  if (!times) return 'Chưa có giờ bữa ăn.';
  const values = MEAL_LABELS.map((meal) => timeMinutes(times[meal.key]));
  if (values.some((value) => value === null)) return 'Nhập giờ bữa ăn đúng dạng HH:mm.';
  const [breakfast, lunch, dinner] = values as number[];
  if (!(breakfast < lunch && lunch < dinner)) return 'Giờ bữa phải tăng dần: sáng < trưa < tối.';
  return '';
}

/** Áp giờ của một ngày cho tất cả ngày ăn đã chọn (giữ nguyên bản gốc). */
export function applyMealTimesToAll(dates: string[], source: MealTimes): Record<string, MealTimes> {
  return Object.fromEntries(dates.map((date) => [date, { ...source }]));
}

/** Giờ bữa đầy đủ: ô nào trống/sai định dạng thì điền mặc định để "áp dụng cho tất cả" không lan ô trống. */
export function completeMealTimes(times: MealTimes | undefined): MealTimes {
  const fallback = defaultMealTimes();
  const source = times ?? fallback;
  return {
    breakfast: timeMinutes(source.breakfast) === null ? fallback.breakfast : source.breakfast,
    lunch: timeMinutes(source.lunch) === null ? fallback.lunch : source.lunch,
    dinner: timeMinutes(source.dinner) === null ? fallback.dinner : source.dinner,
  };
}

/** Danh sách giờ bữa theo ngày để gửi backend; ngày thiếu giờ dùng mặc định. */
export function mealTimesPayload(dates: string[], mealTimes: Record<string, MealTimes>) {
  return dates.slice().sort().map((date) => ({ date, ...(mealTimes[date] ?? defaultMealTimes()) }));
}

export function timeMinutes(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

export function scheduleError(slots: RoadmapSlotRequest[]) {
  if (!slots.length) return 'Chọn ít nhất một khung giờ tập trong tuần.';
  const byDay = new Map<number, RoadmapSlotRequest[]>();
  for (const slot of slots) {
    const start = timeMinutes(slot.startTime);
    const end = timeMinutes(slot.endTime);
    // Nội dung buổi tập là tùy chọn: chỉ chặn khi quá dài (giới hạn 100 ký tự của backend).
    if (slot.activity.length > 100) return 'Nội dung buổi tập tối đa 100 ký tự.';
    if (start === null || end === null || end <= start) return 'Nhập giờ hợp lệ và giờ kết thúc phải sau giờ bắt đầu.';
    if (end - start < 15 || end - start > 240) return 'Mỗi khung tập cần dài từ 15 đến 240 phút.';
    const periodValid = slot.sessionPeriod === 'MORNING' ? start < 720 && end <= 720
      : slot.sessionPeriod === 'AFTERNOON' ? start >= 720 && start <= 1080 && end > 720 && end <= 1080
        : start >= 1080 && end > 1080;
    if (!periodValid) return 'Giờ tập chưa nằm trong buổi đã chọn.';
    byDay.set(slot.dayOfWeek, [...(byDay.get(slot.dayOfWeek) ?? []), slot]);
  }
  for (const daySlots of byDay.values()) {
    const ordered = daySlots.slice().sort((a, b) => (timeMinutes(a.startTime) ?? 0) - (timeMinutes(b.startTime) ?? 0));
    for (let index = 1; index < ordered.length; index++) {
      if ((timeMinutes(ordered[index].startTime) ?? 0) < (timeMinutes(ordered[index - 1].endTime) ?? 0)) return 'Các khung giờ trong cùng ngày không được trùng nhau.';
    }
  }
  return '';
}

export function weeklyMinutes(slots: RoadmapSlotRequest[]) {
  return slots.reduce((total, slot) => total + Math.max(0, (timeMinutes(slot.endTime) ?? 0) - (timeMinutes(slot.startTime) ?? 0)), 0);
}

/**
 * Sau bước "Tạo phương án": quyết định wizard làm gì theo `routingDecision` của backend.
 * - OPTIONS: hiện các phương án để người dùng chọn (AI tự tạo).
 * - SENT_TO_DOCTOR: đã gửi bác sĩ kiểm tra -> đóng wizard, báo toast, màn Lộ trình hiện thẻ theo dõi.
 * - STAY: cần người dùng đọc kỹ (cấp cứu / cần bổ sung) -> giữ màn hình thông báo.
 */
export function previewOutcome(decision: string | null | undefined): 'OPTIONS' | 'SENT_TO_DOCTOR' | 'STAY' {
  if (!decision || decision === 'AUTO_ROADMAP') return 'OPTIONS';
  if (decision === 'DOCTOR_REVIEW_REQUIRED') return 'SENT_TO_DOCTOR';
  return 'STAY';
}

/**
 * Nội dung toast sau khi lộ trình được chuyển bác sĩ.
 * Backend dùng lại yêu cầu cũ nếu người dùng còn yêu cầu chưa xong -> phải báo đúng là "vẫn đang xử lý",
 * không được báo "đã gửi" như thể vừa tạo yêu cầu mới.
 */
export function doctorRoutingNotice(reviewRequestId: number | null | undefined, knownRequestIds: number[], reason?: string | null) {
  if (reviewRequestId != null && knownRequestIds.includes(reviewRequestId)) {
    return { kind: 'warning' as const, title: `Yêu cầu #${reviewRequestId} vẫn đang được xử lý`, description: 'Chưa tạo yêu cầu mới. Hãy chờ bác sĩ phản hồi yêu cầu hiện tại.' };
  }
  return {
    kind: 'info' as const,
    title: reviewRequestId != null ? `Đã gửi bác sĩ kiểm tra (yêu cầu #${reviewRequestId})` : 'Đã gửi bác sĩ kiểm tra',
    description: reason || 'Lộ trình sẽ được áp dụng sau khi bác sĩ duyệt.',
  };
}

/** Backend báo chưa đồng ý sử dụng dữ liệu hồ sơ → hiện nút đồng ý ngay tại màn lỗi. */
export function needsConsent(message: string | null | undefined) {
  return !!message && message.toLowerCase().includes('đồng ý sử dụng dữ liệu');
}

/** Ngày "YYYY-MM-DD" → thứ theo quy ước lịch tập (1 = Thứ 2 … 7 = Chủ nhật). */
export function dayOfWeekOf(date: string) {
  const day = new Date(`${date}T00:00:00`).getDay();
  return day === 0 ? 7 : day;
}

/** Các ngày đã chọn ở bước 2 → các thứ tập trong tuần (không trùng, tăng dần) + ngày bắt đầu (ngày sớm nhất). */
export function datesToSchedule(dates: string[]) {
  const sorted = [...dates].sort();
  return { startDate: sorted[0] ?? null, weekdaysSelected: [...new Set(sorted.map(dayOfWeekOf))].sort((a, b) => a - b) };
}

/** N ngày tới tính từ hôm nay theo giờ máy (YYYY-MM-DD), không lệch ngày quanh nửa đêm như toISOString. */
export function upcomingDates(count = 7, from = new Date()) {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + index);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
}

/** Cộng thêm ngày vào một ngày ISO (yyyy-mm-dd) theo giờ máy, trả lại yyyy-mm-dd. */
export function addDaysIso(iso: string, days: number) {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export const DISPLAY_STEPS = 8;
/** Bước hiển thị: bước 7 (chọn phương án), 8 (chi tiết) và 9 (lịch chi tiết) là các bước riêng, nên 1…9 hiện là 1…8. */
export function displayStep(step: number) {
  return Math.min(step, DISPLAY_STEPS);
}

/**
 * Lịch chi tiết AI sinh phải khớp ĐÚNG các khung giờ người dùng chọn ở bước 4:
 * cùng ngày, cùng giờ bắt đầu, không thừa, không thiếu. Trả về lý do chặn hoặc chuỗi rỗng.
 */
export function scheduleMismatch(
  slots: RoadmapSlotRequest[],
  days: { dayOfWeek: number; startTime?: string | null; endTime?: string | null; meals?: string[] | null }[],
): string {
  if (!days.length) return 'Chưa có lịch chi tiết cho các khung giờ đã chọn. Hãy tạo lại lịch.';
  const key = (dayOfWeek: number, startTime: string | null | undefined) => `${dayOfWeek}@${startTime ?? ''}`;
  const expected = slots.map((slot) => key(slot.dayOfWeek, slot.startTime)).sort();
  // Bữa ăn (không phải buổi tập) không tính khi đối chiếu khung giờ đã chọn.
  const actual = days.filter((day) => !(day.meals?.length && !day.endTime)).map((day) => key(day.dayOfWeek, day.startTime)).sort();
  if (expected.join('|') === actual.join('|')) return '';
  const missing = expected.filter((item) => !actual.includes(item)).length;
  const extra = actual.filter((item) => !expected.includes(item)).length;
  return `Lịch AI chưa khớp lịch bạn chọn ở bước 4${missing ? ` (thiếu ${missing} buổi)` : ''}${extra ? ` (thừa ${extra} buổi)` : ''}. Hãy tạo lại lịch.`;
}

/** Hồ sơ lưu mục tiêu mặc định "HEALTH_RECORD" khi chưa chọn → hiển thị câu dễ hiểu. */
export function goalLabel(goal: string | null | undefined) {
  return !goal || !goal.trim() || goal.trim().toUpperCase() === 'HEALTH_RECORD' ? 'cải thiện sức khỏe' : goal.trim();
}
