import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { toast } from 'sonner-native';
import React from 'react';
import { doctorRequestService } from '@/api/services/doctor-request.service';
import type { DoctorReviewRequest } from '@/api/services/doctor.service';
import { renderScreen } from '@/test-utils/render';
import { profileService } from '@/api/services/profile.service';
import { personalAssistantService } from '@/api/services/personal-assistant.service';
import RoadmapPage, { profileDiseaseCodes } from './Roadmap';

jest.mock('expo-router', () => {
  const ReactActual = jest.requireActual('react');
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
    // Chạy callback một lần khi màn hình "được focus".
    useFocusEffect: (callback: () => void) => ReactActual.useEffect(callback, [callback]),
  };
});
jest.mock('@/features/Health/components/RoadmapWizardModal', () => () => null);
jest.mock('@/routes', () => ({ navigationService: { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() } }));
jest.mock('@/api/services/doctor-request.service', () => ({ doctorRequestService: { mine: jest.fn(), get: jest.fn(), reply: jest.fn() } }));
jest.mock('@/api/services/profile.service', () => ({ profileService: { getMine: jest.fn().mockResolvedValue({ heightCm: 170, weightKg: 65, consent: true, diseaseCodes: '' }) } }));
jest.mock('@/api/services/personal-assistant.service', () => ({ personalAssistantService: { getProfile: jest.fn().mockResolvedValue({ id: 1 }) } }));

const roadmap = (patch: Record<string, unknown>) => ({
  id: 10, title: 'Lộ trình 4 tuần', overview: 'Tập đều mỗi tuần', weeklyPlan: '[]', safetyNotes: '[]', fullText: null,
  source: 'gemini', status: 'PAUSED', startDate: '2026-11-01', durationWeeks: 4, versionNumber: 1,
  previousRoadmapId: null, changeReason: null, promptVersion: null, schemaVersion: null, createdAt: '2026-11-01T08:00:00Z', ...patch,
});

const mockHistory = jest.fn();
const mockActiveWithFallback = jest.fn();
const mockActivateExisting = jest.fn();
const mockActivateApproved = jest.fn();
jest.mock('@/api/services/coach.service', () => ({
  coachService: {
    history: (...args: unknown[]) => mockHistory(...args),
    activeWithFallback: (...args: unknown[]) => mockActiveWithFallback(...args),
    activateExisting: (...args: unknown[]) => mockActivateExisting(...args),
    activateApproved: (...args: unknown[]) => mockActivateApproved(...args),
  },
}));

const mocked = doctorRequestService as jest.Mocked<typeof doctorRequestService>;
const request = (patch: Partial<DoctorReviewRequest>): DoctorReviewRequest => ({
  id: 2, userId: 4, roadmapId: 10, assignedDoctorId: 7, decision: 'DOCTOR_REVIEW_REQUIRED', status: 'NEED_MORE_INFO', priority: 'NORMAL',
  reason: 'Chính sách bệnh lý yêu cầu bác sĩ kiểm tra', diseaseCodes: 'HYPERTENSION', riskSummary: '', fullText: null, policyVersion: 'v1',
  createdAt: '2026-11-18T15:30:00Z', assignedAt: null, completedAt: '2026-11-18T15:35:00Z', ...patch,
});

