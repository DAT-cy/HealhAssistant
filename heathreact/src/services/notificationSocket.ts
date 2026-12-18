import { baseURL } from '@/config/api.config';
import { apiClient } from '@/api/client';
import type { NotificationSocketEvent } from '@/api/types';

/**
 * WebSocket nhận thông báo realtime (`/ws/notifications?token=<JWT>`).
 * Tự nối lại khi mất kết nối; sau khi nối lại phát `reconnected` để app tải lại danh sách (không bỏ lỡ mục nào).
 */
type Listener = {
  onEvent?: (event: NotificationSocketEvent) => void;
  onReconnected?: () => void;
};

const RECONNECT_MS = 4000;

let socket: WebSocket | null = null;
let listeners = new Set<Listener>();
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let hadConnection = false;
/** Chủ động ngắt (đăng xuất) thì không tự nối lại. */
let stopped = true;

function socketUrl() {
  const token = apiClient.getToken();
  if (!token) return null;
  return `${baseURL.replace(/^http/, 'ws')}/ws/notifications?token=${encodeURIComponent(token)}`;
}

function connect() {
  if (!listeners.size || stopped) return;
  const url = socketUrl();
  if (!url) return;
  try {
    socket = new WebSocket(url);
  } catch {
    scheduleReconnect();
    return;
  }
  socket.onopen = () => {
    if (hadConnection) listeners.forEach((listener) => listener.onReconnected?.());
    hadConnection = true;
  };
  socket.onmessage = (message) => {
    try {
      const payload = JSON.parse(String(message.data)) as NotificationSocketEvent;
      if (payload?.event !== 'notification') return;
      listeners.forEach((listener) => listener.onEvent?.(payload));
    } catch {
      // Gói tin lạ: bỏ qua.
    }
  };
  socket.onclose = () => {
    socket = null;
    scheduleReconnect();
  };
  socket.onerror = () => {
    // onclose theo sau sẽ lo phần nối lại.
  };
}

function scheduleReconnect() {
  if (stopped || !listeners.size || reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, RECONNECT_MS);
}

/** Ngắt kết nối và xoá mọi listener. */
function disconnect() {
  stopped = true;
  hadConnection = false;
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  if (socket) { socket.onclose = null; socket.close(); socket = null; }
  listeners = new Set();
}

/**
 * Đăng ký nhận thông báo realtime. Trả về hàm huỷ: khi listener cuối cùng huỷ thì đóng kết nối.
 * `restart` dùng khi đổi tài khoản (token mới).
 */
export function subscribeNotifications(listener: Listener, restart = false) {
  if (restart) disconnect();
  listeners.add(listener);
  stopped = false;
  if (!socket) connect();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) disconnect();
  };
}

/** Cho test: trạng thái hiện tại. */
export const notificationSocketTestState = () => ({ hasSocket: socket != null, listeners: listeners.size, stopped });
