import { cleanup, fireEvent, screen } from '@testing-library/react-native';
import React from 'react';
import { navigationService } from '@/routes';
import { useUserStore } from '@/stores/user';
import { renderScreen } from '@/test-utils/render';
import { AdminNavBar, navKeyFromSegments } from './AdminNavBar';

jest.mock('@/routes', () => ({ navigationService: { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() } }));

afterEach(cleanup);

let mockSegments: string[] = ['admin'];
jest.mock('expo-router', () => ({ useSegments: () => mockSegments }));

describe('navKeyFromSegments', () => {
  it('ánh xạ đường dẫn admin / doctor sang đúng mục menu', () => {
    expect(navKeyFromSegments(['admin'])).toBe('dashboard');
    expect(navKeyFromSegments(['admin', 'diseases'])).toBe('diseases');
    expect(navKeyFromSegments(['doctor', 'knowledge'])).toBe('knowledge');
    expect(navKeyFromSegments(['doctor', 'exercises'])).toBe('exercises');
    expect(navKeyFromSegments(['user', 'roadmap'])).toBeUndefined();
  });
});

describe('AdminNavBar', () => {
  beforeEach(() => {
    mockSegments = ['admin'];
    useUserStore.setState({ role: 'ROLE_ADMIN' });
  });

  it('Admin thấy đủ mục menu', async () => {
    await renderScreen(<AdminNavBar />);
    for (const label of ['Tổng quan', 'Bệnh lý', 'Kho tri thức', 'Bài tập', 'Bộ môn', 'Design']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('bấm một mục chuyển tới route tương ứng, mục đang mở thì không chuyển lại', async () => {
    mockSegments = ['admin', 'diseases'];
    await renderScreen(<AdminNavBar />);
    expect(screen.getByLabelText('Bệnh lý').props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByLabelText('Bệnh lý'));
    expect(navigationService.replace).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Kho tri thức'));
    expect(navigationService.replace).toHaveBeenCalledWith('AdminKnowledge');
  });

  it('Bác sĩ có một hàng menu duy nhất: tab + trang riêng, không có Design', async () => {
    useUserStore.setState({ role: 'ROLE_DOCTOR' });
    mockSegments = ['doctor'];
    await renderScreen(<AdminNavBar isDoctor />);
    expect(screen.queryByText('Design')).toBeNull();
    for (const label of ['Tổng quan', 'Bệnh lý', 'Yêu cầu', 'Kho tri thức', 'Bài tập']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    await fireEvent.press(await screen.findByLabelText('Bài tập'));
    expect(navigationService.replace).toHaveBeenCalledWith('DoctorExercises');
  });

  it('trang Tổng quan bác sĩ: bấm tab gọi onSelectTab, mục Yêu cầu hiện số việc cần xử lý', async () => {
    useUserStore.setState({ role: 'ROLE_DOCTOR' });
    mockSegments = ['doctor'];
    const onSelectTab = jest.fn();
    await renderScreen(<AdminNavBar isDoctor active="dashboard" tab="overview" onSelectTab={onSelectTab} badge={5} />);
    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.getByLabelText('Tổng quan').props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByLabelText('Yêu cầu'));
    expect(onSelectTab).toHaveBeenCalledWith('reviews');
  });

  it('trang khác trong khu Bác sĩ: bấm tab mở lại Tổng quan đúng tab qua tham số route', async () => {
    useUserStore.setState({ role: 'ROLE_DOCTOR' });
    mockSegments = ['doctor', 'knowledge'];
    await renderScreen(<AdminNavBar isDoctor />);
    expect(screen.getByLabelText('Kho tri thức').props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByLabelText('Bệnh lý'));
    expect(navigationService.replace).toHaveBeenCalledWith('DoctorDashboard', { tab: 'diseases' });
  });
});
