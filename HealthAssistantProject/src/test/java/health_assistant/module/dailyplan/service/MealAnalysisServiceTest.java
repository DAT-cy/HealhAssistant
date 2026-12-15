package health_assistant.module.dailyplan.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.knowledge.repository.KnowledgeChunkRepository;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class MealAnalysisServiceTest {
    private final GeminiClient gemini = mock(GeminiClient.class);
    private final KnowledgeChunkRepository chunks = mock(KnowledgeChunkRepository.class);
    private final MealAnalysisService service = new MealAnalysisService(gemini, chunks, new ObjectMapper());

    @Test
    void returnsGeneralAiSourceAndNoNutritionNumbersWhenNoKnowledgeOrEstimateExists() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(chunks.findApprovedNutritionChunks(anyString(), any(Pageable.class))).thenReturn(List.of());
        when(gemini.generateJson(anyString(), any(), eq("image/png"), anyString())).thenReturn("""
                {"fitStatus":"INSUFFICIENT_DATA","identifiedFoods":[],"summary":"Ảnh chưa đủ rõ.",
                 "positiveAspects":[],"concerns":["Không thể nhận diện món."],"suggestions":["Nhập tên món."],
                 "nutritionEstimate":{"available":false,"caloriesMin":0,"caloriesMax":0,"proteinMinG":0,"proteinMaxG":0,
                  "carbohydratesMinG":0,"carbohydratesMaxG":0,"fatMinG":0,"fatMaxG":0,"confidence":"LOW","uncertainty":"Không đủ dữ liệu."},
                 "confidence":"LOW","needsMoreInfo":true,"knowledgeSources":[]}
                """);

        var result = service.analyze(image(), context());

        assertThat(result.source()).isEqualTo("INSUFFICIENT_DATA");
        assertThat(result.knowledgeSources()).isEmpty();
        assertThat(result.nutritionEstimate().available()).isFalse();
        assertThat(result.nutritionEstimate().caloriesMin()).isNull();
        assertThat(result.needsMoreInfo()).isTrue();
    }

    @Test
    void mealRecommendationsCannotShowNumericTargetsWithoutCitedKnowledge() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(chunks.findApprovedNutritionChunks(anyString(), any(Pageable.class))).thenReturn(List.of());
        when(gemini.generateJson(anyString(), any())).thenReturn("""
                {"suggestedMeal":"Gợi ý cân bằng theo bữa.","nutritionTargetAvailable":true,"nutritionTarget":"500 kcal",
                 "prioritizeFoods":["Rau"],"limitFoods":[],"reasons":["Phù hợp lịch."],"limitationNote":"Ước tính chung.","knowledgeSources":[]}
                """);

        var result = service.recommend(context());

        assertThat(result.source()).isEqualTo("GENERAL_AI");
        assertThat(result.nutritionTargetAvailable()).isFalse();
        assertThat(result.nutritionTarget()).isEmpty();
    }

    @Test
    void diseaseLinkedNutritionDocumentIsRetrievedAndConditionsReachPrompt() throws Exception {
        var category = new health_assistant.module.knowledge.entity.KnowledgeCategory("NUTRITION", "Dinh dưỡng", 1);
        var linked = new health_assistant.module.knowledge.entity.KnowledgeDocument();
        linked.setTitle("Ăn nhạt cho người tăng huyết áp");
        linked.setDiseaseCode("HYPERTENSION");
        linked.setCategory(category);
        var other = new health_assistant.module.knowledge.entity.KnowledgeDocument();
        other.setTitle("Bữa sáng cân bằng");
        other.setCategory(category);
        var chunkLinked = new health_assistant.module.knowledge.entity.KnowledgeChunk();
        chunkLinked.setDocument(linked);
        chunkLinked.setContent("Giảm muối dưới 5 g mỗi ngày.");
        var chunkOther = new health_assistant.module.knowledge.entity.KnowledgeChunk();
        chunkOther.setDocument(other);
        chunkOther.setContent("Bữa sáng nên có đạm và rau.");
        when(gemini.isConfigured()).thenReturn(true);
        when(chunks.findApprovedNutritionChunks(anyString(), any(Pageable.class))).thenReturn(List.of(chunkOther, chunkLinked));
        when(gemini.generateJson(anyString(), any())).thenReturn("""
                {"suggestedMeal":"Cháo yến mạch, rau luộc.","nutritionTargetAvailable":false,"nutritionTarget":"",
                 "prioritizeFoods":["Rau"],"limitFoods":["Dưa muối"],"reasons":["Ít muối."],"limitationNote":"",
                 "knowledgeSources":["Ăn nhạt cho người tăng huyết áp"]}
                """);

        var context = new MealAnalysisService.MealContext("BREAKFAST", LocalDate.of(2026, 11, 26), "", "", "", "",
                "", "", "", "", List.of(), List.of("HYPERTENSION"), "Tăng huyết áp (lưu ý: ăn nhạt)");
        var result = service.recommend(context);

        var prompt = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(gemini).generateJson(prompt.capture(), any());
        assertThat(prompt.getValue()).contains("Ăn nhạt cho người tăng huyết áp").contains("Tăng huyết áp (lưu ý: ăn nhạt)");
        assertThat(result.source()).isEqualTo("KNOWLEDGE_BASE");
        assertThat(result.limitFoods()).contains("Dưa muối");
    }

    @Test
    void mealRecommendationIncludesHowToCookTheSuggestedDish() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(chunks.findApprovedNutritionChunks(anyString(), any(Pageable.class))).thenReturn(List.of());
        when(gemini.generateJson(anyString(), any())).thenReturn("""
                {"suggestedMeal":"Bánh mì nguyên cám, trứng luộc, rau.","nutritionTargetAvailable":false,"nutritionTarget":"",
                 "prioritizeFoods":["Trứng"],"limitFoods":[],"reasons":["Đủ đạm."],"limitationNote":"","knowledgeSources":[],
                 "recipe":{"available":true,"dishName":"Bánh mì nguyên cám kẹp trứng luộc","servings":1,"prepMinutes":5,"cookMinutes":10,
                   "cookingMethod":"luộc","ingredients":[{"name":"Trứng gà","amount":"2 quả","note":""},{"name":"Bánh mì nguyên cám","amount":"2 lát"}],
                   "steps":["Luộc trứng 9 phút.","Ngâm nước lạnh, bóc vỏ.","Kẹp cùng rau."],"healthyTips":["Không dùng bơ."]}}
                """);

        var result = service.recommend(context());

        assertThat(result.recipe().available()).isTrue();
        assertThat(result.recipe().ingredients()).extracting("name").containsExactly("Trứng gà", "Bánh mì nguyên cám");
        assertThat(result.recipe().steps()).hasSize(3);
        assertThat(result.recipe().cookMinutes()).isEqualTo(10);
    }

    @Test
    void missingOrBrokenRecipeDoesNotBreakTheRecommendation() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(chunks.findApprovedNutritionChunks(anyString(), any(Pageable.class))).thenReturn(List.of());
        when(gemini.generateJson(anyString(), any())).thenReturn("""
                {"suggestedMeal":"Cháo yến mạch.","nutritionTargetAvailable":false,"nutritionTarget":"",
                 "prioritizeFoods":[],"limitFoods":[],"reasons":[],"limitationNote":"","knowledgeSources":[],
                 "recipe":{"available":true,"dishName":"Cháo","ingredients":[],"steps":[],"healthyTips":[]}}
                """);

        var result = service.recommend(context());

        assertThat(result.suggestedMeal()).isEqualTo("Cháo yến mạch.");
        assertThat(result.recipe().available()).isFalse();
    }

    private MockMultipartFile image() throws Exception {
        BufferedImage source = new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ImageIO.write(source, "png", bytes);
        return new MockMultipartFile("file", "meal.png", "image/png", bytes.toByteArray());
    }

    private MealAnalysisService.MealContext context() {
        return new MealAnalysisService.MealContext("BREAKFAST", LocalDate.of(2026, 10, 27), "", "", "", "",
                "", "", "", "", List.of());
    }
}
