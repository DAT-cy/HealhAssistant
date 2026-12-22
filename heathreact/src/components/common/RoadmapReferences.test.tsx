import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Linking } from 'react-native';
import { knowledgeService } from '@/api/services/knowledge.service';
import type { RoadmapReference } from '@/api/types';
import RoadmapReferences from './RoadmapReferences';

jest.mock('@/api/services/knowledge.service', () => ({ knowledgeService: { reference: jest.fn() } }));

const renderRefs = (references: RoadmapReference[], compact?: boolean) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <RoadmapReferences references={references} compact={compact} />
  </QueryClientProvider>,
);

describe('RoadmapReferences', () => {
  beforeEach(() => jest.clearAllMocks());

  it('hiển thị nhãn từng loại nguồn', async () => {
    await renderRefs([
      { kind: 'INTERNAL_DOCUMENT', title: 'Hướng dẫn tăng huyết áp', organization: 'Bộ Y tế', documentId: 3 },
      { kind: 'DISEASE_CATALOG', title: 'Hướng dẫn bệnh lý: Tăng huyết áp', diseaseCode: 'HTN' },
      { kind: 'EXTERNAL', title: 'WHO physical activity', organization: 'WHO', url: 'https://www.who.int/x' },
    ]);
    expect(screen.getByText('Nguồn tham khảo')).toBeTruthy();
    expect(screen.getByText('Tài liệu nội bộ')).toBeTruthy();
    expect(screen.getByText('Danh mục bệnh')).toBeTruthy();
    expect(screen.getByText('Nguồn ngoài')).toBeTruthy();
  });

  it('bấm tài liệu nội bộ thì tải và hiện nội dung xem trước', async () => {
    jest.mocked(knowledgeService.reference).mockResolvedValue({
      kind: 'INTERNAL_DOCUMENT', title: 'Hướng dẫn tăng huyết áp', organization: 'Bộ Y tế', url: 'https://moh.gov.vn/a',
      description: 'Tóm tắt', content: 'Đi bộ nhanh 30 phút mỗi ngày.', truncated: false,
    });
    await renderRefs([{ kind: 'INTERNAL_DOCUMENT', title: 'Hướng dẫn tăng huyết áp', documentId: 3 }]);
    fireEvent.press(screen.getByText('Hướng dẫn tăng huyết áp'));
    expect(await screen.findByText('Đi bộ nhanh 30 phút mỗi ngày.')).toBeTruthy();
    expect(knowledgeService.reference).toHaveBeenCalledWith(expect.objectContaining({ documentId: 3 }));
    expect(await screen.findByText('Mở trang nguồn')).toBeTruthy();
  });

  it('nguồn ngoài: không gọi API, có nút mở trang', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderRefs([{ kind: 'EXTERNAL', title: 'CDC', url: 'https://www.cdc.gov/a' }]);
    fireEvent.press(screen.getByText('CDC'));
    expect(await screen.findByTestId('reference-preview')).toBeTruthy();
    fireEvent.press(screen.getByText('Mở trang nguồn'));
    expect(open).toHaveBeenCalledWith('https://www.cdc.gov/a');
    expect(knowledgeService.reference).not.toHaveBeenCalled();
    expect(screen.getAllByText(/chưa được bác sĩ xác nhận/).length).toBeGreaterThan(0);
  });

  it('bấm Đóng thì tắt modal xem trước', async () => {
    await renderRefs([{ kind: 'EXTERNAL', title: 'NHS', url: 'https://www.nhs.uk/a' }]);
    fireEvent.press(screen.getByText('NHS'));
    expect(await screen.findByTestId('reference-preview')).toBeTruthy();
    fireEvent.press(screen.getByText('Đóng'));
    await waitFor(() => expect(screen.queryByTestId('reference-preview')).toBeNull());
  });

  it('báo rõ khi chưa có tài liệu nội bộ', async () => {
    await renderRefs([]);
    expect(screen.getByText(/chưa có tài liệu nội bộ/)).toBeTruthy();
  });

  it('có nguồn Internet thì hiện link bộ môn và ghi chú kiểm chứng', async () => {
    await renderRefs([{ kind: 'EXTERNAL', title: 'Bơi lội: WHO swimming', organization: 'who.int', url: 'https://www.who.int/swimming' }]);
    expect(screen.getByText('Bơi lội: WHO swimming')).toBeTruthy();
    expect(screen.getByText('Nguồn ngoài')).toBeTruthy();
    expect(screen.getByText(/Nguồn Internet do AI tìm kiếm/)).toBeTruthy();
  });

  it('nguồn Internet có sẵn nội dung thì mở ra thấy nội dung, không gọi API', async () => {
    await renderRefs([{ kind: 'EXTERNAL', title: 'Nhảy dây: Hướng dẫn an toàn', url: 'https://www.cdc.gov/jump-rope', snippet: 'Khởi động cổ chân, gối; nhảy trên nền mềm, mỗi hiệp 60 giây.' }]);
    fireEvent.press(screen.getByText('Nhảy dây: Hướng dẫn an toàn'));
    expect(await screen.findByText('Khởi động cổ chân, gối; nhảy trên nền mềm, mỗi hiệp 60 giây.')).toBeTruthy();
    expect(knowledgeService.reference).not.toHaveBeenCalled();
  });

  it('hiện badge danh mục Dinh dưỡng/Tập luyện của tài liệu bệnh', async () => {
    await renderRefs([
      { kind: 'INTERNAL_DOCUMENT', title: 'Dinh dưỡng cho người tăng huyết áp', diseaseCode: 'HYPERTENSION', categoryCode: 'NUTRITION', documentId: 70 },
      { kind: 'INTERNAL_DOCUMENT', title: 'Tập luyện cho người tăng huyết áp', diseaseCode: 'HYPERTENSION', categoryCode: 'EXERCISE', documentId: 71 },
    ]);
    expect(screen.getByText('Dinh dưỡng')).toBeTruthy();
    expect(screen.getByText('Tập luyện')).toBeTruthy();
  });

  it('chế độ gọn chỉ hiện 3 nguồn đầu (tài liệu bệnh trước) và báo số nguồn còn lại', async () => {
    await renderRefs([
      { kind: 'EXTERNAL', title: 'NHS', url: 'https://www.nhs.uk/a' },
      { kind: 'INTERNAL_DOCUMENT', title: 'Dinh dưỡng COPD', diseaseCode: 'COPD', categoryCode: 'NUTRITION', documentId: 66 },
      { kind: 'INTERNAL_DOCUMENT', title: 'Tập luyện COPD', diseaseCode: 'COPD', categoryCode: 'EXERCISE', documentId: 67 },
      { kind: 'EXTERNAL', title: 'WHO', url: 'https://www.who.int/a' },
    ], true);
    expect(screen.getByText('Dinh dưỡng COPD')).toBeTruthy();
    expect(screen.getByText('Tập luyện COPD')).toBeTruthy();
    expect(screen.queryByText('WHO')).toBeNull();
    expect(screen.getByText(/\+1 nguồn khác/)).toBeTruthy();
  });
});
