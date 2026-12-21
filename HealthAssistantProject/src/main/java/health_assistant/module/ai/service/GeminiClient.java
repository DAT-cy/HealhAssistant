package health_assistant.module.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import health_assistant.module.coach.config.GeminiProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;
import java.net.ConnectException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeoutException;

@Service
@Slf4j
public class GeminiClient {
    private final GeminiProperties properties;
    private final ObjectMapper objectMapper;
    private final WebClient webClient;
    /** true khi gọi qua proxy (vd. ShopAIKey) thay vì Google trực tiếp. */
    private final boolean usesProxy;

    public GeminiClient(GeminiProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        String configuredBaseUrl = properties.getBaseUrl();
        String baseUrl = configuredBaseUrl == null || configuredBaseUrl.isBlank()
                ? "https://generativelanguage.googleapis.com/v1beta"
                : configuredBaseUrl.replaceAll("/+$", "");
        this.usesProxy = !baseUrl.contains("generativelanguage.googleapis.com");
        // Ảnh/base64 có thể lớn hơn giới hạn mặc định 256KB của WebClient.
        this.webClient = WebClient.builder()
                .baseUrl(baseUrl + "/models")
                .codecs(configurer -> configurer.defaultCodecs().maxInMemorySize(16 * 1024 * 1024))
                .build();
        log.info("Gemini client: baseUrl={}, model={}, configured={}", baseUrl, properties.getModel(), isConfigured());
    }

    public boolean isConfigured() {
        return properties.getApiKey() != null && !properties.getApiKey().isBlank();
    }

    /**
     * Tuỳ chọn cho từng loại gọi AI.
     * maxOutputTokens: giới hạn độ dài trả lời (chat ngắn → nhỏ, tránh model lặp vô tận tới hết token).
     * timeout: null = dùng GEMINI_TIMEOUT. retries: số lần thử lại khi quá thời gian / lỗi 5xx của proxy.
     */
    public record Options(int maxOutputTokens, java.time.Duration timeout, int retries) {
        public static final Options DEFAULT = new Options(8192, null, 0);
        /** Chat: câu trả lời ngắn, chờ tối đa 40s, thử lại 1 lần. */
        public static final Options CHAT = new Options(1024, java.time.Duration.ofSeconds(40), 1);
        /**
         * Lộ trình: bình thường 2–10s, nhưng proxy thỉnh thoảng treo không trả gì.
         * Chờ tối đa 40s/lần, thử lại 1 lần → một lần gọi tối đa ~80s.
         * Tầng nào gọi lặp (vd. sinh lịch chi tiết) phải tự giới hạn tổng thời gian dưới mức chờ của app.
         */
        public static final Options ROADMAP = new Options(8192, java.time.Duration.ofSeconds(40), 1); // 8192: tránh JSON bị cắt giữa chừng
        /**
         * Ảnh tư thế: ảnh base64 lớn nên proxy xử lý lâu (đã gặp 45s), thỉnh thoảng treo hẳn.
         * Chờ 50s/lần, thử lại 1 lần – tổng dưới mức chờ 120s của app.
         */
        public static final Options VISION = new Options(2048, java.time.Duration.ofSeconds(50), 1);
    }

    public String generateJson(String prompt, JsonNode schema) {
        return generateJson(prompt, schema, null, null);
    }

    public String generateJson(String prompt, JsonNode schema, Options options) {
        return generateJson(prompt, schema, null, null, options);
    }

    public String generateJson(String prompt, JsonNode schema, String imageMimeType, String imageBase64) {
        return generateJson(prompt, schema, imageMimeType, imageBase64, Options.DEFAULT);
    }

