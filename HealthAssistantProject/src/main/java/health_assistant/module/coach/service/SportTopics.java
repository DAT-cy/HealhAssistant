package health_assistant.module.coach.service;

import health_assistant.module.coach.dto.RoadmapSlotRequest;
import health_assistant.module.workout.entity.SportCatalog;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Nhận diện bộ môn của một lịch tập và lọc tài liệu/nguồn tham khảo theo đúng bộ môn đó.
 *
 * <p>Tên hoạt động do người dùng nhập ("bơi lội") là nguồn đáng tin nhất; {@code activityType}
 * chỉ là loại gửi kèm nên dùng làm dự phòng khi tên không nói rõ môn (vd. "Tập luyện" + GYM).
 * Nhờ vậy một khung giờ còn mang loại mặc định GYM mà nội dung là bơi lội vẫn không kéo tài liệu Gym.
 *
 * <p>Từ khoá mặc định nằm ở {@link #BY_SPORT}; khi Admin đã cấu hình danh mục bộ môn trong DB thì
 * dùng từ khoá của danh mục ({@link #topicsOf(List)}) để thêm bộ môn mới mà không phải sửa code.
 */
final class SportTopics {
    private SportTopics() {}

    /** Từ khoá (đã bỏ dấu) của từng bộ môn, so khớp theo từ nguyên vẹn. */
    static final Map<String, List<String>> BY_SPORT = Map.of(
            "RUNNING", List.of("chay bo", "chay", "running", "runner", "jog", "marathon"),
            "WALKING", List.of("di bo", "walking", "walk"),
            "GYM", List.of("gym", "ta", "khang luc", "strength", "resistance", "weight training"),
            "STRENGTH", List.of("suc manh", "khang luc", "strength", "resistance"),
            "MOBILITY", List.of("gian co", "mobility", "stretch", "flexibility", "yoga", "pilates"),
            "SWIMMING", List.of("boi loi", "boi", "swim", "swimming"),
            // Bộ môn phổ biến người dùng tự nhập: nhận đúng môn để tìm tài liệu Internet cho đúng chủ đề.
            "JUMP_ROPE", List.of("nhay day", "day nhay", "jump rope", "skipping rope"));

    /** Tên hiển thị mặc định tiếng Việt của bộ môn (dùng khi chưa có danh mục trong DB). */
    private static final Map<String, String> DEFAULT_LABELS = Map.of(
            "RUNNING", "Chạy bộ",
            "WALKING", "Đi bộ",
            "GYM", "Gym",
            "STRENGTH", "Sức mạnh",
            "MOBILITY", "Giãn cơ / Yoga",
            "SWIMMING", "Bơi lội",
            "JUMP_ROPE", "Nhảy dây");

    /**
     * Từ khoá theo bộ môn lấy từ danh mục Admin cấu hình, bù các bộ môn mặc định còn thiếu.
     * Code luôn được chuẩn hoá chữ hoa để so khớp với {@code sport_code} của tài liệu.
     */
    static Map<String, List<String>> topicsOf(List<SportCatalog> catalog) {
        Map<String, List<String>> topics = new LinkedHashMap<>(BY_SPORT);
        if (catalog == null) return topics;
        for (SportCatalog sport : catalog) {
            if (sport == null || sport.getCode() == null) continue;
            List<String> keywords = new ArrayList<>();
            if (sport.getKeywords() != null) {
                for (String keyword : sport.getKeywords().split(",")) {
                    String normalized = normalize(keyword);
                    if (!normalized.isEmpty()) keywords.add(normalized);
                }
            }
            String name = normalize(sport.getName());
            if (!name.isEmpty()) keywords.add(name);
            if (!keywords.isEmpty()) topics.put(sport.getCode().trim().toUpperCase(Locale.ROOT), List.copyOf(keywords));
        }
        return topics;
    }

    /** Tên hiển thị tiếng Việt của bộ môn (dùng trong prompt và tiêu đề nguồn tham khảo). */
    static String labelOf(String sport, List<SportCatalog> catalog) {
        if (sport == null || sport.isBlank()) return "";
        String code = sport.trim().toUpperCase(Locale.ROOT);
        if (catalog != null) {
            for (SportCatalog item : catalog) {
                if (item != null && item.getCode() != null && item.getCode().equalsIgnoreCase(code) && item.getName() != null) {
                    return item.getName();
                }
            }
        }
        return labelOf(code);
    }

    static String labelOf(String sport) {
        if (sport == null || sport.isBlank()) return "";
        String code = sport.trim().toUpperCase(Locale.ROOT);
        return DEFAULT_LABELS.getOrDefault(code, sport.trim());
    }

    /** Bỏ dấu, chữ thường, mọi ký tự không phải chữ/số quy về một khoảng trắng. */
    static String normalize(String text) {
        String withoutMarks = Normalizer.normalize(text == null ? "" : text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase(Locale.ROOT);
        return withoutMarks.replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
    }

    /** So khớp theo từ nguyên vẹn: "boi" không khớp bên trong "loi ich". */
    static boolean containsTopic(String normalizedText, String topic) {
        if (normalizedText == null || normalizedText.isBlank() || topic == null || topic.isBlank()) return false;
        return (" " + normalizedText + " ").contains(" " + topic.trim() + " ");
    }

    /** Các bộ môn được nhắc tới trong một đoạn văn bản. */
    static Set<String> sportsIn(String text) {
        return sportsIn(text, BY_SPORT);
    }

    static Set<String> sportsIn(String text, Map<String, List<String>> topics) {
        String normalized = normalize(text);
        Set<String> sports = new LinkedHashSet<>();
        for (Map.Entry<String, List<String>> entry : topics.entrySet()) {
            if (entry.getValue().stream().anyMatch(topic -> containsTopic(normalized, topic))) sports.add(entry.getKey());
        }
        return sports;
    }

    /**
     * Bộ môn của lịch tập.
     *
     * @param sports        các bộ môn đã nhận diện được
     * @param customPhrases tên bộ môn tự nhập chưa có trong danh sách (vd. "cau long"), giữ nguyên cụm
     */
    record Scheduled(Set<String> sports, Set<String> customPhrases) {
        static final Scheduled EMPTY = new Scheduled(Set.of(), Set.of());

        boolean isEmpty() { return sports.isEmpty() && customPhrases.isEmpty(); }
    }

    static Scheduled of(List<RoadmapSlotRequest> schedule) {
        return of(schedule, BY_SPORT);
    }

    static Scheduled of(List<RoadmapSlotRequest> schedule, Map<String, List<String>> topics) {
        if (schedule == null || schedule.isEmpty()) return Scheduled.EMPTY;
        Map<String, List<String>> lookup = topics == null || topics.isEmpty() ? BY_SPORT : topics;
        Set<String> sports = new LinkedHashSet<>();
        Set<String> custom = new LinkedHashSet<>();
        for (RoadmapSlotRequest slot : schedule) {
            if (slot == null) continue;
            // Chỉ lấy tên bộ môn, bỏ phần nội dung buổi tập sau dấu "·" ("Nhảy dây · tập 20 phút" → "Nhảy dây").
            String activity = normalize(sportName(slot.activity()));
            Set<String> found = sportsIn(activity, lookup);
            if (!found.isEmpty()) {
                sports.addAll(found);
                continue;
            }
            // Tên không nói rõ môn → dùng loại khung giờ đã chọn.
            String type = slot.activityType() == null ? "" : slot.activityType().trim().toUpperCase(Locale.ROOT);
            if (lookup.containsKey(type)) {
                sports.add(type);
            } else if (!activity.isBlank()) {
                // Bộ môn ngoài danh sách: so cả cụm tên, không tách từng từ ("cau long" ≠ "cau").
                custom.add(normalize(sportName(slot.activity())));
            }
        }
        return new Scheduled(sports, custom);
    }

    /** Tên bộ môn trong chuỗi activity đã ghép: phần trước dấu "·" (wizard ghép "bộ môn · nội dung buổi tập"). */
    static String sportName(String activity) {
        if (activity == null) return "";
        int separator = activity.indexOf('·');
        return (separator < 0 ? activity : activity.substring(0, separator)).trim();
    }

    /**
     * Tài liệu/nguồn có đúng bộ môn với lịch không.
     *
     * @param allowNeutral tài liệu không nhắc môn nào (tài liệu bệnh lý, hướng dẫn chung) có được giữ không
     */
    static boolean matches(String text, Scheduled scheduled, boolean allowNeutral) {
        return matches(text, scheduled, allowNeutral, BY_SPORT);
    }

    static boolean matches(String text, Scheduled scheduled, boolean allowNeutral, Map<String, List<String>> topics) {
        if (scheduled == null || scheduled.isEmpty()) return true;
        Map<String, List<String>> lookup = topics == null || topics.isEmpty() ? BY_SPORT : topics;
        String normalized = normalize(text);
        Set<String> ownTopics = new LinkedHashSet<>();
        scheduled.sports().forEach(sport -> ownTopics.addAll(lookup.getOrDefault(sport, List.of())));
        boolean mentionsOwn = ownTopics.stream().anyMatch(topic -> containsTopic(normalized, topic))
                || scheduled.customPhrases().stream().anyMatch(phrase -> containsTopic(normalized, phrase));
        // Môn khác chỉ tính là lạc đề khi tài liệu nhắc bằng từ khoá riêng của môn đó (không trùng môn trong lịch).
        boolean mentionsOther = false;
        for (Map.Entry<String, List<String>> entry : lookup.entrySet()) {
            if (scheduled.sports().contains(entry.getKey())) continue;
            if (entry.getValue().stream().anyMatch(topic -> !ownTopics.contains(topic) && containsTopic(normalized, topic))) {
                mentionsOther = true;
                break;
            }
        }
        if (mentionsOther) return false;
        if (mentionsOwn) return true;
        return allowNeutral;
    }
}
