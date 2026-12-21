package health_assistant.module.knowledge.service;

import health_assistant.module.knowledge.dto.KnowledgeAuditResponse;
import health_assistant.module.knowledge.dto.KnowledgeCategoryResponse;
import health_assistant.module.knowledge.dto.KnowledgeDocumentResponse;
import health_assistant.module.knowledge.dto.KnowledgeModuleResponse;
import health_assistant.module.knowledge.dto.KnowledgeStatsResponse;
import health_assistant.module.knowledge.entity.KnowledgeAuditLog;
import health_assistant.module.knowledge.entity.KnowledgeCategory;
import health_assistant.module.knowledge.entity.KnowledgeChunk;
import health_assistant.module.knowledge.entity.KnowledgeDocument;
import health_assistant.module.knowledge.entity.KnowledgeModule;
import health_assistant.module.knowledge.repository.KnowledgeAuditLogRepository;
import health_assistant.module.knowledge.repository.KnowledgeCategoryRepository;
import health_assistant.module.knowledge.repository.KnowledgeChunkRepository;
import health_assistant.module.knowledge.repository.KnowledgeDocumentRepository;
import health_assistant.module.doctor.entity.Disease;
import health_assistant.module.doctor.repository.DiseaseRepository;
import health_assistant.module.workout.service.SportCatalogService;
import health_assistant.utils.SecurityUtils;
import jakarta.annotation.PostConstruct;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.tika.Tika;
import org.apache.tika.exception.TikaException;
import org.apache.tika.metadata.Metadata;
import org.apache.tika.parser.ParseContext;
import org.apache.tika.parser.AutoDetectParser;
import org.apache.tika.sax.BodyContentHandler;
import org.xml.sax.SAXException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class KnowledgeBaseService {
    private static final long MAX_FILE_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("pdf", "docx", "txt", "md", "csv", "xlsx");
    private static final int MAX_EXTRACTED_CHARACTERS = 1_000_000;
    private static final int CHUNK_SIZE = 1200;
    private static final int CHUNK_OVERLAP = 150;

    private final KnowledgeCategoryRepository categoryRepository;
    private final KnowledgeDocumentRepository documentRepository;
    private final KnowledgeChunkRepository chunkRepository;
    private final KnowledgeAuditLogRepository auditRepository;
    private final DiseaseRepository diseaseRepository;
    private final SportCatalogService sportCatalogService;
    private final Tika tika = new Tika();

    /**
     * Tạo/cập nhật embedding cho RAG; null khi chưa cấu hình (unit test cũ không truyền vào).
     * Mọi lỗi embedding chỉ ghi log – không làm hỏng thao tác duyệt/nhập/xoá tài liệu.
     */
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private KnowledgeEmbeddingService embeddingService;

    @Value("${spring.knowledge-base.storage-dir:./data/knowledge-base}")
    private String storageDirectory;

    private static final List<KnowledgeCategory> DEFAULT_CATEGORIES = List.of(
            new KnowledgeCategory("NUTRITION", "Dinh dưỡng", 1, KnowledgeModule.NUTRITION.name()),
            new KnowledgeCategory("FOOD", "Thực phẩm", 2, KnowledgeModule.NUTRITION.name()),
            new KnowledgeCategory("EXERCISE", "Bài tập", 3, KnowledgeModule.TRAINING.name()),
            new KnowledgeCategory("PLANNING", "Lập kế hoạch", 4, KnowledgeModule.COACH.name()),
            new KnowledgeCategory("ADAPTATION", "Điều chỉnh", 5, KnowledgeModule.COACH.name()),
            new KnowledgeCategory("SAFETY", "An toàn", 6, KnowledgeModule.TRAINING.name())
    );

    @PostConstruct
    void initializeCategories() {
        if (categoryRepository.count() == 0) {
            categoryRepository.saveAll(DEFAULT_CATEGORIES);
            return;
        }
        // DB cũ có thể thiếu module cho danh mục mặc định (ví dụ EXERCISE/SAFETY chưa gắn TRAINING),
        // khiến tài liệu bộ môn không hiện trong kho RAG của module tương ứng. Chỉ bổ sung khi đang trống.
        boolean changed = false;
        for (KnowledgeCategory defaults : DEFAULT_CATEGORIES) {
            var existing = categoryRepository.findByCode(defaults.getCode());
            if (existing.isPresent() && existing.get().getModule() == null && defaults.getModule() != null) {
                existing.get().setModule(defaults.getModule());
                changed = true;
            }
        }
        if (changed) categoryRepository.flush();
    }

    @Transactional(readOnly = true)
    public List<KnowledgeCategoryResponse> categories() {
        return categoryRepository.findAllByOrderBySortOrderAsc().stream()
                .map(category -> new KnowledgeCategoryResponse(category.getId(), category.getCode(), category.getName(),
                        category.getModule(), category.isActive(),
                        documentRepository.countByCategoryIdAndDeletedAtIsNull(category.getId())))
                .toList();
    }

    /** Bật/tắt một danh mục: tắt thì tài liệu trong danh mục đó không còn được AI dùng. */
    @Transactional
    public KnowledgeCategoryResponse setCategoryActive(Long id, boolean active) {
        KnowledgeCategory category = categoryRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy danh mục."));
        category.setActive(active);
        categoryRepository.saveAndFlush(category);
        return new KnowledgeCategoryResponse(category.getId(), category.getCode(), category.getName(),
                category.getModule(), category.isActive(),
                documentRepository.countByCategoryIdAndDeletedAtIsNull(category.getId()));
    }

    /** Module có kho RAG riêng, kèm số tài liệu đã duyệt của từng module. */
    @Transactional(readOnly = true)
    public List<KnowledgeModuleResponse> modules() {
        List<KnowledgeModuleResponse> result = new java.util.ArrayList<>();
        for (KnowledgeModule module : KnowledgeModule.values()) {
            result.add(new KnowledgeModuleResponse(module.name(), module.displayName(), module.description(),
                    documentRepository.countByCategoryModuleAndStatusAndActiveTrueAndDeletedAtIsNull(module.name(), "APPROVED")));
        }
        return result;
    }

    @Transactional(readOnly = true)
    public KnowledgeStatsResponse stats() {
        return new KnowledgeStatsResponse(
                documentRepository.countByDeletedAtIsNull(),
                documentRepository.countByStatusAndDeletedAtIsNull("REVIEW"),
                documentRepository.countByStatusAndDeletedAtIsNull("APPROVED"),
                documentRepository.countByStatusAndDeletedAtIsNull("REJECTED"),
                documentRepository.countByActiveFalseAndDeletedAtIsNull()
        );
    }

    @Transactional(readOnly = true)
    public List<KnowledgeDocumentResponse> list(String status, String query) {
        return list(status, query, null);
    }

    @Transactional(readOnly = true)
    public List<KnowledgeDocumentResponse> list(String status, String query, String moduleCode) {
        Specification<KnowledgeDocument> filter = (root, criteria, builder) -> builder.isNull(root.get("deletedAt"));
        boolean hasModule = moduleCode != null && !moduleCode.isBlank();
        KnowledgeModule module = hasModule ? KnowledgeModule.parse(moduleCode)
                .orElseThrow(() -> new IllegalArgumentException("Module không hợp lệ.")) : null;
        if (hasModule) {
            filter = filter.and((root, criteria, builder) -> builder.equal(root.get("category").get("module"), module.name()));
        }
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            String normalized = status.trim().toUpperCase(Locale.ROOT);
            if (!Set.of("REVIEW", "APPROVED", "REJECTED", "INACTIVE").contains(normalized)) {
                throw new IllegalArgumentException("Bộ lọc trạng thái không hợp lệ.");
            }
            if ("INACTIVE".equals(normalized)) {
                filter = filter.and((root, criteria, builder) -> builder.isFalse(root.get("active")));
            } else {
                filter = filter.and((root, criteria, builder) -> builder.equal(root.get("status"), normalized));
            }
        }
        if (query != null && !query.isBlank()) {
            String like = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
            filter = filter.and((root, criteria, builder) -> builder.or(
                    builder.like(builder.lower(root.get("title")), like),
                    builder.like(builder.lower(root.get("originalFilename")), like),
                    builder.like(builder.lower(root.get("sourceOrganization")), like)
            ));
        }
        return documentRepository.findAll(filter, Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                .limit(100).map(document -> toResponse(document, false)).toList();
    }

    @Transactional(readOnly = true)
    public KnowledgeDocumentResponse get(Long id) {
        return toResponse(findDocument(id), true);
    }

    @Transactional
    public KnowledgeDocumentResponse upload(MultipartFile file, String title, String categoryCode,
                                            String description, String documentType, String sourceOrganization,
                                            String sourceUrl, String licenseName, boolean rightsConfirmed) {
        return upload(file, title, categoryCode, description, documentType, sourceOrganization, sourceUrl, licenseName, rightsConfirmed, null, null);
    }

    @Transactional
    public KnowledgeDocumentResponse upload(MultipartFile file, String title, String categoryCode,
                                            String description, String documentType, String sourceOrganization,
                                            String sourceUrl, String licenseName, boolean rightsConfirmed, String diseaseCode) {
        return upload(file, title, categoryCode, description, documentType, sourceOrganization, sourceUrl, licenseName,
                rightsConfirmed, diseaseCode, null);
    }

    @Transactional
    public KnowledgeDocumentResponse upload(MultipartFile file, String title, String categoryCode,
                                            String description, String documentType, String sourceOrganization,
                                            String sourceUrl, String licenseName, boolean rightsConfirmed, String diseaseCode, String moduleCode) {
        return upload(file, title, categoryCode, description, documentType, sourceOrganization, sourceUrl, licenseName,
                rightsConfirmed, diseaseCode, moduleCode, null);
    }

    @Transactional
    public KnowledgeDocumentResponse upload(MultipartFile file, String title, String categoryCode,
                                            String description, String documentType, String sourceOrganization,
                                            String sourceUrl, String licenseName, boolean rightsConfirmed, String diseaseCode,
                                            String moduleCode, String sportCode) {
        String disease = resolveDiseaseCode(diseaseCode);
        String sport = sportCatalogService.resolveDocumentSportCode(sportCode);
        validateUpload(file, title, categoryCode, documentType);
        validateMetadata(description, sourceOrganization, sourceUrl, licenseName);
        if (!rightsConfirmed) throw new IllegalArgumentException("Hãy xác nhận bạn có quyền sử dụng tài liệu này.");

        KnowledgeCategory category = categoryRepository.findByCodeAndActiveTrue(categoryCode.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new IllegalArgumentException("Danh mục không hợp lệ."));
        KnowledgeModule.parse(moduleCode).ifPresent(module -> {
            // Tài liệu phải nằm trong kho RAG của đúng module đã chọn (không trộn kho).
            if (category.getModule() != null && !category.getModule().equals(module.name())) {
                throw new IllegalArgumentException("Danh mục này thuộc module khác; hãy chọn danh mục của module " + module.name() + ".");
            }
            if (category.getModule() == null) category.setModule(module.name());
        });
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException exception) {
            throw new IllegalArgumentException("Không đọc được tệp đã chọn.");
        }

        String filename = safeFilename(file.getOriginalFilename());
        return saveDocument(bytes, filename, title, category, description, documentType, sourceOrganization,
                sourceUrl, licenseName, rightsConfirmed, disease, sport);
    }

    @Transactional
    public KnowledgeDocumentResponse importWhoGuideline() {
        try {
            byte[] bytes = new ClassPathResource("who-guidelines-physical-activity.pdf").getInputStream().readAllBytes();
            KnowledgeCategory category = categoryRepository.findByCodeAndActiveTrue("EXERCISE")
                    .orElseThrow(() -> new IllegalStateException("Không tìm thấy danh mục bài tập."));
            return saveDocument(bytes, "who-guidelines-physical-activity.pdf",
                    "WHO Guidelines on Physical Activity and Sedentary Behaviour",
                    category,
                    "Khuyến nghị WHO về tần suất, cường độ, thời lượng vận động và hành vi ít vận động; áp dụng theo nhóm tuổi và một số nhóm dân số.",
                    "GUIDELINE", "World Health Organization", "https://www.who.int/publications/i/item/9789240015128",
                    "CC BY-NC-SA 3.0 IGO", true, null);
        } catch (IOException exception) {
            throw new IllegalStateException("Không đọc được tài liệu WHO được đóng gói cùng backend.");
        }
    }

    private KnowledgeDocumentResponse saveDocument(byte[] bytes, String filename, String title,
                                                    KnowledgeCategory category, String description,
                                                    String documentType, String sourceOrganization,
                                                    String sourceUrl, String licenseName, boolean rightsConfirmed,
                                                    String diseaseCode) {
        return saveDocument(bytes, filename, title, category, description, documentType, sourceOrganization,
                sourceUrl, licenseName, rightsConfirmed, diseaseCode, null);
    }

    private KnowledgeDocumentResponse saveDocument(byte[] bytes, String filename, String title,
                                                    KnowledgeCategory category, String description,
                                                    String documentType, String sourceOrganization,
                                                    String sourceUrl, String licenseName, boolean rightsConfirmed,
                                                    String diseaseCode, String sportCode) {
        String extension = extension(filename);
        String checksum = sha256(bytes);
        var existing = documentRepository.findByFileSha256AndDeletedAtIsNull(checksum);
        if (existing.isPresent()) {
            KnowledgeDocument found = existing.get();
            boolean changed = false;
            if (diseaseCode != null && found.getDiseaseCode() == null) { found.setDiseaseCode(diseaseCode); changed = true; }
            if (sportCode != null && found.getSportCode() == null) { found.setSportCode(sportCode); changed = true; }
            if (changed) found.setUpdatedAt(LocalDateTime.now());
            return toResponse(found, true);
        }
        String detectedMime = tika.detect(bytes, filename);
        if ("application/x-empty".equals(detectedMime) || "application/octet-stream".equals(detectedMime)) {
            throw new IllegalArgumentException("Không nhận dạng được nội dung tệp.");
        }

        String extracted;
        try {
            BodyContentHandler contentHandler = new BodyContentHandler(MAX_EXTRACTED_CHARACTERS);
            Metadata metadata = new Metadata();
            metadata.set("resourceName", filename);
            new AutoDetectParser().parse(new ByteArrayInputStream(bytes), contentHandler, metadata, new ParseContext());
            extracted = contentHandler.toString().replace("\u0000", "").trim();
        } catch (IOException | SAXException | TikaException exception) {
            log.info("Knowledge file parsing failed ({})", exception.getClass().getSimpleName());
            throw new IllegalArgumentException("Không trích xuất được văn bản; tệp có thể hỏng, được mã hóa hoặc vượt quá giới hạn 1 triệu ký tự.");
        }
        if (extracted.isBlank()) throw new IllegalArgumentException("Tệp không có văn bản để nhập; OCR cho PDF scan chưa được cấu hình.");

        String storageKey = UUID.randomUUID() + "." + extension;
        Path root = storageRoot();
        Path destination = root.resolve(storageKey).normalize();
        if (!destination.startsWith(root)) throw new IllegalArgumentException("Tên tệp không hợp lệ.");

        try {
            Files.createDirectories(root);
            Files.write(destination, bytes);
        } catch (IOException exception) {
            throw new IllegalStateException("Không thể lưu tệp trong vùng lưu trữ riêng của backend.");
        }

        try {
            KnowledgeDocument document = new KnowledgeDocument();
            document.setTitle(title.trim());
            document.setDescription(blankToNull(description));
            document.setCategory(category);
            document.setDiseaseCode(diseaseCode);
            document.setSportCode(sportCode);
            document.setDocumentType(documentType.trim().toUpperCase(Locale.ROOT));
            document.setSourceOrganization(blankToNull(sourceOrganization));
            document.setSourceUrl(blankToNull(sourceUrl));
            document.setLicenseName(blankToNull(licenseName));
            document.setRightsConfirmed(true);
            document.setStatus("REVIEW");
            document.setOriginalFilename(filename);
            document.setDetectedMime(detectedMime);
            document.setFileSizeBytes(bytes.length);
            document.setFileSha256(checksum);
            document.setStorageKey(storageKey);
            document.setExtractedText(extracted);
            document.setCreatedBy(SecurityUtils.getCurrentUserId());
            document.setCreatedAt(LocalDateTime.now());
            document.setUpdatedAt(LocalDateTime.now());
            KnowledgeDocument saved = documentRepository.saveAndFlush(document);

            List<String> chunks = splitIntoChunks(extracted);
            saved.setChunkCount(chunks.size());
            chunkRepository.saveAll(java.util.stream.IntStream.range(0, chunks.size())
                    .mapToObj(index -> new KnowledgeChunk(saved, index, chunks.get(index))).toList());
            audit(saved, "UPLOADED", "Tệp được trích xuất thành công; đang chờ admin duyệt.");
            embeddingRefresh(saved);
            return toResponse(saved, true);
        } catch (RuntimeException exception) {
            try { Files.deleteIfExists(destination); } catch (IOException ignored) { }
            throw exception;
        }
    }

    @Transactional
    public KnowledgeDocumentResponse review(Long id, String action, String note) {
        KnowledgeDocument document = findDocument(id);
        String normalized = action == null ? "" : action.trim().toUpperCase(Locale.ROOT);
        if (!"APPROVE".equals(normalized) && !"REJECT".equals(normalized)) {
            throw new IllegalArgumentException("Thao tác duyệt không hợp lệ.");
        }
        if (!"REVIEW".equals(document.getStatus())) {
            throw new IllegalStateException("Chỉ tài liệu đang chờ duyệt mới được duyệt hoặc từ chối.");
        }
        if ("REJECT".equals(normalized) && (note == null || note.isBlank())) {
            throw new IllegalArgumentException("Cần ghi lý do khi từ chối tài liệu.");
        }
        document.setStatus("APPROVE".equals(normalized) ? "APPROVED" : "REJECTED");
        document.setReviewedBy(SecurityUtils.getCurrentUserId());
        document.setReviewNote(blankToNull(note));
        document.setReviewedAt(LocalDateTime.now());
        document.setUpdatedAt(LocalDateTime.now());
        audit(document, "APPROVE".equals(normalized) ? "APPROVED" : "REJECTED", blankToNull(note));
        if ("APPROVED".equals(document.getStatus())) embeddingRefresh(document);
        return toResponse(document, true);
    }

    /** Gắn (hoặc bỏ gắn khi diseaseCode rỗng) tài liệu với một bệnh trong danh mục. */
    @Transactional
    public KnowledgeDocumentResponse assignDisease(Long id, String diseaseCode) {
        KnowledgeDocument document = findDocument(id);
        String disease = resolveDiseaseCode(diseaseCode);
        document.setDiseaseCode(disease);
        document.setUpdatedAt(LocalDateTime.now());
        audit(document, "DISEASE_LINKED", disease == null ? "Bỏ gắn bệnh lý." : "Gắn với bệnh " + disease + ".");
        return toResponse(document, true);
    }

    /** Gắn (hoặc bỏ gắn khi sportCode rỗng) tài liệu với một bộ môn; ALL = áp dụng mọi bộ môn. */
    @Transactional
    public KnowledgeDocumentResponse assignSport(Long id, String sportCode) {
        KnowledgeDocument document = findDocument(id);
        String sport = sportCatalogService.resolveDocumentSportCode(sportCode);
        document.setSportCode(sport);
        document.setUpdatedAt(LocalDateTime.now());
        audit(document, "SPORT_LINKED", sport == null ? "Bỏ gắn bộ môn."
                : "Gắn với bộ môn " + ("ALL".equals(sport) ? "Tất cả bộ môn" : sport) + ".");
        // sport_code quyết định tài liệu dùng cho môn nào → embedding giữ nguyên (chỉ vector nội dung).
        return toResponse(document, true);
    }

    private String resolveDiseaseCode(String diseaseCode) {
        if (diseaseCode == null || diseaseCode.isBlank()) return null;
        return diseaseRepository.findByCodeAndActiveTrue(diseaseCode.trim())
                .or(() -> diseaseRepository.findByCodeAndActiveTrue(diseaseCode.trim().toUpperCase(Locale.ROOT)))
                .map(Disease::getCode)
                .orElseThrow(() -> new IllegalArgumentException("Bệnh lý không có trong danh mục."));
    }

    @Transactional
    public void archive(Long id) {
        KnowledgeDocument document = findDocument(id);
        document.setDeletedAt(LocalDateTime.now());
        document.setUpdatedAt(LocalDateTime.now());
        audit(document, "ARCHIVED", "Đưa tài liệu vào lưu trữ; file gốc được giữ lại.");
        embeddingDelete(document);
    }

    /** Ngừng sử dụng / dùng lại: AI bỏ qua tài liệu khi tắt, dữ liệu và file gốc vẫn được giữ. */
    @Transactional
    public KnowledgeDocumentResponse setActive(Long id, boolean active) {
        KnowledgeDocument document = findDocument(id);
        document.setActive(active);
        document.setUpdatedAt(LocalDateTime.now());
        audit(document, active ? "REACTIVATED" : "DEACTIVATED",
                active ? "Bật lại tài liệu cho AI sử dụng." : "Ngừng sử dụng tài liệu; AI sẽ bỏ qua.");
        if (active) embeddingRefresh(document); else embeddingDelete(document);
        return toResponse(document, true);
    }

    /** Xóa vĩnh viễn: tài liệu, các đoạn trích, lịch sử liên quan và file gốc trên bộ lưu trữ. */
    @Transactional
    public void deletePermanently(Long id) {
        KnowledgeDocument document = documentRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy tài liệu."));
        embeddingDelete(document);
        chunkRepository.deleteAllByDocumentId(document.getId());
        auditRepository.deleteAllByDocumentId(document.getId());
        documentRepository.delete(document);
        documentRepository.flush();
        try {
            Path file = storageRoot().resolve(document.getStorageKey()).normalize();
            if (file.startsWith(storageRoot())) Files.deleteIfExists(file);
        } catch (IOException exception) {
            log.warn("Không xóa được file gốc của tài liệu {}: {}", id, exception.getClass().getSimpleName());
        }
    }

    @Transactional(readOnly = true)
    public List<KnowledgeAuditResponse> audit(Long id) {
        findDocument(id);
        return auditRepository.findTop50ByDocumentIdOrderByCreatedAtDesc(id).stream()
                .map(log -> new KnowledgeAuditResponse(log.getId(), log.getActorId(), log.getAction(), log.getDetails(), log.getCreatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public StoredFile download(Long id) {
        KnowledgeDocument document = findDocument(id);
        Path file = storageRoot().resolve(document.getStorageKey()).normalize();
        if (!file.startsWith(storageRoot()) || !Files.isRegularFile(file)) {
            throw new EntityNotFoundException("Không tìm thấy tệp gốc trong vùng lưu trữ.");
        }
        try {
            return new StoredFile(Files.readAllBytes(file), document.getDetectedMime(), document.getOriginalFilename());
        } catch (IOException exception) {
            throw new IllegalStateException("Không đọc được tệp gốc.");
        }
    }

    private KnowledgeDocument findDocument(Long id) {
        return documentRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy tài liệu."));
    }

    private void validateUpload(MultipartFile file, String title, String categoryCode, String documentType) {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("Hãy chọn tệp cần nhập.");
        if (file.getSize() > MAX_FILE_BYTES) throw new IllegalArgumentException("Tệp vượt quá giới hạn 5 MB.");
        if (title == null || title.isBlank() || title.length() > 255) throw new IllegalArgumentException("Tiêu đề bắt buộc và tối đa 255 ký tự.");
        if (categoryCode == null || categoryCode.isBlank()) throw new IllegalArgumentException("Hãy chọn danh mục.");
        if (documentType == null || !Set.of("GUIDELINE", "RESEARCH", "INTERNAL", "PROCEDURE", "FAQ").contains(documentType.trim().toUpperCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Loại tài liệu không hợp lệ.");
        }
        String extension = extension(safeFilename(file.getOriginalFilename()));
        if (!ALLOWED_EXTENSIONS.contains(extension)) throw new IllegalArgumentException("Chỉ hỗ trợ PDF, DOCX, TXT, Markdown, CSV và XLSX.");
    }

    private void validateMetadata(String description, String organization, String sourceUrl, String license) {
        if (description != null && description.length() > 2000) throw new IllegalArgumentException("Mô tả tối đa 2000 ký tự.");
        if (organization != null && organization.length() > 255) throw new IllegalArgumentException("Tên nguồn tối đa 255 ký tự.");
        if (sourceUrl != null && sourceUrl.length() > 1000) throw new IllegalArgumentException("URL/DOI tối đa 1000 ký tự.");
        if (license != null && license.length() > 255) throw new IllegalArgumentException("Thông tin giấy phép tối đa 255 ký tự.");
    }

    private KnowledgeDocumentResponse toResponse(KnowledgeDocument document, boolean includeText) {
        return new KnowledgeDocumentResponse(document.getId(), document.getTitle(), document.getDescription(),
                document.getCategory().getCode(), document.getCategory().getName(), document.getDocumentType(),
                document.getSourceOrganization(), document.getSourceUrl(), document.getLicenseName(), document.isRightsConfirmed(),
                document.getStatus(), document.getOriginalFilename(), document.getDetectedMime(), document.getFileSizeBytes(),
                document.getFileSha256(), document.getChunkCount(), document.getExtractionWarning(),
                includeText ? document.getExtractedText() : null, document.getCreatedBy(), document.getReviewedBy(),
                document.getReviewNote(), document.getCreatedAt(), document.getUpdatedAt(), document.getReviewedAt(),
                document.getDiseaseCode(), diseaseName(document.getDiseaseCode()),
                document.getSportCode(), sportCatalogService.displayName(document.getSportCode()), document.isActive());
    }

    private String diseaseName(String code) {
        if (code == null) return null;
        return diseaseRepository.findByCodeAndActiveTrue(code).map(Disease::getName).orElse(code);
    }

    private void audit(KnowledgeDocument document, String action, String details) {
        auditRepository.save(new KnowledgeAuditLog(document.getId(), SecurityUtils.getCurrentUserId(), action, details));
    }

    /** Tạo embedding ở nền; thiếu service (unit test) hoặc lỗi đều bỏ qua, không ảnh hưởng CRUD. */
    private void embeddingRefresh(KnowledgeDocument document) {
        if (embeddingService == null || document == null) return;
        try {
            embeddingService.scheduleRefresh(document.getId());
        } catch (RuntimeException exception) {
            log.warn("Không xếp được việc tạo embedding cho tài liệu {} ({})", document.getId(), exception.getClass().getSimpleName());
        }
    }

    /** Xoá embedding của tài liệu không còn dùng; lỗi chỉ ghi log. */
    private void embeddingDelete(KnowledgeDocument document) {
        if (embeddingService == null || document == null) return;
        try {
            embeddingService.scheduleDelete(document.getId());
        } catch (RuntimeException exception) {
            log.warn("Không xếp được việc xoá embedding của tài liệu {} ({})", document.getId(), exception.getClass().getSimpleName());
        }
    }

    private List<String> splitIntoChunks(String text) {
        List<String> result = new java.util.ArrayList<>();
        int start = 0;
        while (start < text.length()) {
            int end = Math.min(start + CHUNK_SIZE, text.length());
            if (end < text.length()) {
                int paragraph = text.lastIndexOf('\n', end);
                int space = text.lastIndexOf(' ', end);
                int boundary = Math.max(paragraph, space);
                if (boundary > start + CHUNK_SIZE / 2) end = boundary;
            }
            String content = text.substring(start, end).trim();
            if (!content.isEmpty()) result.add(content);
            if (end >= text.length()) break;
            start = Math.max(start + 1, end - CHUNK_OVERLAP);
        }
        return result;
    }

    private Path storageRoot() { return Paths.get(storageDirectory).toAbsolutePath().normalize(); }
    private String safeFilename(String input) {
        String filename = input == null ? "document" : Paths.get(input.replace('\\', '/')).getFileName().toString();
        filename = filename.replaceAll("[^\\p{L}\\p{N}._ -]", "_").trim();
        return filename.isBlank() ? "document" : filename.substring(0, Math.min(filename.length(), 255));
    }
    private String extension(String filename) {
        int dot = filename.lastIndexOf('.');
        return dot < 0 ? "" : filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }
    private String blankToNull(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private String sha256(byte[] bytes) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)); }
        catch (Exception exception) { throw new IllegalStateException("Không thể tạo checksum tệp."); }
    }

    public record StoredFile(byte[] bytes, String contentType, String filename) {}
}