    public String generateJson(String prompt, JsonNode schema, String imageMimeType, String imageBase64, Options options) {
        Options opts = options == null ? Options.DEFAULT : options;
        for (int attempt = 0; ; attempt++) {
            try {
                return generateOnce(prompt, schema, imageMimeType, imageBase64, opts);
            } catch (GeminiException exception) {
                boolean retryable = exception.getKind() == GeminiException.Kind.TIMEOUT
                        || exception.getKind() == GeminiException.Kind.SERVER
                        || exception.getKind() == GeminiException.Kind.NETWORK;
                if (!retryable || attempt >= opts.retries()) throw exception;
                log.warn("Gemini {} – thử lại lần {}", exception.getKind(), attempt + 1);
            }
        }
    }

    /** Một trang web do Google Search trả về (link thật, không do model tự viết). */
    public record WebSource(String title, String url) { }

    /** Kết quả tìm kiếm có grounding: câu tóm tắt + danh sách trang nguồn. */
    public record GroundedSearch(String text, List<WebSource> sources) {
        public static final GroundedSearch EMPTY = new GroundedSearch("", List.of());
    }

    /**
     * Gọi AI kèm công cụ Google Search (grounding) để tìm tài liệu công khai cho một chủ đề.
     * Trả về câu tóm tắt + các trang nguồn THẬT trong groundingMetadata (không lấy link model tự viết).
     */
    public GroundedSearch searchGrounding(String prompt, Options options) {
        Options opts = options == null ? Options.DEFAULT : options;
        for (int attempt = 0; ; attempt++) {
            try {
                return searchGroundingOnce(prompt, opts);
            } catch (GeminiException exception) {
                boolean retryable = exception.getKind() == GeminiException.Kind.TIMEOUT
                        || exception.getKind() == GeminiException.Kind.SERVER
                        || exception.getKind() == GeminiException.Kind.NETWORK;
                if (!retryable || attempt >= opts.retries()) throw exception;
                log.warn("Gemini search {} – thử lại lần {}", exception.getKind(), attempt + 1);
            }
        }
    }

    private GroundedSearch searchGroundingOnce(String prompt, Options opts) {
        if (!isConfigured()) throw new GeminiException(GeminiException.Kind.CONFIGURATION, "Gemini API is not configured.");

        ObjectNode body = objectMapper.createObjectNode();
        body.putArray("contents").addObject().putArray("parts").addObject().put("text", prompt);
        body.putArray("tools").addObject().putObject("google_search");
        ObjectNode generationConfig = body.putObject("generationConfig");
        generationConfig.put("temperature", 0.2);
        generationConfig.put("maxOutputTokens", opts.maxOutputTokens());
        String model = properties.getModel() == null ? "" : properties.getModel();
        if (model.startsWith("gemini-2.5-flash")) {
            generationConfig.putObject("thinkingConfig").put("thinkingBudget", 0);
        } else if (model.startsWith("gemini-3")) {
            generationConfig.putObject("thinkingConfig").put("thinkingLevel", "low");
        }

        long startedAt = System.currentTimeMillis();
        try {
            JsonNode response = webClient.post()
                    .uri("/{model}:generateContent?key={key}", properties.getModel(), properties.getApiKey())
                    .header("x-goog-api-key", properties.getApiKey())
                    .headers(headers -> { if (usesProxy) headers.setBearerAuth(properties.getApiKey()); })
                    .bodyValue(body)
                    .retrieve()
                    .bodyToMono(JsonNode.class)
                    .timeout(opts.timeout() == null ? properties.getTimeout() : opts.timeout())
                    .block();
            String content = contentOf(response);
            List<WebSource> sources = groundingSources(response);
            log.info("Gemini search grounding ok in {} ms ({} nguồn)", System.currentTimeMillis() - startedAt, sources.size());
            if (content == null && sources.isEmpty()) throw new GeminiException(GeminiException.Kind.INVALID_RESPONSE, "Gemini search returned no content.");
            return new GroundedSearch(content == null ? "" : content, sources);
        } catch (WebClientResponseException exception) {
            int status = exception.getStatusCode().value();
            String upstream = truncate(exception.getResponseBodyAsString());
            log.warn("Gemini search HTTP {}: {}", status, upstream);
            GeminiException.Kind kind = status == 401 || status == 403 ? GeminiException.Kind.AUTHENTICATION
                    : status == 429 ? GeminiException.Kind.QUOTA
                    : status >= 500 ? GeminiException.Kind.SERVER
                    : GeminiException.Kind.INVALID_RESPONSE;
            throw new GeminiException(kind, "Gemini search upstream HTTP " + status + ": " + upstream);
        } catch (GeminiException exception) {
            throw exception;
        } catch (Exception exception) {
            log.warn("Gemini search failed ({}: {})", exception.getClass().getSimpleName(), truncate(exception.getMessage()));
            Throwable cause = exception;
            while (cause != null && cause.getCause() != cause) {
                if (cause instanceof TimeoutException) throw new GeminiException(GeminiException.Kind.TIMEOUT, "Gemini search timed out.", exception);
                if (cause instanceof ConnectException) throw new GeminiException(GeminiException.Kind.NETWORK, "Gemini search network request failed.", exception);
                cause = cause.getCause();
            }
            throw new GeminiException(GeminiException.Kind.NETWORK, "Gemini search request failed.", exception);
        }
    }

