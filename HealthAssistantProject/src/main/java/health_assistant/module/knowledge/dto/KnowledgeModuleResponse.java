package health_assistant.module.knowledge.dto;

/** Một module có kho tài liệu RAG riêng và số tài liệu đã duyệt hiện có. */
public record KnowledgeModuleResponse(
        String code,
        String name,
        String description,
        long approvedDocuments
) {}
