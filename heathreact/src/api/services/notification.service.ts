import { apiClient } from '../client';
import { apiVersion } from '@/config/api.config';
import type { Notification } from '../types';

/** Chuông thông báo của tài khoản đang đăng nhập (người dùng hoặc bác sĩ). */
export const notificationService = {
  list: () => apiClient.request<Notification[]>(`${apiVersion}/notifications`),
  unreadCount: () => apiClient.request<number>(`${apiVersion}/notifications/unread-count`),
  markRead: (id: number) => apiClient.request<number>(`${apiVersion}/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiClient.request<number>(`${apiVersion}/notifications/read-all`, { method: 'POST' }),
};