    /** Trang nguồn thật từ groundingMetadata.groundingChunks[].web (bỏ trùng URL, tối đa 10). */
    public static List<WebSource> groundingSources(JsonNode response) {
        if (response == null) return List.of();
        java.util.LinkedHashMap<String, WebSource> unique = new java.util.LinkedHashMap<>();
        for (JsonNode candidate : response.path("candidates")) {
            for (JsonNode chunk : candidate.path("groundingMetadata").path("groundingChunks")) {
                JsonNode web = chunk.path("web");
                String uri = web.path("uri").asText("").trim();
                if (!uri.matches("(?i)https?://\\S{3,}") || uri.length() > 500) continue;
                String title = web.path("title").asText("").trim();
                unique.putIfAbsent(uri, new WebSource(title.isBlank() || title.length() > 200 ? host(uri) : title, uri));
                if (unique.size() == 10) return List.copyOf(unique.values());
            }
        }
        return List.copyOf(unique.values());
    }

    private static String host(String url) {
        try { String host = java.net.URI.create(url).getHost(); return host == null ? url : host; }
        catch (IllegalArgumentException exception) { return url; }
    }

    // ===== Embedding cho RAG ngữ nghĩa =====

    /** Embedding đã bật và có API key chưa. */
    public boolean isEmbeddingConfigured() {
        return properties.isEmbeddingEnabled() && isConfigured()
                && properties.getEmbeddingModel() != null && !properties.getEmbeddingModel().isBlank();
    }

    /** Model embedding đang cấu hình (đã trim; rỗng nếu chưa đặt). */
    public String embeddingModel() {
        String model = properties.getEmbeddingModel();
        return model == null ? "" : model.trim();
    }

    /** Vector embedding của một đoạn văn bản. */
    public double[] embed(String text) {
        List<double[]> vectors = embedAll(List.of(text == null ? "" : text));
        return vectors.isEmpty() ? new double[0] : vectors.get(0);
    }

    /**
     * Vector embedding cho nhiều đoạn văn bản (batchEmbedContents, chia lô nhỏ).
     * Chưa cấu hình model/key → GeminiException.CONFIGURATION để tầng trên tự bỏ qua.
     */
    public List<double[]> embedAll(List<String> texts) {
        if (texts == null || texts.isEmpty()) return List.of();
        if (!isEmbeddingConfigured()) {
            throw new GeminiException(GeminiException.Kind.CONFIGURATION, "Gemini embedding is not configured.");
        }
        List<double[]> result = new ArrayList<>(texts.size());
        int batchSize = 20; // giới hạn số request mỗi lần gọi của Gemini
        for (int start = 0; start < texts.size(); start += batchSize) {
            List<String> batch = texts.subList(start, Math.min(start + batchSize, texts.size()));
            result.addAll(embedBatch(batch));
        }
        return result;
    }

