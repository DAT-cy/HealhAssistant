import { toast } from 'sonner-native';
import { notify } from '@/utils/notify';
import { pendingRequestBlock } from '@/utils/doctorReview';
import { doctorRoutingNotice, nutritionSummary, previewOutcome, applyMealTimesToAll, defaultMealTimes, mealTimeError, mealTimesPayload } from './roadmapWizard.utils';

describe('giờ bữa ăn dinh dưỡng', () => {
  it('mặc định 07:00 / 12:00 / 18:30', () => {
    expect(defaultMealTimes()).toEqual({ breakfast: '07:00', lunch: '12:00', dinner: '18:30' });
  });
  it('chặn giờ sai định dạng hoặc không tăng dần', () => {
    expect(mealTimeError(defaultMealTimes())).toBe('');
    expect(mealTimeError({ breakfast: '7h', lunch: '12:00', dinner: '18:30' })).toContain('HH:mm');
    expect(mealTimeError({ breakfast: '12:00', lunch: '07:00', dinner: '18:30' })).toContain('tăng dần');
    expect(mealTimeError(undefined)).not.toBe('');
  });
  it('áp giờ một ngày cho mọi ngày ăn (không đổi bản gốc)', () => {
    const source = { breakfast: '08:00', lunch: '13:00', dinner: '20:00' };
    const all = applyMealTimesToAll(['2026-11-20', '2026-11-22'], source);
    expect(Object.keys(all)).toEqual(['2026-11-20', '2026-11-22']);
    expect(all['2026-11-22']).toEqual(source);
    expect(all['2026-11-22']).not.toBe(source);
  });
  it('payload gửi backend có đủ ngày, ngày thiếu giờ dùng mặc định', () => {
    expect(mealTimesPayload(['2026-11-22', '2026-11-20'], { '2026-11-20': { breakfast: '06:00', lunch: '11:00', dinner: '18:00' } })).toEqual([
      { date: '2026-11-20', breakfast: '06:00', lunch: '11:00', dinner: '18:00' },
      { date: '2026-11-22', breakfast: '07:00', lunch: '12:00', dinner: '18:30' },
    ]);
  });
});

describe('previewOutcome: wizard làm gì sau khi tạo phương án', () => {
  it.each([
    [undefined, 'OPTIONS'],
    [null, 'OPTIONS'],
    ['AUTO_ROADMAP', 'OPTIONS'],
    ['DOCTOR_REVIEW_REQUIRED', 'SENT_TO_DOCTOR'],
    ['URGENT_MEDICAL_ATTENTION', 'STAY'],
    ['NEED_MORE_INFORMATION', 'STAY'],
  ])('%s -> %s', (decision, expected) => {
    expect(previewOutcome(decision)).toBe(expected);
  });
});

describe('notify (sonner-native)', () => {
  it('chuyển đúng loại toast và mô tả', () => {
    notify.success('Tạo lộ trình thành công', 'Giảm cân');
    notify.info('Đã gửi bác sĩ kiểm tra');
    expect(toast.success).toHaveBeenCalledWith('Tạo lộ trình thành công', { description: 'Giảm cân' });
    expect(toast.info).toHaveBeenCalledWith('Đã gửi bác sĩ kiểm tra', { description: undefined });
  });
});

describe('doctorRoutingNotice: báo đúng khi backend dùng lại yêu cầu cũ', () => {
  it('yêu cầu đã có từ trước -> cảnh báo "vẫn đang được xử lý"', () => {
    expect(doctorRoutingNotice(2, [1, 2], 'Yêu cầu trước đó vẫn đang được xử lý.')).toMatchObject({ kind: 'warning', title: 'Yêu cầu #2 vẫn đang được xử lý' });
  });
  it('yêu cầu mới -> "Đã gửi bác sĩ kiểm tra" kèm số yêu cầu và lý do', () => {
    expect(doctorRoutingNotice(3, [1, 2], 'Chính sách bệnh lý yêu cầu bác sĩ kiểm tra')).toEqual({
      kind: 'info', title: 'Đã gửi bác sĩ kiểm tra (yêu cầu #3)', description: 'Chính sách bệnh lý yêu cầu bác sĩ kiểm tra',
    });
  });
  it('backend không trả id -> vẫn báo đã gửi', () => {
    expect(doctorRoutingNotice(null, [1], null)).toMatchObject({ kind: 'info', title: 'Đã gửi bác sĩ kiểm tra' });
  });
});