describe('Màn Lộ trình: danh sách + bộ lọc trạng thái', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mocked.mine.mockResolvedValue([]);
    mockActiveWithFallback.mockResolvedValue(null);
    mockHistory.mockResolvedValue([roadmap({ id: 10, title: 'Lộ trình A' }), roadmap({ id: 11, title: 'Lộ trình B', status: 'ACTIVE' })]);
  });

  it('hiện bộ lọc Tất cả / Đang chờ duyệt / Dùng được', async () => {
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    expect(screen.getByLabelText('Lọc Tất cả')).toBeTruthy();
    expect(screen.getByLabelText('Lọc Đang chờ duyệt')).toBeTruthy();
    expect(screen.getByLabelText('Lọc Dùng được')).toBeTruthy();
  });

  it('lộ trình có yêu cầu bác sĩ chưa xong nằm trong nhóm "Đang chờ duyệt"', async () => {
    mocked.mine.mockResolvedValue([request({ roadmapId: 10 })]);
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    expect(screen.getByText('Chờ bác sĩ duyệt')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Lọc Đang chờ duyệt'));
    expect(screen.queryByText('Lộ trình B')).toBeNull();
    expect(screen.getByText('Lộ trình A')).toBeTruthy();
  });

  it('yêu cầu bác sĩ đang chờ (chưa gắn lộ trình) vẫn được đếm và hiện trong "Đang chờ duyệt"', async () => {
    mocked.mine.mockResolvedValue([request({ id: 3, roadmapId: null, status: 'ASSIGNED' })]);
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    expect(screen.getByLabelText('Lọc Đang chờ duyệt')).toHaveTextContent('Đang chờ duyệt (1)');
    await fireEvent.press(screen.getByLabelText('Lọc Đang chờ duyệt'));
    expect(screen.getByText(/Yêu cầu #3/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Lọc Dùng được'));
    expect(screen.queryByText(/Yêu cầu #3/)).toBeNull();
  });

  it('không hiện thẻ theo dõi riêng: yêu cầu đang mở nằm ở khối "Đang chờ bác sĩ xác nhận"', async () => {
    mocked.mine.mockResolvedValue([request({})]);
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    expect(screen.queryByText('THEO DÕI YÊU CẦU BÁC SĨ')).toBeNull();
    expect(screen.queryByTestId('doctor-reply-input')).toBeNull();
    expect(screen.getByText('Đang chờ bác sĩ xác nhận (1)')).toBeTruthy();
  });
});

describe('Màn Lộ trình: bộ lọc "Kết quả trả về"', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockActiveWithFallback.mockResolvedValue(null);
    mockHistory.mockResolvedValue([roadmap({ id: 10, title: 'Lộ trình A' })]);
  });

  it('chỉ gồm yêu cầu sửa / cần bổ sung thông tin / từ chối, kèm nhận xét bác sĩ', async () => {
    mocked.mine.mockResolvedValue([
      request({ id: 20, status: 'REVISION_REQUESTED', doctorNote: 'Cần giảm bài gập gối', completedAt: '2026-11-18T15:35:00Z' }),
      request({ id: 21, status: 'NEED_MORE_INFO', doctorNote: 'Bổ sung huyết áp gần nhất', completedAt: '2026-11-18T16:35:00Z' }),
      request({ id: 22, status: 'REJECTED', doctorNote: 'Nên đi khám tim mạch', completedAt: '2026-11-18T17:35:00Z' }),
      request({ id: 23, status: 'COMPLETED', doctorNote: 'Đã duyệt', completedAt: '2026-11-18T18:35:00Z' }),
    ]);
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    expect(screen.getByLabelText('Lọc Kết quả trả về')).toHaveTextContent('Kết quả trả về (3)');
    await fireEvent.press(screen.getByLabelText('Lọc Kết quả trả về'));

    expect(screen.getByText('Yêu cầu sửa')).toBeTruthy();
    expect(screen.getByText('Cần bổ sung thông tin')).toBeTruthy();
    expect(screen.getByText('Từ chối')).toBeTruthy();
    expect(screen.getByText('Bác sĩ: Cần giảm bài gập gối')).toBeTruthy();
    expect(screen.getByText('Bác sĩ: Bổ sung huyết áp gần nhất')).toBeTruthy();
    expect(screen.getByText('Bác sĩ: Nên đi khám tim mạch')).toBeTruthy();
    // COMPLETED (đã duyệt) không thuộc nhóm kết quả trả về.
    expect(screen.queryByText('Bác sĩ: Đã duyệt')).toBeNull();
  });

  it('mở trang chi tiết khi chạm vào một kết quả', async () => {
    const { navigationService } = require('@/routes');
    mocked.mine.mockResolvedValue([request({ id: 30, status: 'REJECTED', doctorNote: 'Đi khám' })]);
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    await fireEvent.press(screen.getByLabelText('Lọc Kết quả trả về'));
    await fireEvent.press(screen.getByLabelText('Xem kết quả yêu cầu 30'));
    expect(navigationService.navigate).toHaveBeenCalledWith('RoadmapDetail', { requestId: 30 });
  });

  it('yêu cầu đã duyệt → ấn vào mở trang chi tiết để xem kết luận bác sĩ và chọn phương án', async () => {
    const { navigationService } = require('@/routes');
    mocked.mine.mockResolvedValue([request({ id: 41, status: 'COMPLETED', doctorNote: 'Đã duyệt', completedAt: '2026-11-18T18:35:00Z', appliedAt: null, selectedOptionIndex: 1 })]);
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    expect(await screen.findByText('Bác sĩ đã duyệt (1)')).toBeTruthy();
    expect(screen.getByText('Yêu cầu #41 · Bác sĩ đã duyệt')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Xem kết luận bác sĩ của yêu cầu 41'));
    expect(navigationService.navigate).toHaveBeenCalledWith('RoadmapDetail', { requestId: 41 });
    expect(mockActivateApproved).not.toHaveBeenCalled();
  });

  it('yêu cầu đã duyệt nhưng chưa có phương án AI trong dữ liệu → vẫn mở được trang chi tiết', async () => {
    const { navigationService } = require('@/routes');
    mocked.mine.mockResolvedValue([request({ id: 40, status: 'COMPLETED', completedAt: '2026-11-18T18:35:00Z', appliedAt: null })]);
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    expect(await screen.findByText('Bác sĩ đã duyệt (1)')).toBeTruthy();
    expect(screen.getByText('Yêu cầu #40 · Bác sĩ đã duyệt')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Xem kết luận bác sĩ của yêu cầu 40'));
    expect(navigationService.navigate).toHaveBeenCalledWith('RoadmapDetail', { requestId: 40 });
  });
});

describe('Màn Lộ trình: tạo mới và đổi lộ trình hoạt động', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mocked.mine.mockResolvedValue([]);
    mockActiveWithFallback.mockResolvedValue(roadmap({ id: 11, title: 'Lộ trình B', status: 'ACTIVE' }));
    mockHistory.mockResolvedValue([roadmap({ id: 10, title: 'Lộ trình A' }), roadmap({ id: 11, title: 'Lộ trình B', status: 'ACTIVE' })]);
  });

  it('có yêu cầu bác sĩ đang chờ → vẫn mở trình tạo ngay, không cảnh báo', async () => {
    mocked.mine.mockResolvedValue([request({})]);
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    await fireEvent.press(screen.getByLabelText('Tạo lộ trình mới'));
    expect(screen.queryByText('Đang có lộ trình chờ bác sĩ duyệt')).toBeNull();
  });

  it('không có yêu cầu đang chờ → mở trình tạo ngay, không cảnh báo', async () => {
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    await fireEvent.press(screen.getByLabelText('Tạo lộ trình mới'));
    expect(screen.queryByText('Đang có lộ trình chờ bác sĩ duyệt')).toBeNull();
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('bật lộ trình khác khi đang có lộ trình hoạt động → hỏi đổi, xác nhận thì gọi API', async () => {
    mockActivateExisting.mockResolvedValue(roadmap({ id: 10, title: 'Lộ trình A', status: 'ACTIVE' }));
    await renderScreen(<RoadmapPage />);
    await screen.findAllByText('Lộ trình A');
    await fireEvent.press(screen.getByLabelText('Bật lộ trình Lộ trình A'));
    expect(await screen.findByText('Đổi lộ trình hoạt động')).toBeTruthy();
    expect(screen.getByText(/Lộ trình "Lộ trình B" đang hoạt động/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Đổi lộ trình'));
    await waitFor(() => expect(mockActivateExisting).toHaveBeenCalledWith(10));
  });
});

describe('Màn Lộ trình: bắt buộc thiết lập hồ sơ trước', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mocked.mine.mockResolvedValue([]);
    mockActiveWithFallback.mockResolvedValue(null);
    mockHistory.mockResolvedValue([]);
  });

  it('chưa có Cài đặt cá nhân → bấm tạo thì cảnh báo, không mở trình tạo', async () => {
    (personalAssistantService.getProfile as jest.Mock).mockResolvedValueOnce({ id: null });
    await renderScreen(<RoadmapPage />);
    await waitFor(() => expect(screen.getByLabelText('Tạo lộ trình mới')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Tạo lộ trình mới'));
    expect(toast.warning).toHaveBeenCalledWith('Hoàn thành hồ sơ trước', expect.objectContaining({ description: expect.stringContaining('Cài đặt cá nhân') }));
  });

  it('đã thiết lập đủ → bấm tạo không cảnh báo', async () => {
    (personalAssistantService.getProfile as jest.Mock).mockResolvedValue({ id: 5 });
    await renderScreen(<RoadmapPage />);
    await fireEvent.press(await screen.findByLabelText('Tạo lộ trình mới'));
    expect(toast.warning).not.toHaveBeenCalled();
  });
});

describe('profileDiseaseCodes', () => {
  it('giữ tên bệnh tự khai, bỏ trạng thái', () => {
    expect(profileDiseaseCodes('HTN:MONITORING, CUSTOM:Gout:SUSPECTED, CUSTOM')).toEqual(['HTN', 'CUSTOM:Gout']);
    expect(profileDiseaseCodes(null)).toEqual([]);
  });
  it('tách cả dấu chấm phẩy và xuống dòng như backend', () => {
    expect(profileDiseaseCodes('HTN; DBT\nCUSTOM:Viêm khớp')).toEqual(['HTN', 'DBT', 'CUSTOM:Viêm khớp']);
  });
});