    private List<double[]> embedBatch(List<String> batch) {
        String model = properties.getEmbeddingModel().trim();
        // baseUrl đã kết thúc bằng /models → phần đường dẫn chỉ cần tên model, không có "models/" lặp lại.
        String pathModel = model.startsWith("models/") ? model.substring("models/".length()) : model;
        ObjectNode body = objectMapper.createObjectNode();
        var requests = body.putArray("requests");
        for (String text : batch) {
            ObjectNode request = requests.addObject();
            request.put("model", model.startsWith("models/") ? model : "models/" + model);
            request.putArray("content").addObject().putArray("parts").addObject()
                    .put("text", text == null || text.isBlank() ? " " : text);
        }
        int retries = Math.max(0, properties.getEmbeddingRetries());
        for (int attempt = 0; ; attempt++) {
            try {
                JsonNode response = webClient.post()
                        .uri("/{model}:batchEmbedContents?key={key}", pathModel, properties.getApiKey())
                        .header("x-goog-api-key", properties.getApiKey())
                        .headers(headers -> { if (usesProxy) headers.setBearerAuth(properties.getApiKey()); })
                        .bodyValue(body)
                        .retrieve()
                        .bodyToMono(JsonNode.class)
                        .timeout(properties.getEmbeddingTimeout() == null ? properties.getTimeout() : properties.getEmbeddingTimeout())
                        .block();
                List<double[]> vectors = embeddingsOf(response);
                if (vectors.size() != batch.size()) {
                    throw new GeminiException(GeminiException.Kind.INVALID_RESPONSE,
                            "Gemini embedding returned " + vectors.size() + " vectors for " + batch.size() + " inputs.");
                }
                return vectors;
            } catch (WebClientResponseException exception) {
                int status = exception.getStatusCode().value();
                String upstream = truncate(exception.getResponseBodyAsString());
                log.warn("Gemini embedding HTTP {}: {}", status, upstream);
                GeminiException.Kind kind = status == 401 || status == 403 ? GeminiException.Kind.AUTHENTICATION
                        : status == 429 ? GeminiException.Kind.QUOTA
                        : status >= 500 ? GeminiException.Kind.SERVER
                        : GeminiException.Kind.INVALID_RESPONSE;
                if (kind == GeminiException.Kind.SERVER && attempt < retries) continue;
                throw new GeminiException(kind, "Gemini embedding upstream HTTP " + status + ": " + upstream);
            } catch (GeminiException exception) {
                boolean retryable = exception.getKind() == GeminiException.Kind.TIMEOUT
                        || exception.getKind() == GeminiException.Kind.SERVER
                        || exception.getKind() == GeminiException.Kind.NETWORK;
                if (!retryable || attempt >= retries) throw exception;
                log.warn("Gemini embedding {} – thử lại lần {}", exception.getKind(), attempt + 1);
            } catch (Exception exception) {
                log.warn("Gemini embedding failed ({}: {})", exception.getClass().getSimpleName(), truncate(exception.getMessage()));
                Throwable cause = exception;
                while (cause != null && cause.getCause() != cause) {
                    if (cause instanceof TimeoutException) throw new GeminiException(GeminiException.Kind.TIMEOUT, "Gemini embedding timed out.", exception);
                    if (cause instanceof ConnectException) throw new GeminiException(GeminiException.Kind.NETWORK, "Gemini embedding network request failed.", exception);
                    cause = cause.getCause();
                }
                throw new GeminiException(GeminiException.Kind.NETWORK, "Gemini embedding request failed.", exception);
            }
        }
    }

    /** Đọc mảng embeddings[].values từ response của batchEmbedContents. */
    static List<double[]> embeddingsOf(JsonNode response) {
        if (response == null) return List.of();
        List<double[]> result = new ArrayList<>();
        for (JsonNode item : response.path("embeddings")) {
            JsonNode values = item.path("values");
            if (!values.isArray()) continue;
            double[] vector = new double[values.size()];
            for (int index = 0; index < values.size(); index++) vector[index] = values.get(index).asDouble(0);
            result.add(vector);
        }
        return result;
    }

