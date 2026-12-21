import React, { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import MealTimeEditor from './MealTimeEditor';
import { renderScreen } from '@/test-utils/render';
import { applyMealTimesToAll, defaultMealTimes } from './roadmapWizard.utils';
import type { MealTimes } from './roadmapWizard.utils';

const DATES = ['2026-12-14', '2026-12-16'];

/** Bọc editor với state giống wizard để kiểm tra nút áp dụng thực sự đổi giờ mọi ngày. */
function Harness({ dates = DATES }: { dates?: string[] }) {
  const [mealTimes, setMealTimes] = useState<Record<string, MealTimes>>(() => Object.fromEntries(dates.map((date) => [date, defaultMealTimes()])));
  return <MealTimeEditor
    dates={dates}
    mealTimes={mealTimes}
    onChange={(date, times) => setMealTimes((current) => ({ ...current, [date]: times }))}
    onApplyAll={(date) => setMealTimes((current) => ({ ...current, ...applyMealTimesToAll(dates, current[date] ?? defaultMealTimes()) }))}
  />;
}

describe('MealTimeEditor', () => {
  it('hiện giờ của mọi ngày xếp chồng, không cần chuyển tab', async () => {
    await renderScreen(<Harness />);
    expect(screen.getByTestId('meal-2026-12-14-breakfast').props.value).toBe('07:00');
    expect(screen.getByTestId('meal-2026-12-16-breakfast').props.value).toBe('07:00');
  });

  it('bấm "Áp dụng cho tất cả" chép giờ của ngày đó cho mọi ngày', async () => {
    await renderScreen(<Harness />);
    await fireEvent.changeText(screen.getByTestId('meal-2026-12-14-breakfast'), '06:15');
    await fireEvent.press(screen.getByTestId('apply-meal-times-2026-12-14'));
    expect(screen.getByTestId('meal-2026-12-16-breakfast').props.value).toBe('06:15');
  });

  it('giờ sửa ở ngày này không tự ảnh hưởng ngày khác khi chưa bấm áp dụng', async () => {
    await renderScreen(<Harness />);
    await fireEvent.changeText(screen.getByTestId('meal-2026-12-14-lunch'), '11:00');
    expect(screen.getByTestId('meal-2026-12-16-lunch').props.value).toBe('12:00');
  });

  it('báo lỗi ngay dưới ngày có giờ chưa hợp lệ', async () => {
    await renderScreen(<Harness />);
    await fireEvent.changeText(screen.getByTestId('meal-2026-12-14-breakfast'), '13:00');
    expect(screen.getByTestId('meal-time-error-2026-12-14')).toBeTruthy();
    expect(screen.queryByTestId('meal-time-error-2026-12-16')).toBeNull();
  });
});
