package health_assistant.module.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class GeminiClientTest {
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void validJsonIsLeftUntouched() {
        String json = "{\"title\":\"Lộ trình\",\"weeklyPlan\":[\"Tuần 1\"]}";

        assertThat(GeminiClient.repairIfInvalid(json, mapper)).isNull();
    }

    @Test
    void truncatedStringIsClosedAndMissingBracketsAreAdded() throws Exception {
        String truncated = "{\n  \"title\": \"Lộ trình 1 tuần\",\n  \"overview\": \"Tập đều\",\n  \"weeklyPlan\": [\n    \"Tuần 1: Thực hiện đều đặn các buổi chạy bộ buổi";

        String repaired = GeminiClient.repairIfInvalid(truncated, mapper);

        assertThat(repaired).isNotNull();
        assertThat(mapper.readTree(repaired).path("title").asText()).isEqualTo("Lộ trình 1 tuần");
        assertThat(mapper.readTree(repaired).path("weeklyPlan").get(0).asText()).startsWith("Tuần 1: Thực hiện đều đặn");
    }

    @Test
    void truncatedAfterCommaDropsTheIncompleteElement() throws Exception {
        String truncated = "{\"title\":\"Lộ trình\",\"weeklyPlan\":[\"Tuần 1 xong\",\"Tuần 2 dở";

        String repaired = GeminiClient.repairIfInvalid(truncated, mapper);

        assertThat(repaired).isNotNull();
        assertThat(mapper.readTree(repaired).path("weeklyPlan")).hasSize(2);
    }

    @Test
    void unrepairableContentReturnsNull() {
        assertThat(GeminiClient.repairIfInvalid("không phải json", mapper)).isNull();
    }
}
