import { fireEvent, screen } from '@testing-library/react-native';
import React from 'react';
import { renderScreen } from '@/test-utils/render';
import { MealRecipeSection } from './MealScheduleCard';
import { skippedCountExcluding } from '@/utils/skipRule';
import type { RoadmapPlanSlot } from '@/api/services/coach.service';

const recipe = {
  available: true,
  dishName: 'Bánh mì nguyên cám kẹp trứng luộc',
  servings: 1, prepMinutes: 5, cookMinutes: 10, cookingMethod: 'luộc',
  ingredients: [{ name: 'Trứng gà', amount: '2 quả', note: '' }, { name: 'Bánh mì nguyên cám', amount: '2 lát', note: 'thay bằng yến mạch' }],
  steps: ['Luộc trứng 9 phút.', 'Ngâm nước lạnh, bóc vỏ.'],
  healthyTips: ['Không phết bơ.'],
};

describe('MealRecipeSection', () => {
  it('mở ra xem nguyên liệu và các bước chế biến', async () => {
    await renderScreen(<MealRecipeSection recipe={recipe} />);
    expect(screen.queryByText('Cách làm')).toBeNull();
    await fireEvent.press(screen.getByText('Xem cách chế biến'));
    expect(screen.getByText('Bánh mì nguyên cám kẹp trứng luộc')).toBeTruthy();
    expect(screen.getByText('1 phần · sơ chế 5 phút · nấu 10 phút · luộc')).toBeTruthy();
    expect(screen.getByText('• Bánh mì nguyên cám: 2 lát (thay bằng yến mạch)')).toBeTruthy();
    expect(screen.getByText('Luộc trứng 9 phút.')).toBeTruthy();
    expect(screen.getByText('• Không phết bơ.')).toBeTruthy();
  });

  it('không hiện gì khi AI không có công thức', async () => {
    await renderScreen(<MealRecipeSection recipe={{ ...recipe, available: false }} />);
    expect(screen.queryByText('Xem cách chế biến')).toBeNull();
  });
});

describe('skippedCountExcluding', () => {
  const slot = (id: number, status: RoadmapPlanSlot['status']) => ({ id, status }) as RoadmapPlanSlot;
  it('đếm số hoạt động đã bỏ qua trong ngày, không tính khung đang xét', () => {
    expect(skippedCountExcluding([slot(1, 'SKIPPED'), slot(2, 'UPCOMING'), slot(3, 'COMPLETED')], 2)).toBe(1);
    expect(skippedCountExcluding([slot(1, 'SKIPPED')], 1)).toBe(0);
    expect(skippedCountExcluding(undefined, 1)).toBe(0);
  });
});
