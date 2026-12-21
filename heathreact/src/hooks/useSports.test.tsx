import { waitFor } from '@testing-library/react-native';
import { renderHook } from '@testing-library/react-native';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { sportService } from '@/api/services/sport.service';
import { DEFAULT_SPORTS, useSports } from './useSports';

jest.mock('@/api/services/sport.service', () => ({ sportService: { list: jest.fn() } }));

const mocked = jest.mocked(sportService);

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => jest.clearAllMocks());

describe('useSports', () => {
  it('trả danh sách bộ môn đang dùng từ API', async () => {
    mocked.list.mockResolvedValue([
      { id: 1, code: 'CLIMBING', name: 'Leo núi', activityType: 'OTHER', keywords: [], icon: null, sortOrder: 1, active: true },
      { id: 2, code: 'OLD', name: 'Cũ', activityType: 'GYM', keywords: [], icon: null, sortOrder: 2, active: false },
    ]);
    const { result } = await renderHook(() => useSports(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.sports.map((sport: { code: string }) => sport.code)).toEqual(['CLIMBING']);
    expect(result.current.usingFallback).toBe(false);
  });

  it('lỗi mạng thì dùng danh sách mặc định', async () => {
    mocked.list.mockRejectedValue(new Error('offline'));
    const { result } = await renderHook(() => useSports(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 5000 });
    expect(result.current.sports).toBe(DEFAULT_SPORTS);
    expect(result.current.usingFallback).toBe(true);
  });
});
