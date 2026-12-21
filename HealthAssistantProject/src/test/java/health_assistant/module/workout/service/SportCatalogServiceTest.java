package health_assistant.module.workout.service;

import health_assistant.module.workout.dto.SportCatalogRequest;
import health_assistant.module.workout.entity.SportCatalog;
import health_assistant.module.workout.repository.SportCatalogRepository;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SportCatalogServiceTest {
    private final SportCatalogRepository repository = mock(SportCatalogRepository.class);
    private final SportCatalogService service = new SportCatalogService(repository);

    private static SportCatalog sport(String code, String name) {
        SportCatalog sport = new SportCatalog();
        sport.setId(1L);
        sport.setCode(code);
        sport.setName(name);
        sport.setActivityType("OTHER");
        sport.setActive(true);
        return sport;
    }

    @Test
    void seedsDefaultsOnlyWhenTableIsEmpty() {
        when(repository.count()).thenReturn(0L);
        service.seedDefaults();
        verify(repository).saveAll(anyList());

        SportCatalogRepository filled = mock(SportCatalogRepository.class);
        when(filled.count()).thenReturn(7L);
        new SportCatalogService(filled).seedDefaults();
        verify(filled, never()).saveAll(anyList());
    }

    @Test
    void rejectsDuplicateAndReservedCode() {
        when(repository.existsByCodeIgnoreCase("GYM")).thenReturn(true);
        assertThatThrownBy(() -> service.create(new SportCatalogRequest("gym", "Gym", "GYM", null, null, 1, true)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("đã tồn tại");

        assertThatThrownBy(() -> service.create(new SportCatalogRequest("ALL", "Tất cả", "OTHER", null, null, 1, true)))
                .isInstanceOf(IllegalArgumentException.class);
        verify(repository, never()).save(any());
    }

    @Test
    void resolvesDocumentSportCodeAllOrActiveSport() {
        when(repository.findByCodeIgnoreCaseAndActiveTrue("SWIMMING")).thenReturn(Optional.of(sport("SWIMMING", "Bơi lội")));

        assertThat(service.resolveDocumentSportCode(null)).isNull();
        assertThat(service.resolveDocumentSportCode(" ")).isNull();
        assertThat(service.resolveDocumentSportCode("all")).isEqualTo("ALL");
        assertThat(service.resolveDocumentSportCode("swimming")).isEqualTo("SWIMMING");
        assertThatThrownBy(() -> service.resolveDocumentSportCode("UNKNOWN")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void displaysAllLabelForSharedDocuments() {
        when(repository.findByCodeIgnoreCase("GYM")).thenReturn(Optional.of(sport("GYM", "Gym")));

        assertThat(service.displayName(null)).isNull();
        assertThat(service.displayName("ALL")).isEqualTo("Tất cả bộ môn");
        assertThat(service.displayName("GYM")).isEqualTo("Gym");
        assertThat(service.displayName("RUNNING")).isEqualTo("RUNNING");
    }

    @Test
    void listActiveReturnsOnlyActiveSports() {
        when(repository.findAllByActiveTrueOrderBySortOrderAscNameAsc()).thenReturn(List.of(sport("GYM", "Gym")));
        assertThat(service.listActive()).extracting("code").containsExactly("GYM");
    }
}