describe('pendingRequestBlock: chặn tạo lộ trình khi còn yêu cầu chưa xong', () => {
  const r = (id: number, status: string, createdAt: string) => ({ id, status, createdAt });
  it('không có yêu cầu hoặc tất cả đã xong -> cho tạo', () => {
    expect(pendingRequestBlock(undefined)).toBeNull();
    expect(pendingRequestBlock([r(1, 'COMPLETED', '2026-11-18T00:00:00Z'), r(2, 'REJECTED', '2026-11-18T01:00:00Z')])).toBeNull();
  });
  it('còn yêu cầu chờ bổ sung -> chặn, nêu đúng số yêu cầu và hướng dẫn bổ sung', () => {
    const block = pendingRequestBlock([r(1, 'COMPLETED', '2026-11-18T00:00:00Z'), r(2, 'NEED_MORE_INFO', '2026-11-18T01:00:00Z')]);
    expect(block?.title).toBe('Bạn đang có yêu cầu #2 chờ bác sĩ');
    expect(block?.description).toContain('bổ sung');
  });
  it('nhiều yêu cầu đang mở -> nêu yêu cầu mới nhất', () => {
    expect(pendingRequestBlock([r(5, 'ASSIGNED', '2026-11-18T00:00:00Z'), r(6, 'IN_REVIEW', '2026-11-18T02:00:00Z')])?.title).toContain('#6');
  });
});

import { needsConsent } from './roadmapWizard.utils';

describe('needsConsent', () => {
  it('nhận ra lỗi chưa đồng ý dữ liệu', () => {
    expect(needsConsent('Cần đồng ý sử dụng dữ liệu hồ sơ trước.')).toBe(true);
    expect(needsConsent('Hệ thống AI đang bận.')).toBe(false);
    expect(needsConsent(null)).toBe(false);
  });
});

describe('scheduleMismatch: lịch AI phải khớp đúng khung giờ bước 4', () => {
  const slots = [
    { dayOfWeek: 4, sessionPeriod: 'MORNING', startTime: '06:00', endTime: '06:30', activityType: 'GYM', activity: 'Tập' },
    { dayOfWeek: 4, sessionPeriod: 'EVENING', startTime: '19:00', endTime: '19:30', activityType: 'GYM', activity: 'Tập' },
  ] as const;
  it('khớp đúng ngày + giờ bắt đầu -> cho xác nhận', () => {
    expect(scheduleMismatch([...slots], [{ dayOfWeek: 4, startTime: '19:00' }, { dayOfWeek: 4, startTime: '06:00' }])).toBe('');
  });
  it('AI thêm buổi không có trong lịch chọn -> chặn, báo thừa', () => {
    expect(scheduleMismatch([...slots], [{ dayOfWeek: 4, startTime: '06:00' }, { dayOfWeek: 4, startTime: '14:00' }, { dayOfWeek: 4, startTime: '19:00' }])).toContain('thừa 1 buổi');
  });
  it('AI bỏ sót buổi -> chặn, báo thiếu', () => {
    expect(scheduleMismatch([...slots], [{ dayOfWeek: 4, startTime: '06:00' }])).toContain('thiếu 1 buổi');
  });
  it('bữa ăn (có thực đơn, không có giờ kết thúc) không bị tính là buổi thừa', () => {
    expect(scheduleMismatch([...slots], [{ dayOfWeek: 4, startTime: '06:00', endTime: '06:30' }, { dayOfWeek: 4, startTime: '12:00', endTime: null, meals: ['Bữa trưa 12:00 · Giảm cân'] }, { dayOfWeek: 4, startTime: '19:00', endTime: '19:30' }])).toBe('');
  });
  it('lịch chi tiết còn là của lần chọn trước (khác thứ) -> chặn', () => {
    expect(scheduleMismatch([...slots], [{ dayOfWeek: 5, startTime: '06:00' }, { dayOfWeek: 5, startTime: '19:00' }])).not.toBe('');
  });
  it('chưa có lịch chi tiết -> chặn', () => {
    expect(scheduleMismatch([...slots], [])).toContain('Chưa có lịch chi tiết');
  });
});

