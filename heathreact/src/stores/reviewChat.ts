import { useEffect } from 'react';
import { create } from 'zustand';
import type { ReviewMessage } from '@/api/types';
import { appStorage } from '@/utils/storage';

const STORAGE_KEY = 'review_chat_state';

interface Persisted {
  /** Id các tin nhắn chưa đọc theo từng yêu cầu. */
  unread: Record<string, number[]>;
  /** Id tin nhắn lớn nhất đã xem của từng yêu cầu. */
  seen: Record<string, number>;
}

interface ReviewChatState {
  unread: Record<number, number[]>;
  seen: Record<number, number>;
  /** Đã đọc trạng thái đã lưu chưa (tránh badge nhấp nháy khi mở app). */
  hydrated: boolean;
  /** Yêu cầu đang mở hội thoại – tin đến lúc này coi như đã đọc. */
  open: Record<number, boolean>;
  hydrate: () => Promise<void>;
  receive: (requestId: number, message: ReviewMessage, viewer: 'DOCTOR' | 'USER') => void;
  /** Dựng lại tin chưa đọc từ danh sách tin nhắn đã lưu (mở app sau vẫn thấy đúng yêu cầu có tin mới). */
  syncMessages: (requestId: number, messages: ReviewMessage[] | null | undefined, viewer: 'DOCTOR' | 'USER') => void;
  markSeen: (requestId: number, messages: ReviewMessage[] | null | undefined) => void;
  setOpen: (requestId: number, value: boolean) => void;
  reset: () => void;
}

const maxId = (messages: ReviewMessage[] | null | undefined) => (messages ?? []).reduce((value, item) => Math.max(value, item.id), 0);

function save(unread: Record<number, number[]>, seen: Record<number, number>) {
  const data: Persisted = { unread: Object.fromEntries(Object.entries(unread)), seen: Object.fromEntries(Object.entries(seen)) };
  void appStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

let hydratePromise: Promise<void> | null = null;

/**
 * Tin nhắn hội thoại bổ sung thông tin chưa đọc, để chuông thông báo hiện dấu đỏ ngay cả khi
 * người dùng không mở trang Lộ trình. Lưu xuống bộ nhớ máy nên tải lại trang vẫn còn.
 */
export const useReviewChatStore = create<ReviewChatState>((set, get) => ({
  unread: {},
  seen: {},
  hydrated: false,
  open: {},

  hydrate: async () => {
    if (get().hydrated) return;
    if (hydratePromise) return hydratePromise;
    hydratePromise = (async () => {
      try {
        const raw = await appStorage.getItem(STORAGE_KEY);
        if (raw) {
          const data = JSON.parse(raw) as Persisted;
          set({
            unread: Object.fromEntries(Object.entries(data.unread ?? {}).map(([key, value]) => [Number(key), value])),
            seen: Object.fromEntries(Object.entries(data.seen ?? {}).map(([key, value]) => [Number(key), value])),
          });
        }
      } catch {
        // Dữ liệu hỏng: bắt đầu lại từ đầu.
      }
      set({ hydrated: true });
    })();
    return hydratePromise;
  },

  receive: (requestId, message, viewer) => {
    // Tin của chính mình không tính là chưa đọc.
    if (message.senderRole === viewer) return;
    const state = get();
    const seen = state.seen[requestId] ?? 0;
    const current = state.unread[requestId] ?? [];
    // Nhiều nơi cùng lắng nghe WebSocket → chỉ đếm mỗi tin một lần.
    if (message.id <= seen || current.includes(message.id)) return;
    if (state.open[requestId]) {
      const seenNext = { ...state.seen, [requestId]: message.id };
      set({ seen: seenNext });
      save(state.unread, seenNext);
      return;
    }
    const unread = { ...state.unread, [requestId]: [...current, message.id] };
    set({ unread });
    save(unread, state.seen);
  },

  /** Tin nhắn đã lưu mà mình chưa xem (id lớn hơn mốc đã xem, không phải tin của mình) → đánh dấu chưa đọc. */
  syncMessages: (requestId, messages, viewer) => {
    const state = get();
    // Lần đầu thấy yêu cầu này: lấy mốc hiện tại làm chuẩn để không đánh dấu cả lịch sử cũ là "tin mới".
    if (state.seen[requestId] == null) {
      const baseline = { ...state.seen, [requestId]: maxId(messages) };
      set({ seen: baseline });
      save(state.unread, baseline);
      return;
    }
    const seen = state.seen[requestId] ?? 0;
    const current = state.unread[requestId] ?? [];
    const missed = (messages ?? [])
      .filter((item) => item.senderRole !== viewer && item.id > seen && !current.includes(item.id))
      .map((item) => item.id);
    if (!missed.length) return;
    const unread = { ...state.unread, [requestId]: [...current, ...missed] };
    set({ unread });
    save(unread, state.seen);
  },

  markSeen: (requestId, messages) => {
    const state = get();
    const latest = Math.max(maxId(messages), ...(state.unread[requestId] ?? []), state.seen[requestId] ?? 0);
    if (!state.unread[requestId] && latest <= (state.seen[requestId] ?? 0)) return;
    const seen = { ...state.seen, [requestId]: latest };
    const unread = { ...state.unread };
    delete unread[requestId];
    set({ seen, unread });
    save(unread, seen);
  },

  setOpen: (requestId, value) => set((state) => ({ open: { ...state.open, [requestId]: value } })),

  reset: () => {
    set({ unread: {}, seen: {}, open: {} });
    void appStorage.removeItem(STORAGE_KEY);
  },
}));

/** Tổng số tin nhắn hội thoại chưa đọc (badge chuông thông báo). */
export function useReviewChatUnread(): number {
  return useReviewChatStore((state) => Object.values(state.unread).reduce((sum, ids) => sum + ids.length, 0));
}

/** Số tin chưa đọc của một yêu cầu (badge đầu khung chat). */
export function useRequestChatUnread(requestId: number): number {
  return useReviewChatStore((state) => state.unread[requestId]?.length ?? 0);
}

/**
 * Đồng bộ tin chưa đọc cho cả danh sách yêu cầu từ dữ liệu đã tải (mở app sau vẫn thấy đúng yêu cầu có tin mới).
 * Chờ đọc xong trạng thái đã lưu rồi mới đồng bộ để không ghi đè dữ liệu vừa khôi phục.
 */
export function useSyncRequestChats(requests: { id: number; messages?: ReviewMessage[] | null }[] | undefined, viewer: 'DOCTOR' | 'USER') {
  const hydrated = useReviewChatStore((state) => state.hydrated);
  const sync = useReviewChatStore((state) => state.syncMessages);
  useEffect(() => {
    if (!hydrated || !requests?.length) return;
    for (const request of requests) sync(request.id, request.messages, viewer);
  }, [hydrated, requests, sync, viewer]);
}
