import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PlannedActivityType } from '@/api/services/coach.service';
import { activityTypes } from '@/features/Health/components/roadmapWizard.utils';

/**
 * Bộ môn yêu thích của người dùng: tự nhập ở bước 5 (lịch tập) hoặc ở Cài đặt cá nhân,
 * lưu trên thiết bị để lần sau chọn nhanh và để AI nhận đúng tên bộ môn khi lập lịch chi tiết.
 */
export interface FavoriteActivity {
  id: string;
  label: string;
  activityType: PlannedActivityType;
}

export const FAVORITE_ACTIVITIES_KEY = 'health.favoriteActivities.v1';
/** Backend giới hạn tên hoạt động 100 ký tự (`RoadmapSlotRequest.activity`). */
export const FAVORITE_LABEL_MAX = 100;

/** Chuẩn hoá tên bộ môn: bỏ khoảng trắng thừa và cắt đúng giới hạn backend nhận. */
export function normalizeLabel(label: string) {
  return label.trim().replace(/\s+/g, ' ').slice(0, FAVORITE_LABEL_MAX);
}

/** Bỏ dấu tiếng Việt để nhận diện bộ môn ổn định giữa "bơi lội", "Boi loi"... */
function plainText(label: string) {
  return normalizeLabel(label).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

const hasWord = (text: string, words: string[]) => words.some((word) => new RegExp(`(^|[^a-z0-9])${word}([^a-z0-9]|$)`).test(text));

/**
 * Loại hoạt động gợi ý từ tên bộ môn; null khi tên không nói rõ môn (giữ loại đang chọn).
 * Môn ngoài danh sách loại hoạt động (bơi lội, cầu lông...) trả OTHER thay vì gán nhầm sang Gym.
 */
export function activityTypeHint(label: string): PlannedActivityType | null {
  const text = normalizeLabel(label).toLowerCase();
  if (!text) return null;
  const exact = activityTypes.find((item) => item.label.toLowerCase() === text);
  if (exact) return exact.key;
  const plain = plainText(text);
  if (hasWord(plain, ['yoga', 'pilates', 'gian', 'mobility', 'stretch', 'flexibility'])) return 'MOBILITY';
  if (hasWord(plain, ['boi', 'swim', 'swimming', 'cau long', 'badminton', 'tennis', 'bong', 'dance', 'nhay'])) return 'OTHER';
  if (hasWord(plain, ['chay', 'run', 'running', 'jog'])) return 'RUNNING';
  if (hasWord(plain, ['di', 'walk', 'walking'])) return 'WALKING';
  if (hasWord(plain, ['gym', 'ta', 'strength', 'resistance', 'weight'])) return 'GYM';
  if (hasWord(plain, ['suc', 'manh'])) return 'STRENGTH';
  return null;
}

/** Loại hoạt động đúng với tên bộ môn người dùng nhập/chọn (mặc định OTHER). */
export function activityTypeForLabel(label: string): PlannedActivityType {
  return activityTypeHint(label) ?? 'OTHER';
}

/** Tên đã có trong danh sách (không phân biệt hoa thường) hoặc rỗng → không thêm được. */
export function favoriteError(items: FavoriteActivity[], label: string, ignoreId?: string) {
  const normalized = normalizeLabel(label);
  if (!normalized) return 'Nhập tên bộ môn.';
  if (items.some((item) => item.id !== ignoreId && item.label.toLowerCase() === normalized.toLowerCase())) return 'Bộ môn này đã có trong danh sách.';
  return '';
}

/**
 * Bộ môn tự nhập là hoạt động "khác": dữ liệu cũ lỡ lưu loại đang chọn lúc đó (vd. GYM cho "bơi lội")
 * → chuẩn hoá về OTHER để AI không hiểu nhầm là gym. Chỉ giữ loại khi nó khớp đúng tên bộ môn.
 */
function migrateLegacyType(label: string, activityType?: PlannedActivityType): PlannedActivityType {
  if (!activityType || activityType === 'OTHER') return 'OTHER';
  const matching = activityTypes.find((item) => item.label.toLowerCase() === label.toLowerCase());
  return matching && matching.key === activityType ? activityType : 'OTHER';
}

function newId() {  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function read(): Promise<FavoriteActivity[]> {
  try {
    const raw = await AsyncStorage.getItem(FAVORITE_ACTIVITIES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is FavoriteActivity => Boolean(item) && typeof item === 'object'
      && typeof (item as FavoriteActivity).id === 'string'
      && typeof (item as FavoriteActivity).label === 'string'
      && (item as FavoriteActivity).label.trim().length > 0)
      .map((item) => ({ id: item.id, label: normalizeLabel(item.label), activityType: migrateLegacyType(normalizeLabel(item.label), item.activityType) }));
  } catch {
    // Dữ liệu hỏng/không đọc được → coi như chưa có bộ môn nào, không làm hỏng màn hình.
    return [];
  }
}

async function write(items: FavoriteActivity[]) {
  await AsyncStorage.setItem(FAVORITE_ACTIVITIES_KEY, JSON.stringify(items));
  return items;
}

export const favoriteActivitiesStore = {
  list: read,
  /** Thêm bộ môn mới; trùng tên (không phân biệt hoa thường) thì trả lỗi thay vì nhân đôi. */
  async add(label: string, activityType: PlannedActivityType = 'OTHER'): Promise<FavoriteActivity> {
    const items = await read();
    const error = favoriteError(items, label);
    if (error) throw new Error(error);
    const created: FavoriteActivity = { id: newId(), label: normalizeLabel(label), activityType };
    await write([...items, created]);
    return created;
  },
  async rename(id: string, label: string): Promise<FavoriteActivity[]> {
    const items = await read();
    const error = favoriteError(items, label, id);
    if (error) throw new Error(error);
    return write(items.map((item) => item.id === id ? { ...item, label: normalizeLabel(label) } : item));
  },
  async remove(id: string): Promise<FavoriteActivity[]> {
    return write((await read()).filter((item) => item.id !== id));
  },
};
