import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import NutritionAiChatModal from './NutritionAiChatModal';
import type { DayMeal } from '@/api/services/nutrition-roadmap.service';

jest.mock('@/api/services/nutrition-roadmap.service', () => ({
  MEAL_LABELS: { BREAKFAST: 'Buổi sáng', LUNCH: 'Buổi trưa', DINNER: 'Buổi tối' },
  nutritionRoadmapService: {
    askMeal: jest.fn(() => Promise.resolve({ answer: 'Ăn đủ đạm và rau.' })),
    askOption: jest.fn(() => Promise.resolve({ answer: 'Món này khoảng 380 kcal.' })),
  },
}));

const meal: DayMeal = {
  id: 1,
  mealType: 'BREAKFAST',
  status: 'PENDING',
  selectedOptionId: null,
  selectedName: null,
  completedAt: null,
  skippedReason: null,
  options: [],
};

function chat(props: Partial<React.ComponentProps<typeof NutritionAiChatModal>> = {}) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  return (
    <QueryClientProvider client={queryClient}>
      <NutritionAiChatModal visible onClose={jest.fn()} meal={meal} dayIndex={1} date="2026-12-15" selectedOption={null} {...props} />
    </QueryClientProvider>
  );
}

describe('Bong bóng chat dinh dưỡng AI', () => {
  it('hiện ngữ cảnh ngày – bữa và trả lời dạng bong bóng', async () => {
    await render(chat());

    expect(screen.getByText('Trợ lý dinh dưỡng AI')).toBeTruthy();
    expect(screen.getByText(/Buổi sáng · Ngày 1/)).toBeTruthy();

    fireEvent.press(screen.getByText('Món này cần nguyên liệu gì?'));

    expect(await screen.findByText('Ăn đủ đạm và rau.')).toBeTruthy();
  });

  it('thu gọn chat thành bong bóng và mở rộng lại khi bấm vào bong bóng', async () => {
    await render(chat());

    expect(screen.queryByLabelText('Mở rộng chat dinh dưỡng AI')).toBeNull();
    await act(async () => { fireEvent.press(screen.getByLabelText('Thu gọn chat')); });
    expect(screen.getByLabelText('Mở rộng chat dinh dưỡng AI')).toBeTruthy();

    await act(async () => { fireEvent.press(screen.getByLabelText('Mở rộng chat dinh dưỡng AI')); });
    expect(screen.queryByLabelText('Mở rộng chat dinh dưỡng AI')).toBeNull();
    expect(screen.getByText('Món này cần nguyên liệu gì?')).toBeTruthy();
  });

  it('giữ hội thoại riêng theo từng bữa khi chuyển qua lại', async () => {
    const { rerender } = await render(chat());
    fireEvent.press(screen.getByText('Món này cần nguyên liệu gì?'));

    await rerender(chat({ meal: { ...meal, id: 2, mealType: 'LUNCH' } }));
    expect(screen.getByText(/Buổi trưa · Ngày 1/)).toBeTruthy();

    await rerender(chat());
    expect(screen.getByText('Món này cần nguyên liệu gì?')).toBeTruthy();
  });
});