    private String generateOnce(String prompt, JsonNode schema, String imageMimeType, String imageBase64, Options opts) {
        if (!isConfigured()) {
            throw new GeminiException(GeminiException.Kind.CONFIGURATION, "Gemini API is not configured.");
        }

        ObjectNode body = objectMapper.createObjectNode();
        var parts = body.putArray("contents").addObject().putArray("parts");
        parts.addObject().put("text", prompt);
        if (imageBase64 != null && imageMimeType != null) {
            parts.addObject().putObject("inlineData")
                    .put("mimeType", imageMimeType)
                    .put("data", imageBase64);
        }

        ObjectNode generationConfig = body.putObject("generationConfig");
        generationConfig.put("responseMimeType", "application/json");
        generationConfig.set("responseSchema", schema);
        generationConfig.put("temperature", 0.3);
        // Đủ chỗ cho JSON lộ trình dài; tắt "thinking" của 2.5-flash để không ăn mất token trả lời.
        generationConfig.put("maxOutputTokens", opts.maxOutputTokens());
        String model = properties.getModel() == null ? "" : properties.getModel();
        if (model.startsWith("gemini-2.5-flash")) {
            generationConfig.putObject("thinkingConfig").put("thinkingBudget", 0);
        } else if (model.startsWith("gemini-3")) {
            // Dòng 3.x "suy nghĩ" mặc định rất lâu → JSON dài dễ quá thời gian chờ. Giảm xuống mức thấp.
            generationConfig.putObject("thinkingConfig").put("thinkingLevel", "low");
        }

        long startedAt = System.currentTimeMillis();
        try {
            JsonNode response = webClient.post()
                    // ShopAIKey: .../models/{model}:generateContent?key=<API_KEY> (giữ thêm header cho Google gốc).
                    .uri("/{model}:generateContent?key={key}", properties.getModel(), properties.getApiKey())
                    .header("x-goog-api-key", properties.getApiKey())
                    // Proxy kiểu ShopAIKey xác thực bằng Bearer token; Google bỏ qua header này.
                    .headers(headers -> { if (usesProxy) headers.setBearerAuth(properties.getApiKey()); })
                    .bodyValue(body)
                    .retrieve()
                    .bodyToMono(JsonNode.class)
                    .timeout(opts.timeout() == null ? properties.getTimeout() : opts.timeout())
                    .block();

            String content = contentOf(response);
            if (content != null) {
                String finishReason = response.path("candidates").path(0).path("finishReason").asText(null);
                log.info("Gemini ok in {} ms (finishReason={}, {} ký tự)", System.currentTimeMillis() - startedAt,
                        finishReason, content.length());
                String json = extractJson(content);
                // JSON bị cắt giữa chừng (quá giới hạn token / proxy ngắt) → vá lại phần đang dở để vẫn dùng được.
                String repaired = repairIfInvalid(json, objectMapper);
                if (repaired != null) {
                    log.warn("Gemini JSON bị cắt (finishReason={}) – đã vá lại {} ký tự", finishReason, repaired.length());
                    return repaired;
                }
                return json;
            }
            String raw = response == null ? "null" : response.toString();
            log.warn("Gemini response had no usable text. finishReason={}, body={}",
                    response == null ? null : response.path("candidates").path(0).path("finishReason").asText(null), truncate(raw));
            throw new GeminiException(GeminiException.Kind.INVALID_RESPONSE, "Gemini returned no valid content: " + truncate(raw));
        } catch (WebClientResponseException exception) {
            int status = exception.getStatusCode().value();
            String upstream = truncate(exception.getResponseBodyAsString());
            log.warn("Gemini API returned HTTP {}: {}", status, upstream);
            GeminiException.Kind kind = status == 401 || status == 403
                    ? GeminiException.Kind.AUTHENTICATION
                    : status == 429 ? GeminiException.Kind.QUOTA
                    : status >= 500 ? GeminiException.Kind.SERVER
                    : GeminiException.Kind.INVALID_RESPONSE;
            // Không gắn exception gốc: message của nó chứa URL có ?key=.
            throw new GeminiException(kind, "Gemini upstream HTTP " + status + ": " + upstream);
        } catch (GeminiException exception) {
            throw exception;
        } catch (Exception exception) {
            log.warn("Gemini API request failed ({}: {})", exception.getClass().getSimpleName(), truncate(exception.getMessage()));
            Throwable cause = exception;
            while (cause != null && cause.getCause() != cause) {
                if (cause instanceof TimeoutException) {
                    throw new GeminiException(GeminiException.Kind.TIMEOUT, "Gemini request timed out.", exception);
                }
                if (cause instanceof ConnectException) {
                    throw new GeminiException(GeminiException.Kind.NETWORK, "Gemini network request failed.", exception);
                }
                cause = cause.getCause();
            }
            throw new GeminiException(GeminiException.Kind.NETWORK, "Gemini request failed.", exception);
        }
    }

