import { apiClient } from '../client';
import { apiVersion } from '@/config/api.config';
import type { SportActivityType, SportItem } from './sport.service';

export interface SportInput {
  code: string;
  name: string;
  activityType: SportActivityType;
  keywords: string;
  icon?: string | null;
  sortOrder?: number | null;
  active?: boolean;
}

const path = `${apiVersion}/admin/sports`;

export const sportAdminService = {
  /** Tất cả bộ môn, kể cả đã ngừng dùng. */
  listAll: () => apiClient.request<SportItem[]>(path),
  create: (input: SportInput) => apiClient.request<SportItem>(path, { method: 'POST', body: JSON.stringify(input) }),
  update: (id: number, input: SportInput) => apiClient.request<SportItem>(`${path}/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  /** Ngừng dùng (active=false) hoặc dùng lại (active=true). */
  setActive: (id: number, active: boolean) => apiClient.request<SportItem>(`${path}/${id}/active?active=${active}`, { method: 'POST' }),
};
