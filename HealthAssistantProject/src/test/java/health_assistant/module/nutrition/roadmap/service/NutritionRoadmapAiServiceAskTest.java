package health_assistant.module.nutrition.roadmap.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.nutrition.roadmap.dto.NutritionRoadmapPreviewResponse.MealRecipeView;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class NutritionRoadmapAiServiceAskTest {

    private final GeminiClient geminiClient = mock(GeminiClient.class);
    private final NutritionRoadmapAiService service = new NutritionRoadmapAiService(geminiClient, new ObjectMapper());

    private static MealRecipeView recipe(boolean aiGenerated) {
        return new MealRecipeView(true, "Ức gà áp chảo", 2, 10, 15, "Áp chảo",
                List.of(new MealRecipeView.Ingredient("Ức gà", "200 g", "")),
                List.of("Ướp gà 10 phút", "Áp chảo 7 phút mỗi mặt"), List.of("Ăn kèm rau luộc"), aiGenerated);
    }

    private static NutritionRoadmapAiService.GeneratedOption option(String name, MealRecipeView recipe) {
        return new NutritionRoadmapAiService.GeneratedOption(name, "Mô tả", recipe, 380.0, 35.0, 12.0, 14.0, "");
    }

    private String ask(String question, MealRecipeView recipe) {
        when(geminiClient.isConfigured()).thenReturn(true);
        when(geminiClient.generateJson(any(), any(), eq(GeminiClient.Options.CHAT)))
                .thenReturn("{\"answer\":\"Ức gà áp chảo 2 khẩu phần.\"}");
        NutritionRoadmapAiService.GeneratedOption selected = option("Ức gà áp chảo", recipe);
        String answer = service.askAboutMeal(question, "Ngày 1 (2026-12-22), bữa LUNCH",
                List.of(selected), selected, null);
        ArgumentCaptor<String> prompt = ArgumentCaptor.forClass(String.class);
        verify(geminiClient).generateJson(prompt.capture(), any(), eq(GeminiClient.Options.CHAT));
        assertThat(answer).isEqualTo("Ức gà áp chảo 2 khẩu phần.");
        return prompt.getValue();
    }

    @Test
    void sendsFullRecipeDetailsWhenKnowledgeHasThem() {
        String prompt = ask("Cách nấu món này thế nào?", recipe(false));

        assertThat(prompt).contains("nguyên liệu: Ức gà 200 g").contains("các bước: Ướp gà 10 phút / Áp chảo 7 phút mỗi mặt")
                .contains("(công thức từ kho tài liệu)");
    }

    @Test
    void tellsAiThatMissingRecipeMeansItShouldWriteOne() {
        String prompt = ask("Cách nấu món này thế nào?", new MealRecipeView(false, "Trứng chiên", null, null, null,
                "", List.of(), List.of(), List.of(), false));

        assertThat(prompt).contains("chưa có công thức trong kho tài liệu")
                .contains("TỰ đề xuất công thức đầy đủ")
                .doesNotContain("(công thức từ kho tài liệu)");
    }

    @Test
    void marksAiWrittenRecipeAsGenerated() {
        String prompt = ask("Món này nấu bao lâu?", recipe(true));

        assertThat(prompt).contains("(công thức do AI soạn, không có trong kho tài liệu)");
    }

    @Test
    void doesNotCallAiForShortAcknowledgements() {
        when(geminiClient.isConfigured()).thenReturn(true);

        assertThat(service.askAboutMeal("ok", "Ngày 1, bữa LUNCH", List.of(), null, null))
                .startsWith("Dạ. Bạn muốn hỏi thêm gì");
        verify(geminiClient, never()).generateJson(any(), any(), any(GeminiClient.Options.class));
    }

    @Test
    void detectsAcknowledgementsButNotRealQuestions() {
        assertThat(NutritionRoadmapAiService.isAcknowledgement("ok")).isTrue();
        assertThat(NutritionRoadmapAiService.isAcknowledgement("Ok bạn nhé")).isTrue();
        assertThat(NutritionRoadmapAiService.isAcknowledgement("cảm ơn nhiều")).isTrue();
        assertThat(NutritionRoadmapAiService.isAcknowledgement("món này nấu bao lâu?")).isFalse();
        assertThat(NutritionRoadmapAiService.isAcknowledgement("ok, món này có dị ứng gì không?")).isFalse();
    }
}