import { datesToSchedule, dayOfWeekOf, displayStep, goalLabel, upcomingDates, DISPLAY_STEPS, scheduleMismatch, toActivityOptions, activityTypes } from './roadmapWizard.utils';

describe('toActivityOptions: bước 5 dùng bộ môn từ API, lỗi thì dùng mặc định', () => {
  it('không có dữ liệu -> giữ danh sách mặc định', () => {
    expect(toActivityOptions(undefined)).toBe(activityTypes);
    expect(toActivityOptions([])).toBe(activityTypes);
  });
  it('giữ thứ tự Admin cấu hình và bỏ trùng loại hoạt động', () => {
    const options = toActivityOptions([
      { activityType: 'OTHER', name: 'Bơi lội', icon: 'water' },
      { activityType: 'RUNNING', name: 'Chạy bộ', icon: 'walk' },
      { activityType: 'OTHER', name: 'Nhảy dây', icon: 'infinite' },
    ]);
    expect(options).toEqual([
      { key: 'OTHER', label: 'Bơi lội', icon: 'water' },
      { key: 'RUNNING', label: 'Chạy bộ', icon: 'walk' },
    ]);
  });
});

describe('bước 2 chọn nhiều ngày (bỏ bước chọn thứ)', () => {
  it('ngày → thứ (Thứ 2 = 1 … Chủ nhật = 7)', () => {
    expect(dayOfWeekOf('2026-11-23')).toBe(1);
    expect(dayOfWeekOf('2026-11-22')).toBe(7);
  });

  it('nhiều ngày → các thứ tập + ngày bắt đầu là ngày sớm nhất', () => {
    expect(datesToSchedule(['2026-11-25', '2026-11-20', '2026-11-22'])).toEqual({ startDate: '2026-11-20', weekdaysSelected: [3, 5, 7] });
    expect(datesToSchedule([])).toEqual({ startDate: null, weekdaysSelected: [] });
  });

  it('7 ngày tới tính theo giờ máy', () => {
    expect(upcomingDates(3, new Date(2026, 10, 30, 23, 30))).toEqual(['2026-11-30', '2026-12-01', '2026-12-02']);
  });

  it('đánh số bước hiển thị 1/8 → 8/8 (chọn phương án, chi tiết, lịch tập là các bước riêng)', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(displayStep)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 8]);
    expect(DISPLAY_STEPS).toBe(8);
  });

  it('không hiện mã HEALTH_RECORD', () => {
    expect(goalLabel('HEALTH_RECORD')).toBe('cải thiện sức khỏe');
    expect(goalLabel('Giảm cân')).toBe('Giảm cân');
  });

  it('tóm tắt dinh dưỡng theo ngày (rỗng khi không áp dụng)', () => {
    expect(nutritionSummary(false, 'WEIGHT_LOSS', ['2026-11-20'])).toBe('');
    expect(nutritionSummary(true, 'WEIGHT_LOSS', [])).toBe('');
    // 2026-11-20 là thứ 6, 2026-11-22 là chủ nhật
    expect(nutritionSummary(true, 'WEIGHT_LOSS', ['2026-11-22', '2026-11-20']))
      .toBe('Chế độ dinh dưỡng: Giảm cân vào Thứ 6 20/11, Chủ nhật 22/11.');
  });
});
