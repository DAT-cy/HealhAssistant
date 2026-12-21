package health_assistant.module.coach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.coach.dto.RoadmapReference;
import health_assistant.module.coach.service.RoadmapKnowledgeService.RoadmapKnowledge;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class RoadmapWebSearchServiceTest {
    private final GeminiClient client = mock(GeminiClient.class);

    private RoadmapKnowledge missingSwimming() {
        return new RoadmapKnowledge("Tài liệu gym", List.of(), List.of("SWIMMING"));
    }

    @Test
    void addsAtMostFourInternetSourcesPerSport() {
        when(client.isConfigured()).thenReturn(true);
        when(client.searchGrounding(anyString(), any(GeminiClient.Options.class))).thenReturn(new GeminiClient.GroundedSearch(
                "Hướng dẫn bơi an toàn.",
                List.of(
                        new GeminiClient.WebSource("WHO swimming", "https://www.who.int/swimming"),
                        new GeminiClient.WebSource("CDC swimming", "https://www.cdc.gov/swimming"),
                        new GeminiClient.WebSource("NHS swimming", "https://www.nhs.uk/swimming"),
                        new GeminiClient.WebSource("NIH swimming", "https://www.nih.gov/swimming"),
                        new GeminiClient.WebSource("Mayo swimming", "https://www.mayoclinic.org/swimming"),
                        new GeminiClient.WebSource("Trùng WHO", "https://www.who.int/swimming"))));

        RoadmapKnowledge result = new RoadmapWebSearchService(client, true).supplement(missingSwimming());

        List<RoadmapReference> external = result.references().stream()
                .filter(reference -> RoadmapReference.EXTERNAL.equals(reference.kind())).toList();
        assertThat(external).hasSize(4);
        assertThat(external).allSatisfy(reference -> {
            assertThat(reference.title()).startsWith("Bơi lội: ");
            assertThat(reference.url()).startsWith("https://");
        });
        assertThat(external).extracting(RoadmapReference::url).doesNotHaveDuplicates();
        assertThat(result.context()).contains("[Internet – Bơi lội]").contains("Tài liệu gym");
        // Nguồn Internet mang theo đoạn tóm tắt → mở ra có nội dung, không bị trống.
        assertThat(external).allSatisfy(reference -> assertThat(reference.snippet()).isEqualTo("Hướng dẫn bơi an toàn."));
    }

    @Test
    void prefersTrustedOrganizationsAndDropsInvalidLinks() {
        List<GeminiClient.WebSource> picked = RoadmapWebSearchService.pickSources(List.of(
                new GeminiClient.WebSource("Blog", "https://blog.example.com/boi"),
                new GeminiClient.WebSource("Không https", "http://www.cdc.gov/swimming"),
                new GeminiClient.WebSource("WHO", "https://www.who.int/swimming")));

        assertThat(picked).extracting(GeminiClient.WebSource::url)
                .containsExactly("https://www.who.int/swimming", "https://blog.example.com/boi");
    }

    @Test
    void doesNotAddFakeSourcesWhenSearchFails() {
        when(client.isConfigured()).thenReturn(true);
        when(client.searchGrounding(anyString(), any(GeminiClient.Options.class)))
                .thenThrow(new health_assistant.module.ai.service.GeminiException(
                        health_assistant.module.ai.service.GeminiException.Kind.INVALID_RESPONSE, "tool không hỗ trợ"));

        RoadmapKnowledge result = new RoadmapWebSearchService(client, true).supplement(missingSwimming());

        assertThat(result.references()).isEmpty();
        assertThat(result.context()).isEqualTo("Tài liệu gym");
    }

    @Test
    void fallsBackToInternalSourceUrlWhenSearchFails() {
        when(client.isConfigured()).thenReturn(true);
        when(client.searchGrounding(anyString(), any(GeminiClient.Options.class)))
                .thenThrow(new health_assistant.module.ai.service.GeminiException(
                        health_assistant.module.ai.service.GeminiException.Kind.TIMEOUT, "quá thời gian"));

        var chunkRepository = mock(health_assistant.module.knowledge.repository.KnowledgeChunkRepository.class);
        var document = new health_assistant.module.knowledge.entity.KnowledgeDocument();
        document.setId(25L);
        document.setTitle("WHO 2020 - Vận động cho người chạy bộ");
        document.setSportCode("SWIMMING");
        document.setSourceOrganization("World Health Organization");
        document.setSourceUrl("https://www.who.int/publications/i/item/9789240015128");
        var chunk = new health_assistant.module.knowledge.entity.KnowledgeChunk();
        chunk.setDocument(document);
        when(chunkRepository.findAllApprovedWithDocument()).thenReturn(List.of(chunk));

        RoadmapKnowledge result = new RoadmapWebSearchService(client, true, chunkRepository).supplement(missingSwimming());

        List<RoadmapReference> internal = result.references().stream()
                .filter(reference -> RoadmapReference.INTERNAL_DOCUMENT.equals(reference.kind())).toList();
        assertThat(internal).hasSize(1);
        assertThat(internal.get(0).url()).isEqualTo("https://www.who.int/publications/i/item/9789240015128");
        assertThat(internal.get(0).documentId()).isEqualTo(25L);
    }

    @Test
    void skipsSearchWhenEverySportHasInternalDocuments() {
        RoadmapKnowledge covered = new RoadmapKnowledge("Tài liệu bơi", List.of(), List.of());

        RoadmapKnowledge result = new RoadmapWebSearchService(client, true).supplement(covered);

        assertThat(result).isSameAs(covered);
        verify(client, never()).searchGrounding(anyString(), any(GeminiClient.Options.class));
    }

    @Test
    void skipsSearchWhenDisabledOrNotConfigured() {
        when(client.isConfigured()).thenReturn(false);
        assertThat(new RoadmapWebSearchService(client, true).supplement(missingSwimming()).references()).isEmpty();
        when(client.isConfigured()).thenReturn(true);
        assertThat(new RoadmapWebSearchService(client, false).supplement(missingSwimming()).references()).isEmpty();
        verify(client, never()).searchGrounding(anyString(), any(GeminiClient.Options.class));
    }

    @Test
    void readsOnlyRealGroundingLinks() {
        ObjectMapper mapper = new ObjectMapper();
        var response = mapper.createObjectNode();
        var chunks = response.putArray("candidates").addObject().putObject("groundingMetadata").putArray("groundingChunks");
        chunks.addObject().putObject("web").put("uri", "https://www.who.int/x").put("title", "WHO");
        chunks.addObject().putObject("web").put("uri", "https://www.who.int/x").put("title", "WHO lặp");
        chunks.addObject().putObject("web").put("uri", "javascript:alert(1)").put("title", "Xấu");

        List<GeminiClient.WebSource> sources = GeminiClient.groundingSources(response);

        assertThat(sources).hasSize(1);
        assertThat(sources.get(0).url()).isEqualTo("https://www.who.int/x");
    }
}
