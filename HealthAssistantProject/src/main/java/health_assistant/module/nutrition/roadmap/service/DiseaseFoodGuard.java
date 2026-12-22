package health_assistant.module.nutrition.roadmap.service;

import health_assistant.module.workout.service.ExerciseSafety;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Lọc món ăn trái với bệnh lý đã khai (ngoài dị ứng). Từ khoá lấy từ mục "Nên tránh hoặc hạn chế"
 * của tài liệu dinh dưỡng theo bệnh trong kho tri thức – đây là lớp chặn tối thiểu, KHÔNG thay thế
 * tư vấn của bác sĩ: nhiều món chỉ cần hạn chế (không cần cấm tuyệt đối) nên chỉ chặn các nhóm rõ ràng.
 */
public final class DiseaseFoodGuard {
    private DiseaseFoodGuard() {}

    /** Món/nhóm món cần tránh theo mã bệnh; khoá là mã trong danh mục bệnh (doctor_diseases.code). */
    private static final Map<String, List<String>> AVOID = Map.ofEntries(
            Map.entry("GOUT", List.of("nội tạng", "tôm", "cua", "sò", "hến", "cá mòi", "cá cơm", "cá trích",
                    "xúc xích", "thịt xông khói", "bia", "rượu", "nước ngọt", "trà sữa")),
            Map.entry("HYPERTENSION", List.of("mì gói", "xúc xích", "thịt xông khói", "dưa muối", "đồ hộp",
                    "khoai tây chiên", "snack", "trà sữa", "nước ngọt")),
            Map.entry("TYPE2_DIABETES", List.of("nước ngọt", "trà sữa", "bánh ngọt", "kẹo", "kem", "chè",
                    "nước tăng lực", "trái cây sấy", "mứt", "nước trái cây")),
            Map.entry("CHRONIC_KIDNEY_DISEASE", List.of("mì gói", "xúc xích", "nước ngọt", "cola", "nội tạng",
                    "hải sản khô", "đồ hộp", "rượu", "bia")),
            Map.entry("DYSLIPIDEMIA", List.of("thịt mỡ", "da heo", "da gà", "nội tạng", "xúc xích",
                    "thịt xông khói", "kem", "bánh rán", "khoai tây chiên", "gà rán", "bánh quy",
                    "nước ngọt", "trà sữa", "mì gói", "nước trái cây")),
            Map.entry("OBESITY", List.of("nước ngọt", "trà sữa", "bánh ngọt", "kẹo", "kem", "nước trái cây",
                    "mì gói", "xúc xích", "khoai tây chiên", "gà rán", "rượu", "bia")),
            Map.entry("PREGNANCY", List.of("sashimi", "thịt sống", "cá sống", "trứng sống", "sữa chưa tiệt trùng",
                    "phô mai mềm", "cá kiếm", "cá mập", "cá ngừ đại dương", "rượu", "bia", "nước tăng lực")),
            Map.entry("ASTHMA", List.of("rượu vang", "trái cây khô", "nước tăng lực")),
            Map.entry("ANEMIA", List.of("trà đặc", "cà phê")),
            Map.entry("INSOMNIA", List.of("cà phê", "trà đặc", "trà sữa", "nước tăng lực", "rượu", "bia")),
            Map.entry("ANXIETY", List.of("cà phê", "trà đặc", "nước tăng lực", "rượu", "bia")),
            Map.entry("DEPRESSION", List.of("rượu", "bia", "nước tăng lực")),
            Map.entry("COPD", List.of("nước ngọt", "nước có gas", "nước tăng lực", "rượu", "bia")),
            Map.entry("OSTEOPOROSIS", List.of("nước ngọt", "rượu", "bia")),
            Map.entry("KNEE_OA", List.of("nước ngọt", "rượu", "bia", "xúc xích")),
            Map.entry("LOW_BACK_PAIN", List.of("nước ngọt", "rượu", "bia", "xúc xích")));

    /**
     * Từ khoá cần tránh của các bệnh đã khai. Bỏ qua bệnh tự khai CUSTOM (không có trong danh mục),
     * giống cách lọc bài tập theo chống chỉ định.
     */
    public static Set<String> forbiddenTerms(String diseaseCodes) {
        Set<String> terms = new LinkedHashSet<>();
        for (String code : ExerciseSafety.diseaseCodes(diseaseCodes)) {
            terms.addAll(AVOID.getOrDefault(code, List.of()));
        }
        return terms;
    }

    /** Danh sách món cần tránh để đưa vào prompt (AI tránh ngay từ đầu, không chỉ bị lọc sau). */
    public static String describe(String diseaseCodes) {
        Set<String> terms = forbiddenTerms(diseaseCodes);
        return terms.isEmpty() ? "không có" : String.join(", ", terms);
    }

    /** Văn bản có chứa một trong các từ khoá cần tránh không (so khớp nguyên từ, không phân biệt hoa thường). */
    public static boolean conflicts(String text, Set<String> forbidden) {
        if (forbidden.isEmpty() || text == null || text.isBlank()) return false;
        String haystack = text.toLowerCase(Locale.ROOT);
        return forbidden.stream().anyMatch(term -> containsWord(haystack, term));
    }

    // Nguyên từ để "gan" không khớp "ngan" và "kem" không khớp "kem đánh răng" bên trong từ khác.
    private static boolean containsWord(String haystack, String term) {
        String needle = term.toLowerCase(Locale.ROOT).trim();
        if (needle.isEmpty()) return false;
        return Pattern.compile("(?<!\\p{L})" + Pattern.quote(needle) + "(?!\\p{L})").matcher(haystack).find();
    }
}
