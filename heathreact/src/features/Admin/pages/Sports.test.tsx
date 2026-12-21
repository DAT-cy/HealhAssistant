import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { sportAdminService } from '@/api/services/sport-admin.service';
import { useUserStore } from '@/stores/user';
import { renderScreen } from '@/test-utils/render';
import AdminSportsPage, { codeFromSportName, emptySportForm, formFromSport, toSportInput, validateSportForm } from './Sports';

jest.mock('@/api/services/sport-admin.service', () => ({ sportAdminService: { listAll: jest.fn(), create: jest.fn(), update: jest.fn(), setActive: jest.fn() } }));
jest.mock('@/routes', () => ({ navigationService: { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() } }));

const sports = jest.mocked(sportAdminService);
const item = (patch: Partial<NonNullable<Awaited<ReturnType<typeof sportAdminService.listAll>>>[number]> = {}) => ({
  id: 1, code: 'RUNNING', name: 'Chạy bộ', activityType: 'RUNNING' as const, keywords: ['chay bo', 'running'],
  icon: 'walk', sortOrder: 1, active: true, ...patch,
});

beforeEach(() => {
  jest.clearAllMocks();
  useUserStore.setState({ role: 'ROLE_ADMIN', username: 'admin' });
  sports.listAll.mockResolvedValue([item(), item({ id: 2, code: 'OLD', name: 'Bộ môn cũ', activityType: 'OTHER', active: false, keywords: [] })]);
});

describe('sport form', () => {
  it('tạo mã từ tên tiếng Việt và kiểm tra form', () => {
    expect(codeFromSportName('Leo núi')).toBe('LEO_NUI');
    expect(validateSportForm(emptySportForm, [])).toBe('Nhập tên bộ môn.');
    expect(validateSportForm({ ...emptySportForm, name: 'A', code: 'ALL' }, [])).toContain('ALL');
    expect(validateSportForm({ ...emptySportForm, name: 'A', code: 'GYM' }, [item({ code: 'GYM' })])).toBe('Mã bộ môn đã tồn tại.');
    const input = toSportInput({ ...emptySportForm, name: 'Bơi lội', activityType: 'OTHER', keywords: ' boi , swim ', icon: ' ', sortOrder: '9' });
    expect(input).toMatchObject({ code: 'BOI_LOI', name: 'Bơi lội', keywords: 'boi, swim', icon: null, sortOrder: 9 });
  });

  it('đổ form từ bộ môn có sẵn', () => {
    expect(formFromSport(item())).toMatchObject({ code: 'RUNNING', name: 'Chạy bộ', activityType: 'RUNNING', keywords: 'chay bo, running', sortOrder: '1' });
  });
});

describe('Trang Bộ môn', () => {
  it('liệt kê bộ môn kèm trạng thái', async () => {
    await renderScreen(<AdminSportsPage />);
    expect(await screen.findByText('Chạy bộ')).toBeTruthy();
    expect(screen.getByText('Bộ môn cũ')).toBeTruthy();
    expect(screen.getAllByText('Ngừng dùng').length).toBeGreaterThan(0);
  });

  it('thêm bộ môn: báo lỗi thiếu tên rồi gửi đúng dữ liệu', async () => {
    sports.create.mockResolvedValue(item({ id: 9, code: 'CLIMBING', name: 'Leo núi' }));
    await renderScreen(<AdminSportsPage />);
    await screen.findByText('Chạy bộ');
    await fireEvent.press(screen.getByTestId('add-sport'));
    await fireEvent.press(await screen.findByTestId('save-sport'));
    expect(await screen.findByTestId('sport-form-error')).toBeTruthy();
    expect(sports.create).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('sport-name'), 'Leo núi');
    await fireEvent.changeText(screen.getByTestId('sport-keywords'), 'leo nui, hiking');
    await fireEvent.press(screen.getByText('Khác'));
    await fireEvent.press(screen.getByTestId('save-sport'));
    await waitFor(() => expect(sports.create).toHaveBeenCalledWith(expect.objectContaining({
      code: 'LEO_NUI', name: 'Leo núi', activityType: 'OTHER', keywords: 'leo nui, hiking',
    })));
  });

  it('ngừng dùng bộ môn đang hoạt động', async () => {
    sports.setActive.mockResolvedValue(item({ active: false }));
    await renderScreen(<AdminSportsPage />);
    await screen.findByText('Chạy bộ');
    await fireEvent.press(screen.getAllByLabelText('Ngừng dùng')[0]);
    await waitFor(() => expect(sports.setActive).toHaveBeenCalledWith(1, false));
  });

  it('người dùng thường không vào được', async () => {
    useUserStore.setState({ role: 'ROLE_USER' });
    await renderScreen(<AdminSportsPage />);
    expect(screen.getByText('Chỉ dành cho quản trị viên')).toBeTruthy();
    expect(sports.listAll).not.toHaveBeenCalled();
  });
});
