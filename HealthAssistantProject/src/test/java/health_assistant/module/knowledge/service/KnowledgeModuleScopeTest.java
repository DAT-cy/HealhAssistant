package health_assistant.module.knowledge.service;

import health_assistant.module.knowledge.entity.KnowledgeCategory;
import health_assistant.module.knowledge.entity.KnowledgeChunk;
import health_assistant.module.knowledge.entity.KnowledgeDocument;
import health_assistant.module.knowledge.entity.KnowledgeModule;
import health_assistant.module.knowledge.repository.KnowledgeChunkRepository;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Mỗi module chỉ truy xuất tài liệu RAG của chính module đó. */
class KnowledgeModuleScopeTest {
    private final KnowledgeChunkRepository repository = mock(KnowledgeChunkRepository.class);
    private final KnowledgeRetriever retriever = new KnowledgeRetriever(repository);

    private static KnowledgeChunk chunk(KnowledgeModule module, String content) {
        KnowledgeCategory category = new KnowledgeCategory(module == null ? "SAFETY" : module.name(), "Danh mục", 1, module == null ? null : module.name());
        KnowledgeDocument document = new KnowledgeDocument();
        document.setTitle("Tài liệu " + module);
        document.setCategory(category);
        document.setStatus("APPROVED");
        return new KnowledgeChunk(document, 0, content);
    }

    @Test
    void trainingModuleOnlyReadsTrainingKnowledge() {
        KnowledgeChunk training = chunk(KnowledgeModule.TRAINING, "Adults should do 150 minutes of moderate physical activity each week.");
        when(repository.findApprovedWithDocumentByModule("TRAINING")).thenReturn(List.of(training));

        var matches = retriever.retrieve("Người lớn nên tập vận động bao lâu mỗi tuần?", KnowledgeModule.TRAINING);

        assertThat(matches).hasSize(1);
        assertThat(matches.get(0).chunk()).isSameAs(training);
        assertThat(matches.get(0).chunk().getDocument().getCategory().getModule()).isEqualTo("TRAINING");
    }

    @Test
    void nutritionModuleDoesNotSeeTrainingDocuments() {
        when(repository.findApprovedWithDocumentByModule("NUTRITION")).thenReturn(List.of());

        assertThat(retriever.retrieve("Người lớn nên tập vận động bao lâu mỗi tuần?", KnowledgeModule.NUTRITION)).isEmpty();
    }

    @Test
    void sharedDocumentWithoutModuleIsVisibleToEveryModule() {
        KnowledgeChunk shared = chunk(null, "Adults should do 150 minutes of moderate physical activity each week.");
        when(repository.findApprovedWithDocumentByModule("COACH")).thenReturn(List.of(shared));

        assertThat(retriever.retrieve("Người lớn nên tập vận động bao lâu mỗi tuần?", KnowledgeModule.COACH)).hasSize(1);
    }

    @Test
    void moduleCodesAreParsedStrictly() {
        assertThat(KnowledgeModule.parse("nutrition")).contains(KnowledgeModule.NUTRITION);
        assertThat(KnowledgeModule.parse("unknown")).isEmpty();
        assertThat(KnowledgeModule.parse("")).isEmpty();
    }
}