    /**
     * Lấy nội dung trả lời từ response. Bỏ phần "thought". Một số model 3.x qua proxy lại trả kết quả
     * dưới dạng functionCall giả (vd. write_file với args.Content = JSON) thay vì text → lấy JSON từ args.
     */
    static String contentOf(JsonNode response) {
        if (response == null) return null;
        for (JsonNode candidate : response.path("candidates")) {
            for (JsonNode part : candidate.path("content").path("parts")) {
                if (part.path("thought").asBoolean(false)) continue;
                JsonNode text = part.get("text");
                if (text != null && text.isTextual() && !text.asText().isBlank()) return text.asText();
            }
        }
        for (JsonNode candidate : response.path("candidates")) {
            for (JsonNode part : candidate.path("content").path("parts")) {
                JsonNode args = part.path("functionCall").path("args");
                if (!args.isObject() || args.isEmpty()) continue;
                for (var it = args.fields(); it.hasNext(); ) {
                    JsonNode value = it.next().getValue();
                    if (value.isTextual()) {
                        String trimmed = value.asText().trim();
                        if (trimmed.startsWith("{") || trimmed.startsWith("[") || trimmed.startsWith("```")) return trimmed;
                    }
                }
                return args.toString(); // args chính là object kết quả
            }
        }
        return null;
    }

    /**
     * JSON hợp lệ thì trả null (không cần vá). JSON bị cắt giữa chừng thì đóng lại phần đang dở:
     * cắt bỏ giá trị cuối chưa hoàn chỉnh, bỏ dấu phẩy thừa và thêm đủ ngoặc/quote còn thiếu.
     */
    static String repairIfInvalid(String json, ObjectMapper mapper) {
        if (json == null || json.isBlank()) return null;
        if (isValidJson(json, mapper)) return null;
        String repaired = closeOpenJson(json, mapper);
        if (repaired == null || !isValidJson(repaired, mapper)) {
            log.warn("Không vá được JSON bị cắt ({} ký tự) – để tầng trên báo lỗi", json.length());
            return null;
        }
        return repaired;
    }

    private static boolean isValidJson(String json, ObjectMapper mapper) {
        try { mapper.readTree(json); return true; }
        catch (Exception exception) { return false; }
    }

