package health_assistant.module.coach.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

@Configuration
@ConfigurationProperties(prefix = "gemini")
public class GeminiProperties {
    private String apiKey;
    private String baseUrl = "https://generativelanguage.googleapis.com/v1beta";
    private String model = "gemini-3.5-flash-lite";
    private Duration timeout = Duration.ofSeconds(30);

    /** Model embedding cho RAG ngữ nghĩa (khác model sinh văn bản). */
    private String embeddingModel = "text-embedding-004";
    /** Bật/tắt tạo + tìm kiếm embedding; tắt thì RAG quay về lọc theo bộ môn. */
    private boolean embeddingEnabled = true;
    /** Chờ tối đa mỗi lần gọi embedding (ngắn hơn model sinh văn bản). */
    private Duration embeddingTimeout = Duration.ofSeconds(15);
    /** Số lần thử lại khi gọi embedding bị quá thời gian / lỗi 5xx. */
    private int embeddingRetries = 1;

    public String getApiKey() { return apiKey; }
    public void setApiKey(String apiKey) { this.apiKey = apiKey; }
    public String getBaseUrl() { return baseUrl; }
    public void setBaseUrl(String baseUrl) { this.baseUrl = baseUrl; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public Duration getTimeout() { return timeout; }
    public void setTimeout(Duration timeout) { this.timeout = timeout; }
    public String getEmbeddingModel() { return embeddingModel; }
    public void setEmbeddingModel(String embeddingModel) { this.embeddingModel = embeddingModel; }
    public boolean isEmbeddingEnabled() { return embeddingEnabled; }
    public void setEmbeddingEnabled(boolean embeddingEnabled) { this.embeddingEnabled = embeddingEnabled; }
    public Duration getEmbeddingTimeout() { return embeddingTimeout; }
    public void setEmbeddingTimeout(Duration embeddingTimeout) { this.embeddingTimeout = embeddingTimeout; }
    public int getEmbeddingRetries() { return embeddingRetries; }
    public void setEmbeddingRetries(int embeddingRetries) { this.embeddingRetries = embeddingRetries; }
}
