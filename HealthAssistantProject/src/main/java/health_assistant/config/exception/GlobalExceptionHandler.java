package health_assistant.config.exception;

import health_assistant.config.response.CommonException;
import health_assistant.config.response.DefaultRes;
import health_assistant.config.response.ErrorCode;
import health_assistant.module.coach.service.CoachChatRateLimitException;
import health_assistant.module.coach.service.WaitForDoctorException;
import health_assistant.module.users.service.OtpEmailDeliveryException;
import health_assistant.module.users.service.OtpRateLimitException;
import health_assistant.module.ai.service.GeminiException;
import jakarta.persistence.EntityNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MissingServletRequestParameterException;

import java.security.SignatureException;
import java.util.HashMap;
import java.util.Map;


@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    /** Bật (APP_DEBUG_ERRORS=true) để trả kèm chi tiết lỗi kỹ thuật cho app khi dev. Production để false. */
    @org.springframework.beans.factory.annotation.Value("${app.debug-errors:false}")
    private boolean debugErrors;

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<DefaultRes<Map<String, String>>> handleValidationExceptions(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new HashMap<>();
        ex.getBindingResult().getAllErrors()
                .forEach(c -> errors.put(((FieldError) c).getField(), c.getDefaultMessage()));
        return ResponseEntity.badRequest().body(DefaultRes.<Map<String, String>>builder()
                .statusCode(ErrorCode.BAD_REQUEST.getStatus())
                .responseCode(ErrorCode.BAD_REQUEST.getErrorCode())
                .responseMessage("Dữ liệu không hợp lệ")
                .data(errors).build());
    }

    @ExceptionHandler({MethodArgumentTypeMismatchException.class, MissingServletRequestParameterException.class})
    public ResponseEntity<DefaultRes<Map<String, String>>> handleInvalidRequestParameter(Exception ex) {
        Map<String, String> errors = new HashMap<>();
        errors.put("message", "Tham số yêu cầu bị thiếu hoặc không đúng định dạng.");
        return ResponseEntity.badRequest().body(DefaultRes.<Map<String, String>>builder()
                .statusCode(ErrorCode.BAD_REQUEST.getStatus())
                .responseCode(ErrorCode.BAD_REQUEST.getErrorCode())
                .responseMessage("Tham số yêu cầu bị thiếu hoặc không đúng định dạng.")
                .data(errors).build());
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<DefaultRes<Map<String, String>>> handleFeatureAccessDenied(AccessDeniedException ex) {
        Map<String, String> errors = new HashMap<>();
        errors.put("message", ex.getMessage());
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(DefaultRes.<Map<String, String>>builder()
                .statusCode(ErrorCode.FORBIDDEN_ERROR.getStatus())
                .responseCode(ErrorCode.FORBIDDEN_ERROR.getErrorCode())
                .responseMessage(ex.getMessage())
                .data(errors).build());
    }

    @ExceptionHandler(CoachChatRateLimitException.class)
    public ResponseEntity<DefaultRes<Map<String, String>>> handleCoachChatRateLimit(CoachChatRateLimitException ex) {
        Map<String, String> errors = new HashMap<>();
        errors.put("message", ex.getMessage());
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(DefaultRes.<Map<String, String>>builder()
                .statusCode(HttpStatus.TOO_MANY_REQUESTS.value()).responseMessage(ex.getMessage()).data(errors).build());
    }

    @ExceptionHandler(OtpRateLimitException.class)
    public ResponseEntity<DefaultRes<Map<String, String>>> handleOtpRateLimit(OtpRateLimitException ex) {
        Map<String, String> errors = new HashMap<>(); errors.put("message", ex.getMessage());
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(DefaultRes.<Map<String, String>>builder()
                .statusCode(HttpStatus.TOO_MANY_REQUESTS.value()).responseMessage(ex.getMessage()).data(errors).build());
    }

    @ExceptionHandler(OtpEmailDeliveryException.class)
    public ResponseEntity<DefaultRes<Map<String, String>>> handleOtpMailFailure(OtpEmailDeliveryException ex) {
        Map<String, String> errors = new HashMap<>(); errors.put("message", ex.getMessage());
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(DefaultRes.<Map<String, String>>builder()
                .statusCode(HttpStatus.SERVICE_UNAVAILABLE.value()).responseMessage(ex.getMessage()).data(errors).build());
    }

    @ExceptionHandler(GeminiException.class)
    public ResponseEntity<DefaultRes<Map<String, String>>> handleGeminiFailure(GeminiException ex) {
        Map<String, String> errors = new HashMap<>();
        String message = friendlyGeminiMessage(ex.getKind());
        errors.put("message", message);
        String detail = rootCauseChain(ex);
        log.warn("AI request failed [{}]: {}", ex.getKind(), detail);
        if (debugErrors) errors.put("detail", detail);
        String code = switch (ex.getKind()) {
            case CONFIGURATION -> "AI-ERR-CONFIG";
            case AUTHENTICATION -> "AI-ERR-AUTH";
            case QUOTA -> "AI-ERR-QUOTA";
            case TIMEOUT -> "AI-ERR-TIMEOUT";
            case NETWORK -> "AI-ERR-NETWORK";
            case INVALID_RESPONSE -> "AI-ERR-RESPONSE";
            case SERVER -> "AI-ERR-SERVER";
        };
        int status = ex.getKind() == GeminiException.Kind.INVALID_RESPONSE
                ? HttpStatus.BAD_GATEWAY.value() : HttpStatus.SERVICE_UNAVAILABLE.value();
        return ResponseEntity.status(status).body(DefaultRes.<Map<String, String>>builder()
                .statusCode(status).responseCode(code).responseMessage(message).data(errors).build());
    }

    /** Chuỗi message của exception và các nguyên nhân, cắt ngắn để log / trả về khi debug. */
    static String rootCauseChain(Throwable ex) {
        StringBuilder out = new StringBuilder();
        java.util.Set<Throwable> seen = java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<>());
        for (Throwable t = ex; t != null && seen.add(t); t = t.getCause()) {
            if (out.length() > 0) out.append(" <- ");
            out.append(t.getClass().getSimpleName());
            if (t.getMessage() != null) out.append(": ").append(t.getMessage());
        }
        // Che API key nếu URL dạng ...?key=xxx lọt vào message.
        String masked = out.toString().replaceAll("([?&]key=)[^&\\s\"']+", "$1***");
        return masked.length() > 1500 ? masked.substring(0, 1500) + "…" : masked;
    }

    private String friendlyGeminiMessage(GeminiException.Kind kind) {
        return switch (kind) {
            case CONFIGURATION -> "Hệ thống AI chưa được cấu hình. Vui lòng liên hệ quản trị viên.";
            case AUTHENTICATION -> "Không thể xác thực dịch vụ AI. Vui lòng thử lại sau.";
            case QUOTA -> "Dịch vụ AI đã vượt giới hạn sử dụng. Vui lòng thử lại sau.";
            case TIMEOUT -> "AI xử lý quá thời gian cho phép. Vui lòng thử lại.";
            case NETWORK -> "Không thể kết nối đến dịch vụ AI. Kiểm tra kết nối Internet.";
            case INVALID_RESPONSE -> "Không thể xử lý kết quả AI. Vui lòng thử lại.";
            case SERVER -> "Dịch vụ AI hiện không khả dụng. Vui lòng thử lại sau.";
        };
    }

    @ExceptionHandler(value = {IllegalArgumentException.class, IllegalStateException.class})
    public ResponseEntity<DefaultRes<Map<String, String>>> handleConflict(RuntimeException ex, WebRequest request) {
        Map<String, String> errors = new HashMap<>();
        errors.put("message", ex.getMessage());
        return ResponseEntity.badRequest().body(DefaultRes.<Map<String, String>>builder()
                .statusCode(ErrorCode.BAD_REQUEST.getStatus())
                .responseCode(ErrorCode.BAD_REQUEST.getErrorCode())
                .responseMessage(ex.getMessage() == null ? "Dữ liệu không hợp lệ" : ex.getMessage())
                .data(errors).build());
    }

    @ExceptionHandler(WaitForDoctorException.class)
    public ResponseEntity<DefaultRes<Map<String, String>>> handleWaitForDoctor(WaitForDoctorException ex) {
        Map<String, String> errors = new HashMap<>();
        errors.put("message", ex.getMessage());
        if (ex.getReviewRequestId() != null) errors.put("reviewRequestId", String.valueOf(ex.getReviewRequestId()));
        // Lý do chi tiết để app giải thích vì sao chờ bác sĩ và chỉ đường thoát.
        if (ex.getDiseaseCodes() != null && !ex.getDiseaseCodes().isBlank()) errors.put("diseaseCodes", ex.getDiseaseCodes());
        if (ex.getRiskSummary() != null && !ex.getRiskSummary().isBlank()) errors.put("riskSummary", ex.getRiskSummary());
        if (ex.getPolicyVersion() != null && !ex.getPolicyVersion().isBlank()) errors.put("policyVersion", ex.getPolicyVersion());
        // 409: phương án đã gửi bác sĩ, app hiện thông báo chờ thay vì lỗi.
        return ResponseEntity.status(HttpStatus.CONFLICT).body(DefaultRes.<Map<String, String>>builder()
                .statusCode(HttpStatus.CONFLICT.value())
                .responseCode("ROADMAP_WAIT_DOCTOR")
                .responseMessage(ex.getMessage())
                .data(errors).build());
    }

    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<DefaultRes<Object>> handleEntityNotFoundException(EntityNotFoundException ex) {
        DefaultRes<Object> response = new DefaultRes<>(ErrorCode.ENTITY_NOT_FOUND.getStatus(), ex.getMessage());
        return new ResponseEntity<>(response, HttpStatus.NOT_FOUND);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<DefaultRes<Object>> handleGlobalException(Exception ex) {
        DefaultRes<Object> response = new DefaultRes<>(ErrorCode.INTER_SERVER_ERROR.getStatus(), ex.getMessage());
        log.error(String.valueOf(ex.getCause()));
        return new ResponseEntity<>(response, HttpStatus.INTERNAL_SERVER_ERROR);
    }

    @ExceptionHandler(SignatureException.class)
    public ResponseEntity<DefaultRes<Object>> handleSignatureException(SignatureException ex) {
        DefaultRes<Object> response = new DefaultRes<>(ErrorCode.JWT_INVALID.getStatus(), ErrorCode.JWT_INVALID.getMessage());
        return new ResponseEntity<>(response, HttpStatus.UNAUTHORIZED);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<DefaultRes<Object>> handleNoResourceFoundException(NoResourceFoundException ex) {
        DefaultRes<Object> response = new DefaultRes<>(ErrorCode.API_NOT_FOUND.getStatus(), ErrorCode.API_NOT_FOUND.getMessage());
        return new ResponseEntity<>(response, HttpStatus.NOT_FOUND);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<DefaultRes<Object>> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
                .body(new DefaultRes<>(HttpStatus.METHOD_NOT_ALLOWED.value(), ex.getMessage()));
    }

    @ExceptionHandler(CommonException.class)
    public ResponseEntity<DefaultRes<Object>> handleEmailDuplicateException(CommonException ex) {
        DefaultRes<Object> response = new DefaultRes<>(ex.getErrorCode());
        log.error(String.valueOf(ex.getCause()));
        return new ResponseEntity<>(response, HttpStatus.valueOf(ex.getErrorCode().getStatus()));
    }

}
