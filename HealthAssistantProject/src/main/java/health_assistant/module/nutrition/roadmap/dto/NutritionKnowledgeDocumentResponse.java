package health_assistant.module.nutrition.roadmap.dto;

/** Tài liệu Dinh dưỡng đã duyệt mà User có thể chọn làm căn cứ tạo lộ trình (UC-NR-02). diseaseCode = null là tài liệu chung. */
public record NutritionKnowledgeDocumentResponse(Long id, String title, String description,
                                                 String documentType, String sourceOrganization,
                                                 String sourceUrl, String diseaseCode, int chunkCount) {
    public static NutritionKnowledgeDocumentResponse from(health_assistant.module.knowledge.entity.KnowledgeDocument document) {
        return new NutritionKnowledgeDocumentResponse(document.getId(), document.getTitle(), document.getDescription(),
                document.getDocumentType(), document.getSourceOrganization(), document.getSourceUrl(),
                document.getDiseaseCode(), document.getChunkCount());
    }
}
