package health_assistant.module.posture.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.ai.service.GeminiException;
import health_assistant.module.media.service.CloudinaryUploadService;
import health_assistant.module.posture.dto.PostureImageAssessmentResponse;
import health_assistant.module.posture.repository.PostureReportRepository;
import org.mockito.ArgumentCaptor;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class PostureImageAssessmentTest {

    private final PostureReportRepository repository = mock(PostureReportRepository.class);
    private final GeminiClient gemini = mock(GeminiClient.class);
    private final CloudinaryUploadService validator = mock(CloudinaryUploadService.class);
    private final PostureAssessmentService service = new PostureAssessmentService(repository, new ObjectMapper(), gemini, validator);

    private MockMultipartFile image() {
        return new MockMultipartFile("file", "posture.jpg", "image/jpeg", new byte[]{1, 2, 3});
    }

    @Test
    void returnsMeasurementsAndConditionFromAiImageResult() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.generateJson(anyString(), any(), eq("image/jpeg"), anyString(), any())).thenReturn("""
                {"reliable":true,"shoulderImbalanceDegrees":4.2,"pelvicTiltDegrees":6.1,
                 "forwardHeadDegrees":14.5,"overallCondition":"Vai hơi lệch, chậu nghiêng nhẹ.",
                 "observedIssues":["Vai phải cao hơn"],"recommendations":["Giãn cơ ngực"]}
                """);

        PostureImageAssessmentResponse response = service.assessImage(image(), "FRONT");

        assertThat(response.reliable()).isTrue();
        assertThat(response.view()).isEqualTo("FRONT");
        assertThat(response.shoulderImbalanceDegrees()).isEqualTo(4.2);
        assertThat(response.pelvicTiltDegrees()).isEqualTo(6.1);
        assertThat(response.forwardHeadDegrees()).isEqualTo(14.5);
        assertThat(response.overallCondition()).contains("chậu nghiêng");
        assertThat(response.observedIssues()).containsExactly("Vai phải cao hơn");
        assertThat(response.recommendations()).containsExactly("Giãn cơ ngực");
    }

    @Test
    void keepsConditionButDropsMeasurementsWhenImageIsUnreliable() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.generateJson(anyString(), any(), anyString(), anyString(), any())).thenReturn("""
                {"reliable":false,"shoulderImbalanceDegrees":10,"pelvicTiltDegrees":10,
                 "forwardHeadDegrees":20,"overallCondition":"Ảnh quá mờ để đánh giá.",
                 "observedIssues":["Ảnh mờ"],"recommendations":["Chụp lại nơi đủ sáng"]}
                """);

        PostureImageAssessmentResponse response = service.assessImage(image(), "SIDE");

        assertThat(response.reliable()).isFalse();
        assertThat(response.view()).isEqualTo("SIDE");
        assertThat(response.shoulderImbalanceDegrees()).isNull();
        assertThat(response.pelvicTiltDegrees()).isNull();
        assertThat(response.forwardHeadDegrees()).isNull();
        assertThat(response.overallCondition()).isEqualTo("Ảnh quá mờ để đánh giá.");
    }

    @Test
    void ignoresOutOfRangeAngles() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.generateJson(anyString(), any(), anyString(), anyString(), any())).thenReturn("""
                {"reliable":true,"shoulderImbalanceDegrees":140,"pelvicTiltDegrees":5,
                 "forwardHeadDegrees":-3,"overallCondition":"Đánh giá tổng quát.",
                 "observedIssues":[],"recommendations":[]}
                """);

        PostureImageAssessmentResponse response = service.assessImage(image(), "FRONT");

        assertThat(response.shoulderImbalanceDegrees()).isNull();
        assertThat(response.pelvicTiltDegrees()).isEqualTo(5);
        assertThat(response.forwardHeadDegrees()).isNull();
    }

    @Test
    void reportsTimeoutAsRetryableMessage() {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.generateJson(anyString(), any(), anyString(), anyString(), any()))
                .thenThrow(new GeminiException(GeminiException.Kind.TIMEOUT, "Gemini request timed out."));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.assessImage(image(), "FRONT"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("quá lâu");
    }

    @Test
    void usesDedicatedVisionOptionsWith50sTimeoutAndOneRetry() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.generateJson(anyString(), any(), eq("image/jpeg"), anyString(), any())).thenReturn("""
                {"reliable":true,"shoulderImbalanceDegrees":0,"pelvicTiltDegrees":0,
                 "forwardHeadDegrees":0,"overallCondition":"Ước lượng hình thể ổn định.",
                 "observedIssues":[],"recommendations":[]}
                """);

        service.assessImage(image(), "FRONT");

        ArgumentCaptor<GeminiClient.Options> options = ArgumentCaptor.forClass(GeminiClient.Options.class);
        verify(gemini).generateJson(anyString(), any(), eq("image/jpeg"), anyString(), options.capture());
        assertThat(options.getValue().timeout()).isEqualTo(java.time.Duration.ofSeconds(50));
        assertThat(options.getValue().retries()).isEqualTo(1);
        assertThat(options.getValue().maxOutputTokens()).isEqualTo(2048);
    }

    @Test
    void promptAlwaysRequiresReliableWhenAnyPartOfBodyIsVisible() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.generateJson(anyString(), any(), anyString(), anyString(), any())).thenReturn("""
                {"reliable":true,"shoulderImbalanceDegrees":0,"pelvicTiltDegrees":0,
                 "forwardHeadDegrees":0,"overallCondition":"Thấy nửa thân trên, vai cân đối.",
                 "observedIssues":[],"recommendations":[]}
                """);

        service.assessImage(image(), "FRONT");

        ArgumentCaptor<String> prompt = ArgumentCaptor.forClass(String.class);
        verify(gemini).generateJson(prompt.capture(), any(), anyString(), anyString(), any());
        assertThat(prompt.getValue()).contains("LUÔN LUÔN đặt reliable = true")
                .contains("một phần cơ thể")
                .contains("Không bao giờ yêu cầu phải thấy toàn thân")
                .contains("đen kịt / trắng trơn / hỏng");
    }

    @Test
    void returnsFallbackReliableAssessmentWhenAiRespondsWithMalformedJson() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.generateJson(anyString(), any(), anyString(), anyString(), any()))
                .thenReturn("{\"reliable\":true, \"overallCondition\": \"Vai hơi lệch");

        PostureImageAssessmentResponse response = service.assessImage(image(), "SIDE");

        assertThat(response.reliable()).isTrue();
        assertThat(response.view()).isEqualTo("SIDE");
        assertThat(response.overallCondition()).isNotBlank();
        assertThat(response.recommendations()).isNotEmpty();
    }

    @Test
    void keepsGeminiTimeoutHandlingWithoutJsonFallback() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.generateJson(anyString(), any(), anyString(), anyString(), any()))
                .thenThrow(new GeminiException(GeminiException.Kind.INVALID_RESPONSE, "Gemini returned no valid content."));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.assessImage(image(), "FRONT"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Không thể phân tích ảnh tư thế");
    }
}
