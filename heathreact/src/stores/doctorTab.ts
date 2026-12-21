import { create } from 'zustand';

export type DoctorTabValue = 'overview' | 'diseases' | 'reviews';

interface DoctorTabState {
  /** Tab đang mở ở trang Tổng quan bác sĩ. */
  tab: DoctorTabValue;
  setTab: (tab: DoctorTabValue) => void;
}

/**
 * Tab của trang Tổng quan bác sĩ nằm ngoài màn hình vì menu dưới cùng được gắn
 * một lần ở layout (/doctor). Nhờ vậy menu luôn sáng đúng mục dù tab đổi từ
 * menu hay từ chính nội dung trang.
 */
export const useDoctorTab = create<DoctorTabState>((set) => ({
  tab: 'overview',
  setTab: (tab) => set({ tab }),
}));
