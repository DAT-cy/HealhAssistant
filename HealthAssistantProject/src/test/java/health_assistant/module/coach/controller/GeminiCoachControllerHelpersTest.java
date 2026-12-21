package health_assistant.module.coach.controller;

import health_assistant.module.profile.entity.UserProfile;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class GeminiCoachControllerHelpersTest {
    @Test
    void measurementsNeverPrintNull() {
        var profile = new UserProfile();
        profile.setHeightCm(170.0); profile.setWeightKg(65.0); profile.setActivityLevel("UNSPECIFIED");
        String text = GeminiCoachController.measurements(profile);
        assertThat(text).doesNotContain("null").contains("Tuổi: chưa cập nhật", "chiều cao cm: 170.0", "cân nặng kg: 65.0")
                .doesNotContain("trình độ vận động");
    }

    @Test
    void joinNonBlankSkipsEmptyParts() {
        assertThat(GeminiCoachController.joinNonBlank("; ", null, " a ", "", "b")).isEqualTo("a; b");
        assertThat(GeminiCoachController.joinNonBlank("; ")).isEmpty();
    }

    @Test
    void mergesProfileDiseasesEvenWhenAppSendsNone() {
        assertThat(GeminiCoachController.mergeDiseaseCodes(java.util.List.of(), "HYPERTENSION:MONITORING:uống thuốc,ASTHMA"))
                .containsExactly("HYPERTENSION", "ASTHMA");
        assertThat(GeminiCoachController.mergeDiseaseCodes(java.util.List.of("DIABETES"), "HYPERTENSION"))
                .containsExactly("DIABETES", "HYPERTENSION");
        assertThat(GeminiCoachController.mergeDiseaseCodes(null, null)).isEmpty();
        // Ghi chú tự do (có dấu cách, tiếng Việt) không bị coi là mã bệnh
        assertThat(GeminiCoachController.mergeDiseaseCodes(null, "Đau lưng nhẹ")).isEmpty();
    }

    @Test
    void keepsNameOfDiseaseOutsideCatalog() {
        // Onboarding lưu "CUSTOM:Gout:SUSPECTED", Hồ sơ sức khoẻ lưu "CUSTOM:Gout"; wizard gửi "CUSTOM" (đã cắt tên)
        assertThat(GeminiCoachController.mergeDiseaseCodes(java.util.List.of("CUSTOM", "HTN"), "HTN:MONITORING, CUSTOM:Gout:SUSPECTED, CUSTOM:Đau thần kinh tọa"))
                .containsExactly("HTN", "CUSTOM:Gout", "CUSTOM:Đau thần kinh tọa");
    }

    @Test
    void padsLegacySingleOptionRequestToThree() {
        var single = java.util.List.of(new health_assistant.module.coach.dto.GeminiRoadmapResponse("Plan", "Overview", java.util.List.of("Week 1"), java.util.List.of("Stop"), "gemini"));

        var padded = GeminiCoachController.padToThree(single);

        assertThat(padded).hasSize(3).allMatch(option -> option.title().equals("Plan"));
        assertThat(GeminiCoachController.padToThree(java.util.List.of())).isEmpty();
        assertThat(GeminiCoachController.padToThree(padded)).hasSize(3);
    }
}