    /**
     * Đóng JSON bị cắt: tìm mốc an toàn gần nhất (hết chuỗi/ngoặc/dấu phẩy, hoặc cuối chuỗi đang dở được đóng lại)
     * rồi thêm các ký tự đóng còn thiếu. Mốc cuối không hợp lệ thì lùi về mốc trước để bỏ phần tử đang dở.
     */
    static String closeOpenJson(String raw, ObjectMapper mapper) {
        if (raw == null || raw.isBlank()) return null;
        // Mỗi mốc an toàn: vị trí cắt, các ký tự đóng cần thêm, và có phải đang giữa chuỗi (phải thêm dấu ") không.
        record Boundary(int end, List<Character> closers, boolean closeQuote) { }
        List<Boundary> boundaries = new ArrayList<>();
        java.util.Deque<Character> stack = new java.util.ArrayDeque<>();
        boolean inString = false;
        boolean escaped = false;
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (inString) {
                if (escaped) escaped = false;
                else if (c == '\\') escaped = true;
                else if (c == '"') { inString = false; boundaries.add(new Boundary(i + 1, List.copyOf(stack), false)); }
                continue;
            }
            if (c == '"') { inString = true; continue; }
            if (c == '{' || c == '[') { stack.push(c == '{' ? '}' : ']'); continue; }
            if (c == '}' || c == ']') {
                if (!stack.isEmpty() && stack.peek() == c) stack.pop();
                boundaries.add(new Boundary(i + 1, List.copyOf(stack), false));
                continue;
            }
            if (c == ',') boundaries.add(new Boundary(i, List.copyOf(stack), false));
        }
        // Chuỗi cuối bị cắt giữa chừng: vẫn giữ nội dung đang có, đóng quote lại (mốc gần nhất).
        if (inString && !escaped) boundaries.add(new Boundary(raw.length(), List.copyOf(stack), true));
        for (int index = boundaries.size() - 1; index >= 0; index--) {
            Boundary boundary = boundaries.get(index);
            StringBuilder candidate = new StringBuilder(raw.substring(0, boundary.end()).stripTrailing());
            if (boundary.closeQuote()) candidate.append('"');
            // Dấu phẩy/hai chấm thừa ở cuối (phần tử chưa có giá trị) bị bỏ.
            while (candidate.length() > 0 && (candidate.charAt(candidate.length() - 1) == ',' || candidate.charAt(candidate.length() - 1) == ':')) {
                candidate.setLength(candidate.length() - 1);
                String trimmed = candidate.toString().stripTrailing();
                candidate.setLength(trimmed.length());
            }
            for (Character closer : boundary.closers()) candidate.append(closer);
            String result = candidate.toString();
            if (isValidJson(result, mapper)) return result;
        }
        return null;
    }

    /** Cắt ngắn nội dung để log, không bao giờ in API key. */
    private String truncate(String value) {
        if (value == null) return "";
        String safe = properties.getApiKey() == null || properties.getApiKey().isBlank() ? value : value.replace(properties.getApiKey(), "***");
        return safe.length() > 800 ? safe.substring(0, 800) + "…" : safe;
    }

    /**
     * Lấy phần JSON từ câu trả lời của model. Một số proxy (vd. ShopAIKey) bỏ qua responseMimeType
     * và bọc JSON trong ```json ... ``` hoặc thêm chữ trước/sau. Không đụng tới nội dung nếu đã là JSON.
     */
    static String extractJson(String raw) {
        if (raw == null) return null;
        String value = raw.trim();
        if (value.startsWith("```")) {
            int firstNewline = value.indexOf('\n');
            value = firstNewline >= 0 ? value.substring(firstNewline + 1) : value.substring(3);
            int fence = value.lastIndexOf("```");
            if (fence >= 0) value = value.substring(0, fence);
            value = value.trim();
        }
        if (value.startsWith("{") || value.startsWith("[")) return value;
        int objectStart = value.indexOf('{');
        int arrayStart = value.indexOf('[');
        int start = objectStart < 0 ? arrayStart : arrayStart < 0 ? objectStart : Math.min(objectStart, arrayStart);
        if (start < 0) return value;
        char close = value.charAt(start) == '{' ? '}' : ']';
        int end = value.lastIndexOf(close);
        return end > start ? value.substring(start, end + 1) : value.substring(start);
    }
}
