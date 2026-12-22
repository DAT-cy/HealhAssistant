import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Ảnh JPEG đã chuẩn hoá để gửi lên backend (backend chỉ nhận JPEG/PNG, tối đa 5 MB). */
export interface NormalizedImage { uri: string; name: string; type: string }

/**
 * Chuẩn hoá ảnh về JPEG cỡ vừa trước khi tải lên.
 * Ảnh chọn từ album trên iOS có thể là HEIC/TIFF/AVIF hoặc PNG rất nặng – backend từ chối
 * ("Chỉ chấp nhận ảnh JPEG hoặc PNG" / "Ảnh vượt quá giới hạn 5 MB"). Giải mã rồi xuất lại
 * JPEG vừa sửa được định dạng vừa giảm dung lượng. Lỗi thì trả ảnh gốc để người dùng vẫn thấy phản hồi từ backend.
 */
export async function normalizeImage(uri: string, fallbackName = 'image.jpg'): Promise<NormalizedImage> {
  try {
    // maxWidth khi giải mã: ảnh gốc lớn được thu nhỏ ngay lúc đọc, tránh tốn RAM; ảnh nhỏ giữ nguyên.
    const context = ImageManipulator.manipulate(uri, { maxWidth: 1024 });
    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
    return { uri: saved.uri, name: fallbackName.replace(/\.\w+$/, '.jpg'), type: 'image/jpeg' };
  } catch {
    return { uri, name: fallbackName, type: 'image/jpeg' };
  }
}
