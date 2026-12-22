package health_assistant.module.coach.dto;

/**
 * Nguồn tham khảo của một phương án lộ trình.
 * kind: INTERNAL_DOCUMENT (tài liệu nội bộ đã duyệt), DISEASE_CATALOG (hướng dẫn trong danh mục bệnh),
 * EXTERNAL (nguồn công khai bên ngoài do AI dẫn, chưa được bác sĩ xác nhận).
 * categoryCode: danh mục kho tri thức của tài liệu nội bộ (NUTRITION = Dinh dưỡng, EXERCISE = Tập luyện...), null nếu không rõ.
 * snippet: đoạn tóm tắt ngắn của nguồn Internet (null với tài liệu nội bộ – mở xem trước qua API).
 */
public record RoadmapReference(String kind, String title, String organization, String url, Long documentId, String diseaseCode, String snippet,
                               String categoryCode) {
    /** Nguồn ngoài: không có tài liệu nội bộ để xem trước. */
    public RoadmapReference(String kind, String title, String organization, String url) {
        this(kind, title, organization, url, null, null, null, null);
    }

    /** Nguồn nội bộ/danh mục bệnh: không có snippet vì nội dung lấy từ kho tri thức. */
    public RoadmapReference(String kind, String title, String organization, String url, Long documentId, String diseaseCode) {
        this(kind, title, organization, url, documentId, diseaseCode, null, null);
    }

    /** Nguồn Internet kèm đoạn tóm tắt nội dung AI đã dùng. */
    public RoadmapReference(String kind, String title, String organization, String url, Long documentId, String diseaseCode, String snippet) {
        this(kind, title, organization, url, documentId, diseaseCode, snippet, null);
    }

    public static final String INTERNAL_DOCUMENT = "INTERNAL_DOCUMENT";
    public static final String DISEASE_CATALOG = "DISEASE_CATALOG";
    public static final String EXTERNAL = "EXTERNAL";
}
