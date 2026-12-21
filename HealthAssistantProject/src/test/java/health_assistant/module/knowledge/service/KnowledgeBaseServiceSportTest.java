package health_assistant.module.knowledge.service;

import health_assistant.module.knowledge.entity.KnowledgeCategory;
import health_assistant.module.knowledge.entity.KnowledgeDocument;
import health_assistant.module.knowledge.repository.KnowledgeAuditLogRepository;
import health_assistant.module.knowledge.repository.KnowledgeCategoryRepository;
import health_assistant.module.knowledge.repository.KnowledgeChunkRepository;
import health_assistant.module.knowledge.repository.KnowledgeDocumentRepository;
import health_assistant.module.doctor.repository.DiseaseRepository;
import health_assistant.module.users.entity.User;
import health_assistant.module.workout.service.SportCatalogService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Gắn bộ môn cho tài liệu tri thức (sport_code) có kiểm tra danh mục và ghi lịch sử. */
class KnowledgeBaseServiceSportTest {
    private final KnowledgeCategoryRepository categoryRepository = mock(KnowledgeCategoryRepository.class);
    private final KnowledgeDocumentRepository documentRepository = mock(KnowledgeDocumentRepository.class);
    private final KnowledgeChunkRepository chunkRepository = mock(KnowledgeChunkRepository.class);
    private final KnowledgeAuditLogRepository auditRepository = mock(KnowledgeAuditLogRepository.class);
    private final DiseaseRepository diseaseRepository = mock(DiseaseRepository.class);
    private final SportCatalogService sportCatalogService = mock(SportCatalogService.class);
    private final KnowledgeBaseService service = new KnowledgeBaseService(categoryRepository, documentRepository,
            chunkRepository, auditRepository, diseaseRepository, sportCatalogService);

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    private KnowledgeDocument givenDocument() {
        User user = new User();
        user.setUserId(7L);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, java.util.List.of()));

        KnowledgeCategory category = new KnowledgeCategory("EXERCISE", "Bài tập", 3, "TRAINING");
        KnowledgeDocument document = new KnowledgeDocument();
        document.setId(11L);
        document.setTitle("Hướng dẫn bơi");
        document.setCategory(category);
        document.setStatus("APPROVED");
        when(documentRepository.findByIdAndDeletedAtIsNull(11L)).thenReturn(Optional.of(document));
        return document;
    }

    @Test
    void assignsSportToDocument() {
        KnowledgeDocument document = givenDocument();
        when(sportCatalogService.resolveDocumentSportCode("SWIMMING")).thenReturn("SWIMMING");
        when(sportCatalogService.displayName("SWIMMING")).thenReturn("Bơi lội");

        var response = service.assignSport(11L, "SWIMMING");

        assertThat(document.getSportCode()).isEqualTo("SWIMMING");
        assertThat(response.sportCode()).isEqualTo("SWIMMING");
        assertThat(response.sportName()).isEqualTo("Bơi lội");
    }

    @Test
    void rejectsUnknownSport() {
        givenDocument();
        when(sportCatalogService.resolveDocumentSportCode("UNKNOWN"))
                .thenThrow(new IllegalArgumentException("Bộ môn không có trong danh mục."));

        assertThatThrownBy(() -> service.assignSport(11L, "UNKNOWN")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void clearsSportWhenEmpty() {
        KnowledgeDocument document = givenDocument();
        document.setSportCode("GYM");
        when(sportCatalogService.resolveDocumentSportCode("")).thenReturn(null);

        assertThat(service.assignSport(11L, "").sportCode()).isNull();
        assertThat(document.getSportCode()).isNull();
    }
}
