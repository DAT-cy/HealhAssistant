package health_assistant.module.nutrition.roadmap.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * Lưu ảnh baseline/endline trong vùng lưu trữ riêng của backend (giống tài liệu Knowledge Base),
 * không public URL. DB chỉ lưu storage key; quyền đọc được kiểm tra ở tầng service/controller.
 */
@Service
@RequiredArgsConstructor
public class NutritionRoadmapPhotoStorage {
    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final long MAX_PIXELS = 20_000_000L;
    private static final Set<String> ACCEPTED_TYPES = Set.of("image/jpeg", "image/png");

    @Value("${spring.nutrition-roadmap.storage-dir:./data/nutrition-roadmap}")
    private String storageDirectory;

    public StoredPhoto save(Long userId, Long roadmapId, String kind, MultipartFile file) {
        validateImage(file);
        String extension = "image/png".equalsIgnoreCase(file.getContentType()) ? "png" : "jpg";
        String key = "user-" + userId + "/roadmap-" + roadmapId + "/" + kind + "-" + UUID.randomUUID() + "." + extension;
        Path root = storageRoot();
        Path destination = root.resolve(key).normalize();
        if (!destination.startsWith(root)) throw new IllegalArgumentException("Đường dẫn ảnh không hợp lệ.");
        try {
            Files.createDirectories(destination.getParent());
            Files.write(destination, file.getBytes());
        } catch (IOException exception) {
            throw new IllegalStateException("Không thể lưu ảnh vào vùng lưu trữ của backend.");
        }
        return new StoredPhoto(key, file.getOriginalFilename(), file.getContentType());
    }

    /** Đọc ảnh theo storage key; chỉ dùng sau khi caller đã kiểm tra quyền sở hữu roadmap. */
    public StoredFile read(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) throw new IllegalArgumentException("Chưa có ảnh.");
        Path root = storageRoot();
        Path file = root.resolve(storageKey).normalize();
        if (!file.startsWith(root) || !Files.isRegularFile(file)) {
            throw new jakarta.persistence.EntityNotFoundException("Không tìm thấy ảnh trong vùng lưu trữ.");
        }
        try {
            return new StoredFile(Files.readAllBytes(file), contentTypeFor(storageKey));
        } catch (IOException exception) {
            throw new IllegalStateException("Không đọc được ảnh.");
        }
    }

    public void deleteQuietly(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) return;
        try {
            Path root = storageRoot();
            Path file = root.resolve(storageKey).normalize();
            if (file.startsWith(root)) Files.deleteIfExists(file);
        } catch (IOException ignored) {
            // Ảnh mồ côi không làm hỏng nghiệp vụ.
        }
    }

    private String contentTypeFor(String key) {
        return key.toLowerCase(Locale.ROOT).endsWith(".png") ? "image/png" : "image/jpeg";
    }

    private void validateImage(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("Hãy chọn ảnh đối chiếu.");
        if (file.getSize() > MAX_BYTES) throw new IllegalArgumentException("Ảnh vượt quá giới hạn 5 MB.");
        String contentType = file.getContentType();
        if (contentType == null || !ACCEPTED_TYPES.contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Chỉ chấp nhận ảnh JPEG hoặc PNG.");
        }
        try (InputStream stream = file.getInputStream(); ImageInputStream input = ImageIO.createImageInputStream(stream)) {
            if (input == null) throw new IllegalArgumentException("Tệp tải lên không phải ảnh hợp lệ.");
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IllegalArgumentException("Tệp tải lên không phải ảnh JPEG/PNG hợp lệ.");
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                long pixels = (long) reader.getWidth(0) * reader.getHeight(0);
                if (pixels < 1 || pixels > MAX_PIXELS) throw new IllegalArgumentException("Kích thước ảnh không hợp lệ.");
            } finally {
                reader.dispose();
            }
        } catch (IOException exception) {
            throw new IllegalArgumentException("Không đọc được ảnh đã chọn.", exception);
        }
    }

    private Path storageRoot() { return Paths.get(storageDirectory).toAbsolutePath().normalize(); }

    public record StoredPhoto(String storageKey, String filename, String contentType) {}
    public record StoredFile(byte[] bytes, String contentType) {}
}
