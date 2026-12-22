package health_assistant.module.coach.service;

import health_assistant.module.coach.dto.RoadmapSlotRequest;
import health_assistant.module.doctor.entity.Disease;
import health_assistant.module.knowledge.entity.KnowledgeDocument;
import health_assistant.module.workout.entity.SportCatalog;
import org.junit.jupiter.api.Test;

import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class RoadmapKnowledgeServiceTest {

    private static RoadmapSlotRequest slot(String activityType, String activity) {
        return new RoadmapSlotRequest(1, "MORNING", LocalTime.of(6, 0), LocalTime.of(6, 30), activityType, activity);
    }

    @Test
    void rejectsGymDocumentWhenScheduleIsSwimming() {
        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "bơi lội"));
        assertThat(RoadmapKnowledgeService.matchesSchedule("Hướng dẫn tập gym đúng cách", schedule)).isFalse();
        assertThat(RoadmapKnowledgeService.matchesSchedule("Hướng dẫn bơi lội an toàn", schedule)).isTrue();
        assertThat(RoadmapKnowledgeService.matchesSchedule("WHO physical activity guidelines", schedule)).isTrue();
    }

    @Test
    void rejectsSwimmingDocumentWhenScheduleIsGym() {
        List<RoadmapSlotRequest> schedule = List.of(slot("GYM", "Tập luyện"));
        assertThat(RoadmapKnowledgeService.matchesSchedule("Swimming for beginners", schedule)).isFalse();
        assertThat(RoadmapKnowledgeService.matchesSchedule("Kháng lực cho người mới", schedule)).isTrue();
    }

    @Test
    void keepsEverythingWhenScheduleIsEmpty() {
        assertThat(RoadmapKnowledgeService.matchesSchedule("Hướng dẫn tập gym", List.of())).isTrue();
    }

    @Test
    void ignoresDefaultGymTypeWhenActivityIsSwimming() {
        // Khung giờ còn mang loại mặc định GYM nhưng tên hoạt động là bơi lội.
        List<RoadmapSlotRequest> schedule = List.of(slot("GYM", "bơi lội"));
        assertThat(RoadmapKnowledgeService.matchesSchedule("Hướng dẫn tập Gym đúng cách (kỹ thuật, an toàn, tiến tới)", schedule)).isFalse();
        assertThat(RoadmapKnowledgeService.matchesSchedule("Hướng dẫn bơi lội an toàn", schedule)).isTrue();
        assertThat(RoadmapKnowledgeService.trainsWithWeights(schedule)).isFalse();
    }

    @Test
    void doesNotTreatBenefitWordsAsSwimming() {
        // "lợi ích" chứa "loi" nhưng không phải từ "boi" – không được coi là tài liệu bơi.
        assertThat(SportTopics.sportsIn("Lợi ích của vận động")).isEmpty();
        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "bơi lội"));
        // Tài liệu không nhắc môn nào vẫn là tài liệu nội bộ trung tính (bệnh lý, hướng dẫn chung) nên giữ.
        assertThat(RoadmapKnowledgeService.matchesSchedule("Lợi ích của vận động", schedule)).isTrue();
    }

    @Test
    void keepsNeutralInternalDocument() {
        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "bơi lội"));
        assertThat(RoadmapKnowledgeService.matchesSchedule("Hướng dẫn tăng huyết áp", schedule)).isTrue();
    }

    @Test
    void marksSportAsUncoveredWhenNoInternalDocumentMentionsIt() {
        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "bơi lội"), slot("GYM", "Tập luyện"));

        // Chỉ có tài liệu Gym → bơi lội vẫn thiếu tài liệu nội bộ.
        assertThat(RoadmapKnowledgeService.uncoveredSports(schedule, "Hướng dẫn tập gym kháng lực"))
                .containsExactly("SWIMMING");
        assertThat(RoadmapKnowledgeService.uncoveredSports(schedule, "Hướng dẫn tập gym và bơi lội an toàn"))
                .isEmpty();
    }

    @Test
    void neutralDocumentDoesNotCoverSport() {
        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "bơi lội"));

        // Tài liệu bệnh lý/hướng dẫn chung không phải tài liệu bơi → vẫn cần tìm Internet cho bơi.
        assertThat(RoadmapKnowledgeService.uncoveredSports(schedule, "Hướng dẫn tăng huyết áp và vận động nhẹ"))
                .containsExactly("SWIMMING");
    }

    @Test
    void customActivityIsUncoveredUntilItsNameAppears() {
        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "cầu lông"));

        assertThat(RoadmapKnowledgeService.uncoveredSports(schedule, "Hướng dẫn bơi lội")).containsExactly("cau long");
        assertThat(RoadmapKnowledgeService.uncoveredSports(schedule, "Kỹ thuật cầu lông cho người mới")).isEmpty();
    }

    @Test
    void emptyScheduleNeedsNoWebSearch() {
        assertThat(RoadmapKnowledgeService.uncoveredSports(List.of(), "")).isEmpty();
    }

    @Test
    void recognizesSelfEnteredSportFromActivityNameOnly() {
        // Wizard ghép "bộ môn · nội dung buổi tập" – chỉ phần tên bộ môn được dùng để nhận môn.
        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "Nhảy dây · tập 20 phút"));

        assertThat(SportTopics.of(schedule).sports()).containsExactly("JUMP_ROPE");
        assertThat(SportTopics.of(schedule).customPhrases()).isEmpty();
        assertThat(SportTopics.labelOf("JUMP_ROPE")).isEqualTo("Nhảy dây");
        // Không có tài liệu nội bộ cho nhảy dây → phải đi tìm tài liệu Internet.
        assertThat(RoadmapKnowledgeService.uncoveredSports(schedule, "Hướng dẫn tập gym")).containsExactly("JUMP_ROPE");
        assertThat(RoadmapKnowledgeService.uncoveredSports(schedule, "Hướng dẫn nhảy dây an toàn")).isEmpty();
    }

    private static KnowledgeDocument documentWithSport(String sportCode) {
        KnowledgeDocument document = new KnowledgeDocument();
        document.setTitle("Tài liệu nội bộ");
        document.setSportCode(sportCode);
        return document;
    }

    @Test
    void sportCodeDecidesWhetherDocumentFitsSchedule() {
        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "bơi lội"));
        var scheduled = SportTopics.of(schedule);
        var topics = SportTopics.BY_SPORT;

        // Tài liệu gắn đúng môn → giữ, dù tiêu đề không nhắc môn.
        assertThat(RoadmapKnowledgeService.documentFits(documentWithSport("SWIMMING"), "Kỹ thuật thở", scheduled, topics)).isTrue();
        // Tài liệu gắn môn khác → loại, dù nội dung là hướng dẫn chung.
        assertThat(RoadmapKnowledgeService.documentFits(documentWithSport("GYM"), "Hướng dẫn chung", scheduled, topics)).isFalse();
        // ALL áp dụng mọi bộ môn.
        assertThat(RoadmapKnowledgeService.documentFits(documentWithSport("ALL"), "Hướng dẫn chung", scheduled, topics)).isTrue();
        // Chưa gắn → khớp theo chữ như trước.
        assertThat(RoadmapKnowledgeService.documentFits(documentWithSport(null), "Hướng dẫn tập gym", scheduled, topics)).isFalse();
    }

    @Test
    void sportCodeCoversSportWithoutGuesswork() {        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "bơi lội"), slot("GYM", "Tập luyện"));
        Set<String> covered = new java.util.LinkedHashSet<>();
        RoadmapKnowledgeService.markCovered(documentWithSport("SWIMMING"), SportTopics.of(schedule), covered);

        assertThat(RoadmapKnowledgeService.uncoveredSports(schedule, "", covered)).containsExactly("GYM");
    }

    @Test
    void allSportDocumentCoversEverySport() {
        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "bơi lội"), slot("GYM", "Tập luyện"));
        Set<String> covered = new java.util.LinkedHashSet<>();
        RoadmapKnowledgeService.markCovered(documentWithSport("ALL"), SportTopics.of(schedule), covered);

        assertThat(RoadmapKnowledgeService.uncoveredSports(schedule, "", covered)).isEmpty();
    }

    @Test
    void sportDocumentIsPrioritizedOverNeutralDocument() {
        List<RoadmapSlotRequest> schedule = List.of(slot("RUNNING", "Chạy bộ"));
        var scheduled = SportTopics.of(schedule);

        // Tài liệu gắn đúng môn chạy được xét trước tài liệu chung (không gắn môn).
        assertThat(RoadmapKnowledgeService.sportPriority(documentWithSport("RUNNING"), scheduled)).isTrue();
        assertThat(RoadmapKnowledgeService.sportPriority(documentWithSport("ALL"), scheduled)).isTrue();
        assertThat(RoadmapKnowledgeService.sportPriority(documentWithSport("GYM"), scheduled)).isFalse();
        assertThat(RoadmapKnowledgeService.sportPriority(documentWithSport(null), scheduled)).isFalse();
    }

    @Test
    void catalogKeywordsExtendKnownSports() {
        SportCatalog climbing = new SportCatalog();
        climbing.setCode("CLIMBING");
        climbing.setName("Leo núi");
        climbing.setKeywords("leo nui,climbing,hiking");

        var topics = SportTopics.topicsOf(List.of(climbing));
        List<RoadmapSlotRequest> schedule = List.of(slot("OTHER", "Leo núi · 60 phút"));

        assertThat(SportTopics.of(schedule, topics).sports()).containsExactly("CLIMBING");
        assertThat(SportTopics.labelOf("CLIMBING", List.of(climbing))).isEqualTo("Leo núi");
        // Từ khoá mặc định vẫn còn khi danh mục chỉ có thêm bộ môn mới.
        assertThat(SportTopics.of(List.of(slot("OTHER", "bơi lội")), topics).sports()).containsExactly("SWIMMING");
    }

    // ===== Khối tài liệu RAG cho lịch chi tiết =====

    private static RoadmapKnowledgeService.DetailMatch detail(String sport, long documentId, String title, String content, double score) {
        return new RoadmapKnowledgeService.DetailMatch(sport, documentId, title, content, score);
    }

    @Test
    void detailContextKeepsEveryDocumentOfTheSameSport() {
        Map<String, List<RoadmapKnowledgeService.DetailMatch>> bySport = new java.util.LinkedHashMap<>();
        bySport.put("SWIMMING", List.of(
                detail("SWIMMING", 1, "Bơi - kỹ thuật", "Chia buổi bơi thành các lượt ngắn.", 0.81),
                detail("SWIMMING", 2, "Bơi - an toàn", "Không bơi một mình khi chưa vững.", 0.72),
                detail("SWIMMING", 3, "Bơi - nhịp thở", "Thở đều, nghi giữa lượt.", 0.65)));

        String context = RoadmapKnowledgeService.detailContextText(bySport);

        // Nhiều tài liệu cùng môn: KHÔNG bị giới hạn 4 chunk / 2 chunk mỗi tài liệu như bộ truy xuất cũ.
        assertThat(context).contains("Bơi - kỹ thuật").contains("Bơi - an toàn").contains("Bơi - nhịp thở");
        assertThat(context).contains("sport_code SWIMMING");
    }

    @Test
    void detailContextIncludesAllSportDocumentsAsFoundation() {
        Map<String, List<RoadmapKnowledgeService.DetailMatch>> bySport = new java.util.LinkedHashMap<>();
        bySport.put("RUNNING", List.of(detail("RUNNING", 10, "Chạy bộ", "Chia chặng, pace, đi bộ phục hồi.", 0.9)));
        bySport.put("ALL", List.of(detail("ALL", 11, "Khung chung", "Tổng thời lượng là 100%, tự chia tỷ lệ.", 0.6)));

        String context = RoadmapKnowledgeService.detailContextText(bySport);

        assertThat(context).contains("Chạy bộ").contains("Khung chung");
        assertThat(context).contains("sport_code RUNNING").contains("sport_code ALL");
    }

    @Test
    void detailContextDoesNotMixOtherSports() {
        Map<String, List<RoadmapKnowledgeService.DetailMatch>> bySport = new java.util.LinkedHashMap<>();
        bySport.put("SWIMMING", List.of(detail("SWIMMING", 1, "Bơi - kỹ thuật", "Kỹ thuật thở khi bơi.", 0.8)));

        String context = RoadmapKnowledgeService.detailContextText(bySport);

        assertThat(context).contains("Bơi - kỹ thuật");
        assertThat(context).doesNotContain("Gym").doesNotContain("sport_code GYM");
    }

    @Test
    void detailContextStaysWithinBudgetButKeepsEachDocument() {        Map<String, List<RoadmapKnowledgeService.DetailMatch>> bySport = new java.util.LinkedHashMap<>();
        List<RoadmapKnowledgeService.DetailMatch> many = new java.util.ArrayList<>();
        for (int index = 0; index < 60; index++) {
            many.add(detail("GYM", index, "Gym tài liệu " + index, "Nội dung hướng dẫn tập gym rất dài ".repeat(60), 0.9 - index * 0.001));
        }
        bySport.put("GYM", many);

        String context = RoadmapKnowledgeService.detailContextText(bySport);

        // Ngân sách ký tự cắt bớt nội dung, nhưng tài liệu đầu tiên của mỗi tài liệu vẫn được giữ.
        assertThat(context.length()).isLessThanOrEqualTo(RoadmapKnowledgeService.DETAIL_CONTEXT_BUDGET);
        assertThat(context).contains("Gym tài liệu 0");
    }

    // ===== Tài liệu Dinh dưỡng/Tập luyện theo bệnh =====

    private static KnowledgeDocument diseaseDocument(long id, String title, String diseaseCode, String categoryCode) {
        health_assistant.module.knowledge.entity.KnowledgeCategory category = new health_assistant.module.knowledge.entity.KnowledgeCategory(categoryCode, categoryCode, 1);
        KnowledgeDocument document = new KnowledgeDocument();
        document.setId(id);
        document.setTitle(title);
        document.setDiseaseCode(diseaseCode);
        document.setCategory(category);
        return document;
    }

    private static Disease disease(String code, String name) {
        Disease disease = new Disease();
        disease.setCode(code);
        disease.setName(name);
        return disease;
    }

    @Test
    void keepsEveryNutritionAndTrainingDocumentOfEveryDisease() {
        // 2 bệnh × (Dinh dưỡng + Tập luyện) = 4 tài liệu, vượt giới hạn 4 tài liệu / 2 đoạn của bộ lọc cũ.
        Map<Long, List<health_assistant.module.knowledge.entity.KnowledgeChunk>> byDocument = new java.util.LinkedHashMap<>();
        long id = 1;
        for (String code : List.of("HYPERTENSION", "TYPE2_DIABETES")) {
            for (String category : List.of("NUTRITION", "EXERCISE")) {
                KnowledgeDocument document = diseaseDocument(id, code + "-" + category, code, category);
                byDocument.put(id, List.of(
                        new health_assistant.module.knowledge.entity.KnowledgeChunk(document, 0, "Đoạn hướng dẫn quan trọng về " + code),
                        new health_assistant.module.knowledge.entity.KnowledgeChunk(document, 1, "Đoạn bổ sung chi tiết cho " + code)));
                id++;
            }
        }
        StringBuilder context = new StringBuilder();
        StringBuilder keptText = new StringBuilder();
        List<health_assistant.module.coach.dto.RoadmapReference> references = new java.util.ArrayList<>();

        RoadmapKnowledgeService.diseaseDocumentsText(context, keptText, references,
                List.of(disease("HYPERTENSION", "Tăng huyết áp"), disease("TYPE2_DIABETES", "Đái tháo đường type 2")), byDocument);

        // Không mất tài liệu nào, có cả nhãn bệnh và danh mục Dinh dưỡng/Tập luyện.
        assertThat(context.toString()).contains("HYPERTENSION-NUTRITION").contains("HYPERTENSION-EXERCISE")
                .contains("TYPE2_DIABETES-NUTRITION").contains("TYPE2_DIABETES-EXERCISE")
                .contains("– Dinh dưỡng]").contains("– Tập luyện]");
        assertThat(references).hasSize(4);
        assertThat(references).extracting(health_assistant.module.coach.dto.RoadmapReference::categoryCode)
                .contains("NUTRITION", "EXERCISE");
    }

    @Test
    void diseaseDocumentIsNotRejectedBecauseOfAnotherSport() {
        List<RoadmapSlotRequest> schedule = List.of(slot("GYM", "Tập luyện"));
        var scheduled = SportTopics.of(schedule);
        KnowledgeDocument nutrition = diseaseDocument(1, "Dinh dưỡng cho người tăng huyết áp", "HYPERTENSION", "NUTRITION");

        // Tài liệu bệnh có nhắc "đi bộ" không được bị loại khi lịch là Gym.
        assertThat(RoadmapKnowledgeService.documentFits(nutrition, "Nên đi bộ nhanh 30 phút", scheduled, SportTopics.BY_SPORT)).isTrue();
    }

    @Test
    void categoryLabelUsesKnowledgeCategory() {
        assertThat(RoadmapKnowledgeService.categoryLabel(diseaseDocument(1, "A", "X", "NUTRITION"))).isEqualTo("Dinh dưỡng");
        assertThat(RoadmapKnowledgeService.categoryLabel(diseaseDocument(2, "B", "X", "EXERCISE"))).isEqualTo("Tập luyện");
    }
}
