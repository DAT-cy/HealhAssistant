package health_assistant.module.nutrition.roadmap.service;

import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class DiseaseFoodGuardTest {

    @Test
    void collectsTermsOfEveryDeclaredDisease() {
        Set<String> terms = DiseaseFoodGuard.forbiddenTerms("GOUT,TYPE2_DIABETES");
        assertThat(terms).contains("tôm", "bia").contains("nước ngọt", "trà sữa");
    }

    @Test
    void ignoresCustomDiseaseBecauseItHasNoCatalogEntry() {
        assertThat(DiseaseFoodGuard.forbiddenTerms("CUSTOM:Bệnh tự khai")).isEmpty();
        assertThat(DiseaseFoodGuard.forbiddenTerms("CUSTOM:abc,GOUT")).contains("tôm");
    }

    @Test
    void handlesNullAndBlankCodes() {
        assertThat(DiseaseFoodGuard.forbiddenTerms(null)).isEmpty();
        assertThat(DiseaseFoodGuard.forbiddenTerms("  ")).isEmpty();
        assertThat(DiseaseFoodGuard.describe(null)).isEqualTo("không có");
    }

    @Test
    void matchesWholeWordsOnly() {
        Set<String> gout = DiseaseFoodGuard.forbiddenTerms("GOUT");
        // Tên món có từ khoá bị chặn.
        assertThat(DiseaseFoodGuard.conflicts("Tôm hấp nước dừa", gout)).isTrue();
        assertThat(DiseaseFoodGuard.conflicts("Nội tạng heo xào", gout)).isTrue();
        // Món lành thì không bị chặn nhầm.
        assertThat(DiseaseFoodGuard.conflicts("Canh bí đao thịt bằm", gout)).isFalse();
        // Khớp nguyên từ: "kem" không khớp bên trong "kemfile".
        Set<String> diabetes = DiseaseFoodGuard.forbiddenTerms("TYPE2_DIABETES");
        assertThat(DiseaseFoodGuard.conflicts("Kem dừa", diabetes)).isTrue();
        assertThat(DiseaseFoodGuard.conflicts("Kemfile cá hồi", diabetes)).isFalse();
    }

    @Test
    void isCaseInsensitiveAndMatchesIngredients() {
        Set<String> diabetes = DiseaseFoodGuard.forbiddenTerms("TYPE2_DIABETES");
        assertThat(DiseaseFoodGuard.conflicts("Trà sữa trân châu", diabetes)).isTrue();
        assertThat(DiseaseFoodGuard.conflicts("Cá hồi áp chảo, salad", diabetes)).isFalse();
    }
}
