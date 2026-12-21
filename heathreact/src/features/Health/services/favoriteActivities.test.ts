import AsyncStorage from '@react-native-async-storage/async-storage';
import { activityTypeForLabel, activityTypeHint, favoriteActivitiesStore, favoriteError, normalizeLabel, FAVORITE_LABEL_MAX, FAVORITE_ACTIVITIES_KEY } from './favoriteActivities';

// AsyncStorage là native module: thay bằng bộ nhớ trong test.
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    getItem: jest.fn(async (key: string) => (store.has(key) ? store.get(key)! : null)),
    setItem: jest.fn(async (key: string, value: string) => { store.set(key, value); }),
    removeItem: jest.fn(async (key: string) => { store.delete(key); }),
    clear: jest.fn(async () => { store.clear(); }),
  };
});

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('bộ môn yêu thích', () => {
  it('ban đầu rỗng, thêm rồi đọc lại được', async () => {
    expect(await favoriteActivitiesStore.list()).toEqual([]);
    const created = await favoriteActivitiesStore.add('  Bơi   lội ', 'OTHER');
    expect(created.label).toBe('Bơi lội');
    expect(await favoriteActivitiesStore.list()).toEqual([created]);
  });

  it('chặn trùng tên không phân biệt hoa thường và tên rỗng', async () => {
    await favoriteActivitiesStore.add('Yoga', 'MOBILITY');
    await expect(favoriteActivitiesStore.add('YOGA')).rejects.toThrow('đã có');
    await expect(favoriteActivitiesStore.add('   ')).rejects.toThrow('Nhập tên');
    expect(await favoriteActivitiesStore.list()).toHaveLength(1);
  });

  it('đổi tên và xoá', async () => {
    const yoga = await favoriteActivitiesStore.add('Yoga', 'MOBILITY');
    const gym = await favoriteActivitiesStore.add('Gym', 'GYM');
    await favoriteActivitiesStore.rename(yoga.id, 'Yoga phục hồi');
    await favoriteActivitiesStore.remove(gym.id);
    expect((await favoriteActivitiesStore.list()).map((item) => item.label)).toEqual(['Yoga phục hồi']);
  });

  it('không giữ bộ môn đã xoá và giới hạn tên đúng backend', async () => {
    const longName = 'a'.repeat(FAVORITE_LABEL_MAX + 30);
    expect(normalizeLabel(longName)).toHaveLength(FAVORITE_LABEL_MAX);
    const created = await favoriteActivitiesStore.add('Cầu lông');
    await favoriteActivitiesStore.remove(created.id);
    expect(await favoriteActivitiesStore.list()).toEqual([]);
  });

  it('dữ liệu hỏng không làm hỏng màn hình', async () => {
    await AsyncStorage.setItem(FAVORITE_ACTIVITIES_KEY, '{not json');
    expect(await favoriteActivitiesStore.list()).toEqual([]);
  });

  it('favoriteError bỏ qua chính mục đang sửa', () => {
    const items = [{ id: '1', label: 'Yoga', activityType: 'MOBILITY' as const }];
    expect(favoriteError(items, 'yoga')).toContain('đã có');
    expect(favoriteError(items, 'yoga', '1')).toBe('');
  });

  it('suy loại hoạt động đúng theo tên bộ môn', () => {
    expect(activityTypeForLabel('bơi lội')).toBe('OTHER');
    expect(activityTypeForLabel('Yoga')).toBe('MOBILITY');
    expect(activityTypeForLabel('Chạy bộ')).toBe('RUNNING');
    expect(activityTypeForLabel('Gym')).toBe('GYM');
    expect(activityTypeForLabel('Cầu lông')).toBe('OTHER');
  });

  it('tên không nói rõ môn thì không gợi loại nào', () => {
    expect(activityTypeHint('Squat')).toBeNull();
    expect(activityTypeHint('')).toBeNull();
  });
});
