package health_assistant.module.knowledge.dto;

/** Danh mục tài liệu; module quyết định kho RAG nào được dùng tài liệu này (null = dùng chung). */
public record KnowledgeCategoryResponse(
        Long id,
        String code,
        String name,
        String module
) {}
