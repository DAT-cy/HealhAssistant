package health_assistant.module.coach.service;

import java.util.Locale;

/**
 * Quy đổi mục tiêu người dùng (text tự do từ hồ sơ) về nhóm chuẩn để lộ trình bám đúng mục tiêu.
 * Mục tiêu là ràng buộc khi chọn phương án ăn/tập, không chỉ là ngữ cảnh cho AI.
 */
public final class RoadmapGoal {
    public enum Group { LOSE_WEIGHT, GAIN_WEIGHT, MUSCLE_GAIN, ENDURANCE, HEALTH }

    private RoadmapGoal() { }

    /** Nhóm mục tiêu theo từ khoá tiếng Việt/Anh; không nhận ra thì coi là cải thiện sức khỏe chung. */
    public static Group group(String goal) {
        String text = goal == null ? "" : goal.trim().toLowerCase(Locale.ROOT);
        if (text.isBlank() || text.equals("health_record")) return Group.HEALTH;
        if (containsAny(text, "giảm cân", "giảm mỡ", "giảm béo", "sút cân", "lose weight", "weight loss", "fat loss")) return Group.LOSE_WEIGHT;
        if (containsAny(text, "tăng cơ", "muscle", "cơ bắp")) return Group.MUSCLE_GAIN;
        if (containsAny(text, "tăng cân", "tăng khối lượng", "gain weight")) return Group.GAIN_WEIGHT;
        if (containsAny(text, "sức bền", "chạy", "endurance", "marathon", "5km")) return Group.ENDURANCE;
        return Group.HEALTH;
    }

    /** Ràng buộc bắt buộc đưa vào prompt AI để phương án ăn/tập không đi ngược mục tiêu. */
    public static String constraint(String goal) {
        return switch (group(goal)) {
            case LOSE_WEIGHT -> "Mục tiêu GIẢM CÂN: duy trì thâm hụt calo nhẹ, mỗi tuần tối thiểu 150 phút vận động phối hợp cardio và kháng lực toàn thân, "
                    + "ưu tiên bài đốt calo và giữ cơ; khẩu phần nhiều đạm nạc, rau, giảm tinh bột nhanh và đồ ngọt. Không khuyến khích thặng dư calo.";
            case GAIN_WEIGHT -> "Mục tiêu TĂNG CÂN lành mạnh: thặng dư calo nhẹ, ưu tiên kháng lực và đủ đạm, tăng dần khối lượng mỗi tuần.";
            case MUSCLE_GAIN -> "Mục tiêu TĂNG CƠ: ưu tiên kháng lực theo nhóm cơ, tăng dần khối lượng, xen ngày hồi phục, đủ đạm 1.6–2.2 g/kg cân nặng.";
            case ENDURANCE -> "Mục tiêu SỨC BỀN: ưu tiên cardio nền tảng, tăng dần quãng đường/thời gian khoảng 5–10% mỗi tuần, có ngày hồi phục.";
            case HEALTH -> "Mục tiêu SỨC KHỎE CHUNG: cân bằng cardio, kháng lực và giãn cơ, 150–300 phút vận động vừa mỗi tuần.";
        };
    }

    /** Phương án có nội dung đi ngược mục tiêu rõ rệt hay không (để yêu cầu AI sinh lại). */
    public static boolean contradicts(String goal, String optionText) {
        String text = optionText == null ? "" : optionText.toLowerCase(Locale.ROOT);
        if (text.isBlank()) return false;
        return switch (group(goal)) {
            case LOSE_WEIGHT -> containsAny(text, "thặng dư calo", "tăng cân", "tăng 3-5 kg", "tăng 3–5 kg")
                    && !containsAny(text, "giảm cân", "giảm mỡ", "giảm béo");
            case MUSCLE_GAIN, GAIN_WEIGHT -> containsAny(text, "giảm cân mạnh", "thâm hụt calo lớn", "nhịn ăn")
                    && !containsAny(text, "tăng cơ", "tăng cân");
            case ENDURANCE -> containsAny(text, "chỉ tập tạ nặng", "tăng khối lượng cơ tối đa");
            case HEALTH -> false;
        };
    }

    private static boolean containsAny(String text, String... needles) {
        for (String needle : needles) {
            if (text.contains(needle)) return true;
        }
        return false;
    }
}
