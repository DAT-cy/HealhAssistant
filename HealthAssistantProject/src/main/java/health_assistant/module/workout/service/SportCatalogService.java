package health_assistant.module.workout.service;

import health_assistant.module.workout.dto.SportCatalogRequest;
import health_assistant.module.workout.dto.SportCatalogResponse;
import health_assistant.module.workout.entity.SportCatalog;
import health_assistant.module.workout.repository.SportCatalogRepository;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

/**
 * Danh mục bộ môn thể thao: Admin quản lý, app lấy danh sách để hiển thị ở bước chọn môn,
 * tài liệu tri thức gắn bộ môn để AI chọn đúng tài liệu.
 */
@Service
@RequiredArgsConstructor
public class SportCatalogService {
    /** Mã đặc biệt của tài liệu dùng cho mọi bộ môn (không phải một bộ môn trong danh mục). */
    public static final String ALL = "ALL";

    private final SportCatalogRepository repository;

    /** Chèn bộ môn mặc định khi bảng còn rỗng; khớp từ khoá nhận diện của SportTopics. */
    @PostConstruct
    @Transactional
    public void seedDefaults() {
        if (repository.count() > 0) return;
        List<SportCatalog> defaults = List.of(
                sport("RUNNING", "Chạy bộ", "RUNNING", "chay bo,chay,running,runner,jog,marathon", "walk", 1),
                sport("GYM", "Gym", "GYM", "gym,ta,khang luc,strength,resistance,weight training", "barbell", 2),
                sport("WALKING", "Đi bộ", "WALKING", "di bo,walking,walk", "footsteps", 3),
                sport("STRENGTH", "Sức mạnh", "STRENGTH", "suc manh,khang luc,strength,resistance", "fitness", 4),
                sport("MOBILITY", "Giãn cơ / Yoga", "MOBILITY", "gian co,mobility,stretch,flexibility,yoga,pilates", "body", 5),
                sport("SWIMMING", "Bơi lội", "OTHER", "boi loi,boi,swim,swimming", "water", 6),
                sport("JUMP_ROPE", "Nhảy dây", "OTHER", "nhay day,day nhay,jump rope,skipping rope", "infinite", 7));
        repository.saveAll(defaults);
    }

    private static SportCatalog sport(String code, String name, String activityType, String keywords, String icon, int sortOrder) {
        SportCatalog sport = new SportCatalog();
        sport.setCode(code);
        sport.setName(name);
        sport.setActivityType(activityType);
        sport.setKeywords(keywords);
        sport.setIcon(icon);
        sport.setSortOrder(sortOrder);
        sport.setActive(true);
        return sport;
    }

    @Transactional(readOnly = true)
    public List<SportCatalogResponse> listActive() {
        return repository.findAllByActiveTrueOrderBySortOrderAscNameAsc().stream().map(SportCatalogResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<SportCatalogResponse> listAll() {
        return repository.findAllByOrderBySortOrderAscNameAsc().stream().map(SportCatalogResponse::from).toList();
    }

    @Transactional
    public SportCatalogResponse create(SportCatalogRequest request) {
        String code = normalizeCode(request.code());
        if (repository.existsByCodeIgnoreCase(code)) throw new IllegalArgumentException("Mã bộ môn " + code + " đã tồn tại.");
        if (ALL.equals(code)) throw new IllegalArgumentException("Mã ALL dành riêng cho tài liệu dùng chung, không phải bộ môn.");
        SportCatalog sport = new SportCatalog();
        sport.setCode(code);
        apply(sport, request);
        return SportCatalogResponse.from(repository.save(sport));
    }

    @Transactional
    public SportCatalogResponse update(Long id, SportCatalogRequest request) {
        SportCatalog sport = find(id);
        apply(sport, request); // mã bộ môn giữ nguyên
        sport.setUpdatedAt(LocalDateTime.now());
        return SportCatalogResponse.from(repository.save(sport));
    }

    /** Ngừng dùng / dùng lại: bộ môn đã có tài liệu tham chiếu không bị xoá cứng. */
    @Transactional
    public SportCatalogResponse setActive(Long id, boolean active) {
        SportCatalog sport = find(id);
        sport.setActive(active);
        sport.setUpdatedAt(LocalDateTime.now());
        return SportCatalogResponse.from(repository.save(sport));
    }

    /** Mã hợp lệ cho tài liệu: ALL hoặc một bộ môn đang dùng; null/rỗng = tài liệu chung. */
    @Transactional(readOnly = true)
    public String resolveDocumentSportCode(String sportCode) {
        if (sportCode == null || sportCode.isBlank()) return null;
        String code = normalizeCode(sportCode);
        if (ALL.equals(code)) return ALL;
        return repository.findByCodeIgnoreCaseAndActiveTrue(code).map(SportCatalog::getCode)
                .orElseThrow(() -> new IllegalArgumentException("Bộ môn không có trong danh mục."));
    }

    /** Tên hiển thị của bộ môn; null/rỗng = tài liệu chung. */
    @Transactional(readOnly = true)
    public String displayName(String sportCode) {
        if (sportCode == null || sportCode.isBlank()) return null;
        if (ALL.equalsIgnoreCase(sportCode.trim())) return "Tất cả bộ môn";
        return repository.findByCodeIgnoreCase(sportCode.trim()).map(SportCatalog::getName).orElse(sportCode.trim());
    }

    /** Danh sách bộ môn đang dùng (cho các service AI đọc từ khoá/nhãn). */
    @Transactional(readOnly = true)
    public List<SportCatalog> activeSports() {
        return repository.findAllByActiveTrueOrderBySortOrderAscNameAsc();
    }

    public static String normalizeCode(String code) {
        return code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
    }

    private SportCatalog find(Long id) {
        return repository.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bộ môn."));
    }

    private static void apply(SportCatalog sport, SportCatalogRequest request) {
        sport.setName(request.name().trim());
        sport.setActivityType(request.activityType().trim().toUpperCase(Locale.ROOT));
        sport.setKeywords(request.keywords() == null ? null : String.join(",",
                SportCatalogResponse.splitKeywords(request.keywords().toLowerCase(Locale.ROOT))));
        sport.setIcon(request.icon() == null ? null : request.icon().trim());
        if (request.sortOrder() != null) sport.setSortOrder(request.sortOrder());
        if (request.active() != null) sport.setActive(request.active());
        sport.setUpdatedAt(LocalDateTime.now());
    }
}
