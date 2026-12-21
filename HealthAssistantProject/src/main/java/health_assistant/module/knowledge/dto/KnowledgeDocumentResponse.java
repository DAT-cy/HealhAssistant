package health_assistant.module.knowledge.dto;

import java.time.LocalDateTime;

public record KnowledgeDocumentResponse(
        Long id,
        String title,
        String description,
        String categoryCode,
        String categoryName,
        String documentType,
        String sourceOrganization,
        String sourceUrl,
        String licenseName,
        boolean rightsConfirmed,
        String status,
        String originalFilename,
        String detectedMime,
        long fileSizeBytes,
        String fileSha256,
        int chunkCount,
        String extractionWarning,
        String extractedText,
        Long createdBy,
        Long reviewedBy,
        String reviewNote,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        LocalDateTime reviewedAt,
        String diseaseCode,
        String diseaseName,
        /** Bộ môn áp dụng (sport_catalog.code) hoặc ALL = mọi bộ môn; null = tài liệu chung. */
        String sportCode,
        String sportName,
        /** false = đã ngừng sử dụng, AI bỏ qua nhưng tài liệu vẫn được giữ. */
        boolean active
) {}
