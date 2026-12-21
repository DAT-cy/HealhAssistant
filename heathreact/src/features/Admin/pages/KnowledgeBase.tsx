import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import AppModal from '@/components/ui/AppModal';
import {
  AdminHeader,
  AdminPageHeading,
  EmptyState,
  FilterChip,
  FormField,
  FormInput,
  Notice,
  PrimaryAction,
  SearchField,
  SectionCard,
  StatRow,
  StatusPill,
} from '@/components/ui/AdminUI';
import { navigationService } from '@/routes';
import { useUserStore } from '@/stores/user';
import {
  knowledgeAdminService,
  type KnowledgeAudit,
  type KnowledgeCategory,
  type KnowledgeDocument,
  type KnowledgeModuleInfo,
} from '@/api/services/knowledge-admin.service';
import { adminDiseaseService } from '@/api/services/admin.service';
import { doctorService } from '@/api/services/doctor.service';
import { ALL_SPORTS_CODE, ALL_SPORTS_LABEL, sportService, type SportItem } from '@/api/services/sport.service';
import { colors, radius, spacing, typography } from '@/theme/tokens';

const PRIMARY = colors.primary;
const EMPTY_CATEGORIES: KnowledgeCategory[] = [];
const EMPTY_MODULES: KnowledgeModuleInfo[] = [];
const STATUSES = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'REVIEW', label: 'Chờ duyệt' },
  { value: 'APPROVED', label: 'Đã duyệt' },
  { value: 'INACTIVE', label: 'Ngừng dùng' },
  { value: 'REJECTED', label: 'Từ chối' },
];
const TYPES = [
  { value: 'GUIDELINE', label: 'Hướng dẫn' },
  { value: 'RESEARCH', label: 'Nghiên cứu' },
  { value: 'INTERNAL', label: 'Nội bộ' },
  { value: 'PROCEDURE', label: 'Quy trình' },
  { value: 'FAQ', label: 'FAQ' },
];

const uploadSchema = z.object({
  title: z.string().trim().min(1, 'Nhập tiêu đề tài liệu.').max(255, 'Tiêu đề tối đa 255 ký tự.'),
  description: z.string().max(2000, 'Mô tả tối đa 2000 ký tự.'),
  sourceOrganization: z.string().max(255, 'Tên nguồn tối đa 255 ký tự.'),
  sourceUrl: z.string().max(1000, 'URL/DOI tối đa 1000 ký tự.'),
  licenseName: z.string().trim().min(1, 'Ghi rõ giấy phép hoặc quyền sử dụng.').max(255, 'Giấy phép tối đa 255 ký tự.'),
  documentType: z.enum(['GUIDELINE', 'RESEARCH', 'INTERNAL', 'PROCEDURE', 'FAQ']),
});
type UploadForm = z.infer<typeof uploadSchema>;

const emptyForm: UploadForm = {
  title: '', description: '', sourceOrganization: '', sourceUrl: '', licenseName: '', documentType: 'GUIDELINE',
};

export default function KnowledgeBasePage() {
  const insets = useSafeAreaInsets();
  const role = useUserStore((state) => state.role);
  const username = useUserStore((state) => state.username);
  const logout = useUserStore((state) => state.logout);
  const isAdmin = role === 'ROLE_ADMIN';
  const isDoctor = role === 'ROLE_DOCTOR';
  const allowed = isAdmin || isDoctor;
  const { data: categoryData, error: categoryError, refetch: refetchCategories } = useQuery({
    queryKey: ['admin', 'knowledge', 'categories'],
    queryFn: knowledgeAdminService.categories,
    enabled: allowed,
  });
  const { data: stats, error: statsError, refetch: refetchStats } = useQuery({
    queryKey: ['admin', 'knowledge', 'stats'],
    queryFn: knowledgeAdminService.stats,
    enabled: allowed,
  });
  const { data: moduleData, refetch: refetchModules } = useQuery({
    queryKey: ['admin', 'knowledge', 'modules'],
    queryFn: knowledgeAdminService.modules,
    enabled: allowed,
  });
  const modules = moduleData ?? EMPTY_MODULES;
  const [moduleCode, setModuleCode] = useState('');
  const activeModule = moduleCode || modules[0]?.code || '';
  const [selected, setSelected] = useState<KnowledgeDocument | null>(null);
  const [audit, setAudit] = useState<KnowledgeAudit[]>([]);
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [categoryCode, setCategoryCode] = useState('');
  // Tài liệu đang xem lọc theo bệnh khi mở từ màn Bệnh lý (tham số diseaseCode), và người dùng có thể đổi.
  const routeParams = useLocalSearchParams<{ diseaseCode?: string }>();
  const diseaseFilter = routeParams.diseaseCode || '';
  const [selectedDisease, setSelectedDisease] = useState(diseaseFilter);
  const [diseaseSearch, setDiseaseSearch] = useState('');
  useEffect(() => { setSelectedDisease(diseaseFilter); }, [diseaseFilter]);
  const { data: documentData, error: documentError, isLoading: documentsLoading, refetch: refetchDocuments } = useQuery({
    // Khi lọc theo bệnh, không giới hạn module để thấy cả tài liệu dinh dưỡng và tập luyện của bệnh.
    queryKey: ['admin', 'knowledge', 'documents', status, query, activeModule, selectedDisease],
    queryFn: () => knowledgeAdminService.list(status, query, selectedDisease ? undefined : (activeModule || undefined)),
    enabled: allowed,
  });
  const { data: diseaseData } = useQuery({
    queryKey: ['knowledge', 'disease-options', role],
    queryFn: async () => (isAdmin ? adminDiseaseService.list() : doctorService.diseases()),
    enabled: allowed,
  });
  const diseases = (diseaseData ?? []).filter((disease) => disease.active);
  const { data: sportData } = useQuery({ queryKey: ['sports'], queryFn: sportService.list, enabled: allowed });
  const sports: SportItem[] = (sportData ?? []).filter((sport) => sport.active);
  const [diseaseCode, setDiseaseCode] = useState('');
  // Mặc định "Tất cả bộ môn": tài liệu dùng được cho mọi môn (ALL).
  const [sportCode, setSportCode] = useState(ALL_SPORTS_CODE);
  const [linking, setLinking] = useState(false);
  const [linkingSport, setLinkingSport] = useState(false);
  const categories = categoryData ?? EMPTY_CATEGORIES;
  const documents = documentData ?? [];
  const queryError = categoryError ?? statsError ?? documentError;
  // Danh mục hiển thị theo module đang chọn: mỗi module một kho tài liệu riêng.
  const moduleCategories = categories.filter((category) => !activeModule || !category.module || category.module === activeModule);
  const activeCategoryCode = categoryCode && moduleCategories.some((category) => category.code === categoryCode)
    ? categoryCode
    : '';
  // Lọc danh sách tài liệu theo danh mục đang chọn (rỗng = tất cả danh mục của module).
  // Khi mở từ màn Bệnh lý, chỉ hiện tài liệu đã gắn đúng diseaseCode đó.
  // Ô tìm kiếm cũng khớp tên bệnh (ví dụ gõ "huyết áp") để tìm được tài liệu đã gắn bệnh.
  const normalizedQuery = normalizeText(query);
  const visibleDocuments = documents
    .filter((document) => !activeCategoryCode || document.categoryCode === activeCategoryCode)
    .filter((document) => !selectedDisease || document.diseaseCode === selectedDisease)
    .filter((document) => !normalizedQuery
      || normalizeText(`${document.title} ${document.originalFilename} ${document.diseaseName ?? ''} ${document.sportName ?? ''} ${document.categoryName ?? ''}`).includes(normalizedQuery));
  const filteredDiseaseName = diseases.find((disease) => disease.code === selectedDisease)?.name || selectedDisease;
  const diseaseKeyword = normalizeText(diseaseSearch);
  const filteredDiseases = diseases.filter((disease) => !diseaseKeyword || normalizeText(`${disease.name} ${disease.code}`).includes(diseaseKeyword));
  // Khi nhập tài liệu, mặc định dùng danh mục đầu tiên của module nếu chưa chọn.
  const uploadCategoryCode = activeCategoryCode || moduleCategories[0]?.code || '';
  const [file, setFile] = useState<NonNullable<Awaited<ReturnType<typeof DocumentPicker.getDocumentAsync>>['assets']>[number] | null>(null);
  const { control, handleSubmit, reset, setValue, getValues, formState: { errors } } = useForm<UploadForm>({
    resolver: zodResolver(uploadSchema),
    defaultValues: emptyForm,
  });
  const documentType = useWatch({ control, name: 'documentType' });
  const [reviewNote, setReviewNote] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const focusedOnce = useRef(false);

  const load = useCallback(async () => {
    if (!allowed) return;
    setRefreshing(true);
    await Promise.all([refetchCategories(), refetchStats(), refetchModules(), refetchDocuments()]);
    setRefreshing(false);
  }, [allowed, refetchCategories, refetchStats, refetchModules, refetchDocuments]);

  useFocusEffect(useCallback(() => {
    if (focusedOnce.current) void load();
    focusedOnce.current = true;
  }, [load]));

  const openDetails = async (document: KnowledgeDocument) => {
    setBusy(true);
    setSelected(document);
    try {
      const [detail, events] = await Promise.all([
        knowledgeAdminService.get(document.id), knowledgeAdminService.audit(document.id),
      ]);
      setSelected(detail);
      setAudit(events);
      setReviewNote(detail.reviewNote || '');
    } catch (e) {
      Alert.alert('Không tải được tài liệu', e instanceof Error ? e.message : 'Thử lại sau.');
      setSelected(null);
    } finally {
      setBusy(false);
    }
  };

  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'text/markdown', 'text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      if (asset.size && asset.size > 5 * 1024 * 1024) {
        Alert.alert('Tệp quá lớn', 'Dung lượng tối đa là 5 MB.');
        return;
      }
      setFile(asset);
      if (!getValues('title').trim()) setValue('title', asset.name.replace(/\.[^.]+$/, ''));
    }
  };

  const submitUpload = async (form: UploadForm) => {
    if (!file || !uploadCategoryCode || !rightsConfirmed) {
      Alert.alert('Thiếu xác nhận', !file ? 'Chọn tệp trước khi tải lên.' : !uploadCategoryCode ? 'Chọn danh mục tài liệu.' : 'Xác nhận quyền sử dụng tài liệu trước khi tải lên.');
      return;
    }
    setBusy(true);
    try {
      await knowledgeAdminService.upload({ file, ...form, title: form.title.trim(), categoryCode: uploadCategoryCode, diseaseCode, sportCode, module: activeModule || undefined });
      setUploadOpen(false);
      setFile(null);
      setDiseaseCode('');
      setSportCode(ALL_SPORTS_CODE);
      setRightsConfirmed(false);
      reset(emptyForm);
      await load();
    } catch (e) {
      Alert.alert('Tải lên thất bại', e instanceof Error ? e.message : 'Không thể nhập tài liệu.');
    } finally {
      setBusy(false);
    }
  };

  const uploadDocument = handleSubmit(submitUpload);

  const linkDisease = async (code: string | null) => {
    if (!selected || linking) return;
    setLinking(true);
    try {
      const updated = await knowledgeAdminService.assignDisease(selected.id, code);
      setSelected(updated);
      await refetchDocuments();
    } catch (e) {
      Alert.alert('Không gắn được bệnh lý', e instanceof Error ? e.message : 'Thử lại sau.');
    } finally {
      setLinking(false);
    }
  };

  const linkSport = async (code: string | null) => {
    if (!selected || linkingSport) return;
    setLinkingSport(true);
    try {
      const updated = await knowledgeAdminService.assignSport(selected.id, code);
      setSelected(updated);
      await refetchDocuments();
    } catch (e) {
      Alert.alert('Không gắn được bộ môn', e instanceof Error ? e.message : 'Thử lại sau.');
    } finally {
      setLinkingSport(false);
    }
  };

  const importWhoGuideline = async () => {
    setBusy(true);
    try {
      const document = await knowledgeAdminService.importWhoGuideline();
      setStatus('ALL');
      await load();
      await openDetails(document);
    } catch (e) {
      Alert.alert('Không nhập được hướng dẫn WHO', e instanceof Error ? e.message : 'Thử lại sau.');
    } finally {
      setBusy(false);
    }
  };

  const review = async (action: 'APPROVE' | 'REJECT') => {
    if (!selected) return;
    if (action === 'REJECT' && !reviewNote.trim()) {
      Alert.alert('Cần lý do', 'Nhập lý do từ chối trong ô ghi chú.');
      return;
    }
    setBusy(true);
    try {
      const updated = await knowledgeAdminService.review(selected.id, action, reviewNote);
      setSelected(updated);
      setAudit(await knowledgeAdminService.audit(updated.id));
      await load();
    } catch (e) {
      Alert.alert('Không cập nhật được', e instanceof Error ? e.message : 'Thử lại sau.');
    } finally {
      setBusy(false);
    }
  };

  const archive = (document: KnowledgeDocument) => Alert.alert(
    'Lưu trữ tài liệu?', `Tài liệu “${document.title}” sẽ ẩn khỏi danh sách quản lý. File gốc vẫn được giữ.`,
    [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Lưu trữ', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await knowledgeAdminService.archive(document.id); setSelected(null); await load(); }
        catch (e) { Alert.alert('Không lưu trữ được', e instanceof Error ? e.message : 'Thử lại sau.'); }
        finally { setBusy(false); }
      } },
    ],
  );

  const toggleActive = async (document: KnowledgeDocument) => {
    setBusy(true);
    try {
      const updated = await knowledgeAdminService.setActive(document.id, !document.active);
      if (selected?.id === updated.id) setSelected(updated);
      await load();
    } catch (e) {
      Alert.alert('Không cập nhật được', e instanceof Error ? e.message : 'Thử lại sau.');
    } finally {
      setBusy(false);
    }
  };

  const deletePermanently = (document: KnowledgeDocument) => Alert.alert(
    'Xóa vĩnh viễn?',
    `Tài liệu “${document.title}”, các đoạn trích và file gốc sẽ bị xóa và không thể khôi phục.`,
    [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa vĩnh viễn', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await knowledgeAdminService.deletePermanently(document.id); setSelected(null); await load(); }
        catch (e) { Alert.alert('Không xóa được', e instanceof Error ? e.message : 'Thử lại sau.'); }
        finally { setBusy(false); }
      } },
    ],
  );

  const toggleCategory = async (category: KnowledgeCategory) => {
    try {
      await knowledgeAdminService.setCategoryActive(category.id, !category.active);
      await load();
    } catch (e) {
      Alert.alert('Không cập nhật được danh mục', e instanceof Error ? e.message : 'Thử lại sau.');
    }
  };

  const openUpload = () => {
    setFile(null);
    setRightsConfirmed(false);
    setSportCode(ALL_SPORTS_CODE);
    reset(emptyForm);
    setUploadOpen(true);
  };

  if (!allowed) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.denied}>
          <View style={styles.deniedIcon}><Ionicons name="lock-closed-outline" size={26} color={colors.textSecondary} /></View>
          <Text style={styles.deniedTitle}>Chỉ dành cho quản trị viên và bác sĩ</Text>
          <Pressable onPress={() => navigationService.goBack()} hitSlop={8}>
            <Text style={styles.link}>Quay lại</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={{ paddingTop: insets.top, backgroundColor: colors.surface }}>
        <AdminHeader
          icon="library-outline"
          identity={`${isDoctor ? 'Bác sĩ' : 'Quản trị viên'} · ${username || (isDoctor ? 'doctor' : 'admin')}`}
          onLogout={() => void logout()}
        />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 12) + 104 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={PRIMARY} />}
        keyboardShouldPersistTaps="handled"
      >
        <AdminPageHeading
          title="Dữ liệu kiến thức"
          subtitle="Nhập tài liệu, dẫn nguồn và kiểm duyệt kho RAG."
          action={(
            <View style={styles.headingActions}>
              <Pressable
                onPress={() => void importWhoGuideline()}
                disabled={busy}
                style={[styles.whoButton, busy && styles.dim]}
                accessibilityRole="button"
                accessibilityLabel="Nhập hướng dẫn hoạt động thể chất WHO"
              >
                <Ionicons name="download-outline" size={17} color={colors.primary} />
                <Text style={styles.whoText}>WHO</Text>
              </Pressable>
              <Pressable
                onPress={openUpload}
                style={styles.addButton}
                accessibilityRole="button"
                accessibilityLabel="Nhập tài liệu"
              >
                <Ionicons name="add" size={20} color={colors.textInverse} />
                <Text style={styles.addText}>Nhập</Text>
              </Pressable>
            </View>
          )}
        />

        <StatRow
          items={[
            { label: 'Tổng', value: stats?.total ?? 0, tone: 'primary', icon: 'documents-outline' },
            { label: 'Chờ duyệt', value: stats?.awaitingReview ?? 0, tone: 'warning', icon: 'time-outline' },
            { label: 'Đã duyệt', value: stats?.approved ?? 0, tone: 'success', icon: 'checkmark-circle-outline' },
          ]}
        />
        <StatRow
          items={[
            { label: 'Ngừng dùng', value: stats?.inactive ?? 0, tone: 'muted', icon: 'pause-circle-outline' },
            { label: 'Từ chối', value: stats?.rejected ?? 0, tone: 'error', icon: 'close-circle-outline' },
          ]}
        />

        <View style={styles.block}>
          <Text style={styles.blockLabel}>Kho tài liệu RAG theo module</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {modules.map((module) => (
              <FilterChip
                key={module.code}
                label={`${module.name} · ${module.approvedDocuments}`}
                active={activeModule === module.code}
                onPress={() => { setModuleCode(module.code); setCategoryCode(''); }}
              />
            ))}
          </ScrollView>
          {activeModule ? (
            <Text style={styles.hint} numberOfLines={2}>
              {modules.find((module) => module.code === activeModule)?.description || ''}
            </Text>
          ) : null}
        </View>

        <View style={styles.block}>
          <View style={styles.blockHead}>
            <Text style={styles.blockLabel}>Lọc theo bệnh lý</Text>
            <Text style={styles.blockHint}>Chạm để lọc · chạm lại để bỏ</Text>
          </View>
          <SearchField
            value={diseaseSearch}
            onChangeText={setDiseaseSearch}
            placeholder="Tìm bệnh theo tên hoặc mã (ví dụ: huyết áp)"
            testID="disease-filter-search"
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <FilterChip label="Tất cả bệnh" active={!selectedDisease} onPress={() => setSelectedDisease('')} />
            {filteredDiseases.map((disease) => (
              <FilterChip
                key={disease.code}
                label={disease.name}
                active={selectedDisease === disease.code}
                onPress={() => setSelectedDisease(selectedDisease === disease.code ? '' : disease.code)}
              />
            ))}
          </ScrollView>
          {filteredDiseases.length === 0 ? (
            <Text style={styles.hint}>Không có bệnh nào khớp “{diseaseSearch}”.</Text>
          ) : null}
        </View>

        {selectedDisease ? (
          <View style={styles.diseaseBanner}>
            <Ionicons name="medkit-outline" size={16} color={colors.primary} />
            <Text style={styles.diseaseBannerText} numberOfLines={2}>
              Đang lọc tài liệu của bệnh: {filteredDiseaseName}
            </Text>
          </View>
        ) : (
          <Notice type="info" text="Mỗi module có kho RAG riêng; AI chỉ dùng tài liệu đã duyệt của module đó và tài liệu dùng chung." />
        )}

        <View style={styles.block}>
          <View style={styles.blockHead}>
            <Text style={styles.blockLabel}>Danh mục</Text>
            <Text style={styles.blockHint}>{isAdmin ? 'Chạm để lọc · giữ để bật/tắt' : 'Chạm để lọc'}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <FilterChip label="Tất cả" active={!activeCategoryCode} onPress={() => setCategoryCode('')} />
            {moduleCategories.map((category) => (
              <FilterChip
                key={category.id}
                label={`${category.active ? '' : '⏸ '}${category.name} · ${category.documentCount}`}
                active={activeCategoryCode === category.code}
                onPress={() => setCategoryCode(activeCategoryCode === category.code ? '' : category.code)}
                onLongPress={isAdmin ? () => void toggleCategory(category) : undefined}
                tone={category.active ? 'primary' : 'muted'}
              />
            ))}
          </ScrollView>
        </View>

        <SearchField
          value={searchDraft}
          onChangeText={(value) => {
            setSearchDraft(value);
            if (!value) setQuery('');
          }}
          placeholder="Tìm theo tên bệnh, tài liệu, file hoặc nguồn"
          onSubmitEditing={() => setQuery(searchDraft)}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {STATUSES.map((item) => (
            <FilterChip key={item.value} label={item.label} active={status === item.value} onPress={() => setStatus(item.value)} />
          ))}
        </ScrollView>

        <View style={styles.listHead}>
          <Text style={styles.listTitle}>Tài liệu</Text>
          <StatusPill label={`${visibleDocuments.length}`} tone="muted" />
        </View>

        {queryError ? <Notice type="error" text={queryError instanceof Error ? queryError.message : 'Không thể tải danh sách tài liệu.'} /> : null}

        {documentsLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={PRIMARY} />
            <Text style={styles.hint}>Đang tải danh sách tài liệu…</Text>
          </View>
        ) : visibleDocuments.length === 0 ? (
          <EmptyState
            title="Chưa có tài liệu phù hợp"
            message="Nhập PDF, DOCX, TXT, Markdown, CSV hoặc XLSX để bắt đầu."
          />
        ) : visibleDocuments.map((document) => (
          <DocumentRow
            key={document.id}
            item={document}
            onPress={() => void openDetails(document)}
            onArchive={isAdmin ? () => archive(document) : undefined}
            onToggleActive={isAdmin ? () => void toggleActive(document) : undefined}
          />
        ))}
      </ScrollView>

      <AppModal visible={uploadOpen} animationType="slide" onRequestClose={() => setUploadOpen(false)}>
        <SafeAreaView style={styles.screen}>
          <ModalHeader title="Nhập tài liệu" onClose={() => setUploadOpen(false)} />
          <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <FormField label="Tệp nguồn" hint="PDF, DOCX, TXT, MD, CSV hoặc XLSX · tối đa 5 MB" required>
              <Pressable style={styles.filePicker} onPress={() => void pickFile()} accessibilityRole="button" accessibilityLabel="Chọn tệp nguồn">
                <Ionicons name="cloud-upload-outline" size={22} color={colors.primary} />
                <View style={styles.flex}>
                  <Text style={styles.fileName} numberOfLines={2}>{file?.name || 'Chọn tệp từ thiết bị'}</Text>
                  <Text style={styles.fileMeta}>{file ? formatBytes(file.size || 0) : 'Tệp được lưu riêng trong backend'}</Text>
                </View>
                <Ionicons name="folder-open-outline" size={20} color={colors.textSecondary} />
              </Pressable>
            </FormField>

            <FormField label="Tiêu đề" required error={errors.title?.message}>
              <Controller
                control={control}
                name="title"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput value={value} onChangeText={onChange} onBlur={onBlur} placeholder="Ví dụ: Hướng dẫn dinh dưỡng cơ bản" />
                )}
              />
            </FormField>

            <FormField label="Danh mục" required hint={moduleCategories.length ? undefined : 'Module này chưa có danh mục.'}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {moduleCategories.map((category) => (
                  <FilterChip key={category.code} label={category.name} active={uploadCategoryCode === category.code} onPress={() => setCategoryCode(category.code)} />
                ))}
              </ScrollView>
            </FormField>

            <FormField label="Bệnh lý áp dụng" hint="AI dùng tài liệu này khi tạo lộ trình cho người có bệnh đã chọn.">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                <FilterChip label="Tài liệu chung" active={!diseaseCode} onPress={() => setDiseaseCode('')} />
                {diseases.map((disease) => (
                  <FilterChip key={disease.code} label={disease.name} active={diseaseCode === disease.code} onPress={() => setDiseaseCode(disease.code)} />
                ))}
              </ScrollView>
            </FormField>

            <FormField label="Bộ môn áp dụng" hint="“Tất cả bộ môn” dùng cho mọi môn; “Tài liệu chung” không gắn bộ môn.">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                <FilterChip label={ALL_SPORTS_LABEL} active={sportCode === ALL_SPORTS_CODE} onPress={() => setSportCode(ALL_SPORTS_CODE)} />
                <FilterChip label="Tài liệu chung" active={!sportCode} onPress={() => setSportCode('')} />
                {sports.map((sport) => (
                  <FilterChip key={sport.code} label={sport.name} active={sportCode === sport.code} onPress={() => setSportCode(sport.code)} />
                ))}
              </ScrollView>
            </FormField>

            <FormField label="Loại tài liệu">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {TYPES.map((type) => (
                  <FilterChip key={type.value} label={type.label} active={documentType === type.value} onPress={() => setValue('documentType', type.value as UploadForm['documentType'], { shouldDirty: true })} />
                ))}
              </ScrollView>
            </FormField>

            <FormField label="Mô tả" error={errors.description?.message}>
              <Controller
                control={control}
                name="description"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput value={value} onChangeText={onChange} onBlur={onBlur} placeholder="Tóm tắt nội dung và phạm vi áp dụng" multiline />
                )}
              />
            </FormField>

            <FormField label="Tổ chức / tác giả nguồn" error={errors.sourceOrganization?.message}>
              <Controller
                control={control}
                name="sourceOrganization"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput value={value} onChangeText={onChange} onBlur={onBlur} placeholder="Tên tổ chức hoặc tác giả" />
                )}
              />
            </FormField>

            <FormField label="URL / DOI nguồn" error={errors.sourceUrl?.message}>
              <Controller
                control={control}
                name="sourceUrl"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput value={value} onChangeText={onChange} onBlur={onBlur} placeholder="https://…" autoCapitalize="none" />
                )}
              />
            </FormField>

            <FormField label="Giấy phép / quyền sử dụng" required error={errors.licenseName?.message}>
              <Controller
                control={control}
                name="licenseName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput value={value} onChangeText={onChange} onBlur={onBlur} placeholder="Ví dụ: CC BY 4.0" />
                )}
              />
            </FormField>

            <Pressable
              onPress={() => setRightsConfirmed((value) => !value)}
              style={styles.rightsConsent}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: rightsConfirmed }}
            >
              <View style={[styles.consentBox, rightsConfirmed && styles.consentBoxChecked]}>
                {rightsConfirmed ? <Ionicons name="checkmark" size={14} color={colors.textInverse} /> : null}
              </View>
              <Text style={styles.rightsText}>Tôi có quyền sử dụng tài liệu và xác nhận tài liệu không chứa hồ sơ sức khỏe định danh.</Text>
            </Pressable>

            <PrimaryAction
              label="Tải lên và trích xuất"
              icon="cloud-upload-outline"
              loading={busy}
              disabled={!rightsConfirmed}
              onPress={() => void uploadDocument()}
            />
          </ScrollView>
        </SafeAreaView>
      </AppModal>

      <AppModal visible={Boolean(selected)} animationType="slide" onRequestClose={() => setSelected(null)}>
        <SafeAreaView style={styles.screen}>
          {selected && (
            <>
              <ModalHeader title="Chi tiết tài liệu" onClose={() => setSelected(null)} />
              {busy ? (
                <ActivityIndicator style={styles.detailLoading} color={PRIMARY} />
              ) : (
                <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
                  <View style={styles.detailHead}>
                    <View style={styles.badgeRow}>
                      <DocumentStatus status={selected.status} />
                      <StatusPill label={selected.active ? 'Đang dùng' : 'Ngừng dùng'} tone={selected.active ? 'success' : 'muted'} />
                    </View>
                    <Text style={styles.detailTitle}>{selected.title}</Text>
                    <Text style={styles.fileMeta} numberOfLines={2}>{selected.originalFilename} · {formatBytes(selected.fileSizeBytes)}</Text>
                  </View>

                  <SectionCard title="Thông tin" icon="document-text-outline">
                    <View style={styles.factsRow}>
                      <Fact label="Danh mục" value={selected.categoryName} />
                      <Fact label="Loại" value={typeLabel(selected.documentType)} />
                      <Fact label="Đoạn trích" value={`${selected.chunkCount}`} />
                      <Fact label="MIME phát hiện" value={selected.detectedMime} />
                      {selected.sourceOrganization ? <Fact label="Nguồn" value={selected.sourceOrganization} /> : null}
                      {selected.sourceUrl ? <Fact label="URL / DOI" value={selected.sourceUrl} /> : null}
                      {selected.licenseName ? <Fact label="Giấy phép" value={selected.licenseName} /> : null}
                    </View>
                    {!selected.licenseName ? <Text style={styles.warningText}>Chưa ghi thông tin giấy phép.</Text> : null}
                    <View style={styles.hashBox}>
                      <Text style={styles.hashLabel}>SHA-256</Text>
                      <Text selectable style={styles.hashText}>{selected.fileSha256}</Text>
                    </View>
                  </SectionCard>

                  <SectionCard title="Liên kết" icon="link-outline">
                    <View style={styles.linkBlock}>
                      <Fact label="Bệnh lý áp dụng" value={selected.diseaseName || 'Tài liệu chung'} />
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                        <FilterChip label="Tài liệu chung" active={!selected.diseaseCode} onPress={() => void linkDisease(null)} />
                        {diseases.map((disease) => (
                          <FilterChip key={disease.code} label={disease.name} active={selected.diseaseCode === disease.code} onPress={() => void linkDisease(disease.code)} />
                        ))}
                      </ScrollView>
                      {linking ? <ActivityIndicator color={PRIMARY} /> : null}
                    </View>
                    <View style={styles.linkBlock}>
                      <Fact label="Bộ môn áp dụng" value={selected.sportName || 'Tài liệu chung'} />
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                        <FilterChip label="Tài liệu chung" active={!selected.sportCode} onPress={() => void linkSport(null)} />
                        <FilterChip label={ALL_SPORTS_LABEL} active={selected.sportCode === ALL_SPORTS_CODE} onPress={() => void linkSport(ALL_SPORTS_CODE)} />
                        {sports.map((sport) => (
                          <FilterChip key={sport.code} label={sport.name} active={selected.sportCode === sport.code} onPress={() => void linkSport(sport.code)} />
                        ))}
                      </ScrollView>
                      {linkingSport ? <ActivityIndicator color={PRIMARY} /> : null}
                    </View>
                  </SectionCard>

                  {selected.description ? (
                    <SectionCard title="Mô tả" icon="information-circle-outline">
                      <Text style={styles.detailDescription}>{selected.description}</Text>
                    </SectionCard>
                  ) : null}

                  <SectionCard title="Nội dung trích xuất" icon="reader-outline">
                    <ScrollView style={styles.previewScroll} nestedScrollEnabled showsVerticalScrollIndicator>
                      <Text selectable style={styles.previewText}>{selected.extractedText || 'Không có văn bản.'}</Text>
                    </ScrollView>
                  </SectionCard>

                  <SectionCard title="Lịch sử" icon="time-outline">
                    {audit.length === 0 ? <Text style={styles.hint}>Chưa có hoạt động.</Text> : audit.map((event) => (
                      <View key={event.id} style={styles.auditRow}>
                        <View style={styles.auditDot} />
                        <View style={styles.flex}>
                          <Text style={styles.auditAction}>{event.action}</Text>
                          <Text style={styles.auditMeta}>Admin #{event.actorId} · {new Date(event.createdAt).toLocaleString('vi-VN')}</Text>
                          {event.details ? <Text style={styles.auditMeta}>{event.details}</Text> : null}
                        </View>
                      </View>
                    ))}
                  </SectionCard>

                  {selected.status === 'REVIEW' ? (
                    <SectionCard title="Kiểm duyệt" icon="shield-checkmark-outline">
                      <FormField label="Ghi chú duyệt / lý do từ chối" hint="Bắt buộc khi từ chối.">
                        <FormInput value={reviewNote} placeholder="Nhập ghi chú…" onChangeText={setReviewNote} multiline />
                      </FormField>
                      <View style={styles.reviewActions}>
                        <Pressable disabled={busy} onPress={() => void review('REJECT')} style={styles.rejectButton} accessibilityRole="button" accessibilityLabel="Từ chối tài liệu">
                          <Ionicons name="close-circle-outline" size={18} color={colors.error} />
                          <Text style={styles.rejectText}>Từ chối</Text>
                        </Pressable>
                        <Pressable disabled={busy} onPress={() => void review('APPROVE')} style={styles.approveButton} accessibilityRole="button" accessibilityLabel="Duyệt nội dung">
                          <Ionicons name="checkmark-circle-outline" size={18} color={colors.textInverse} />
                          <Text style={styles.approveText}>Duyệt</Text>
                        </Pressable>
                      </View>
                    </SectionCard>
                  ) : null}

                  {isAdmin ? (
                    <SectionCard title="Quản lý" icon="settings-outline">
                      <View style={styles.adminActions}>
                        <Pressable onPress={() => void toggleActive(selected)} style={styles.secondaryButton} accessibilityRole="button" accessibilityLabel={selected.active ? 'Ngừng sử dụng tài liệu' : 'Dùng lại tài liệu'}>
                          <Ionicons name={selected.active ? 'pause-circle-outline' : 'play-circle-outline'} size={18} color={colors.textPrimary} />
                          <Text style={styles.secondaryText}>{selected.active ? 'Ngừng dùng' : 'Dùng lại'}</Text>
                        </Pressable>
                        <Pressable onPress={() => archive(selected)} style={styles.secondaryButton} accessibilityRole="button" accessibilityLabel="Lưu trữ tài liệu">
                          <Ionicons name="archive-outline" size={18} color={colors.textPrimary} />
                          <Text style={styles.secondaryText}>Lưu trữ</Text>
                        </Pressable>
                      </View>
                      <Pressable onPress={() => deletePermanently(selected)} style={styles.deleteButton} accessibilityRole="button" accessibilityLabel="Xóa vĩnh viễn tài liệu">
                        <Ionicons name="trash-outline" size={17} color={colors.error} />
                        <Text style={styles.deleteText}>Xóa vĩnh viễn</Text>
                      </Pressable>
                    </SectionCard>
                  ) : null}
                </ScrollView>
              )}
            </>
          )}
        </SafeAreaView>
      </AppModal>
    </View>
  );
}

function DocumentRow({ item, onPress, onArchive, onToggleActive }: { item: KnowledgeDocument; onPress: () => void; onArchive?: () => void; onToggleActive?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Xem tài liệu ${item.title}`}>
      <SectionCard>
        <View style={styles.docHead}>
          <View style={styles.docIcon}><Ionicons name="document-text-outline" size={19} color={colors.primary} /></View>
          <View style={styles.flex}>
            <Text style={styles.docTitle} numberOfLines={2}>{item.title}</Text>
            <Text style={styles.docMeta} numberOfLines={1}>
              {item.sportName ? `${item.sportName} · ` : ''}{item.diseaseName ? `${item.diseaseName} · ` : ''}{item.categoryName}
            </Text>
            <Text style={styles.docMeta} numberOfLines={1}>{item.originalFilename}</Text>
          </View>
          {onToggleActive ? (
            <Pressable onPress={(event) => { event.stopPropagation(); onToggleActive(); }} hitSlop={6} style={styles.rowAction} accessibilityRole="button" accessibilityLabel={item.active ? 'Ngừng sử dụng tài liệu' : 'Dùng lại tài liệu'}>
              <Ionicons name={item.active ? 'pause-circle-outline' : 'play-circle-outline'} size={21} color={item.active ? colors.textSecondary : colors.success} />
            </Pressable>
          ) : null}
          {onArchive ? (
            <Pressable onPress={(event) => { event.stopPropagation(); onArchive(); }} hitSlop={6} style={styles.rowAction} accessibilityRole="button" accessibilityLabel="Lưu trữ tài liệu">
              <Ionicons name="ellipsis-vertical" size={18} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
        <View style={styles.badgeRow}>
          <DocumentStatus status={item.status} />
          {item.active ? null : <StatusPill label="Ngừng dùng" tone="muted" icon="pause-circle" />}
          <StatusPill label={`${item.chunkCount} đoạn`} tone="muted" />
          <StatusPill label={formatBytes(item.fileSizeBytes)} tone="muted" />
        </View>
      </SectionCard>
    </Pressable>
  );
}

function DocumentStatus({ status }: { status: string }) {
  if (status === 'APPROVED') return <StatusPill label="Đã duyệt" tone="success" icon="checkmark-circle" />;
  if (status === 'REJECTED') return <StatusPill label="Từ chối" tone="error" icon="close-circle" />;
  return <StatusPill label="Chờ duyệt" tone="warning" icon="time" />;
}

function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <View style={styles.modalHeader}>
      <Pressable onPress={onClose} hitSlop={8} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Đóng">
        <Ionicons name="close" size={22} color={colors.textPrimary} />
      </Pressable>
      <Text style={styles.modalTitle} numberOfLines={1}>{title}</Text>
      <View style={styles.iconButton} />
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return <View style={styles.fact}><Text style={styles.factLabel}>{label}</Text><Text selectable style={styles.factValue}>{value}</Text></View>;
}

/** Chuẩn hoá chữ để tìm không dấu: "Tăng huyết áp" khớp "tang huyet ap". */
function normalizeText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
}

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function typeLabel(value: string) { return TYPES.find((type) => type.value === value)?.label || value; }

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },

  denied: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xxl },
  deniedIcon: { width: 56, height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  deniedTitle: { ...typography.heading3, color: colors.textPrimary, textAlign: 'center' },
  link: { color: colors.primary, fontWeight: '700', fontSize: 15 },

  headingActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  whoButton: {
    minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface,
  },
  whoText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  addButton: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    paddingHorizontal: spacing.lg, borderRadius: radius.md, backgroundColor: colors.primary,
  },
  addText: { color: colors.textInverse, fontSize: 14, fontWeight: '700' },
  dim: { opacity: 0.6 },

  block: { gap: spacing.sm },
  blockHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  blockLabel: { ...typography.label, color: colors.textPrimary, fontWeight: '700' },
  blockHint: { ...typography.caption, color: colors.textSecondary },
  hint: { ...typography.caption, color: colors.textSecondary },
  diseaseBanner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  diseaseBannerText: { flex: 1, minWidth: 0, color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  chipRow: { gap: spacing.sm, paddingRight: spacing.md },

  listHead: { marginTop: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  listTitle: { ...typography.heading3, color: colors.textPrimary },
  loading: { minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },

  docHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  docIcon: { width: 38, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  docTitle: { ...typography.heading3, color: colors.textPrimary },
  docMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  rowAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginVertical: -6 },

  modalHeader: {
    minHeight: 56, paddingHorizontal: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  modalTitle: { ...typography.heading3, color: colors.textPrimary, flex: 1, textAlign: 'center' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  modalContent: { padding: spacing.lg, paddingBottom: 40, gap: spacing.md },

  filePicker: {
    minHeight: 64, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong,
  },
  fileName: { ...typography.label, color: colors.textPrimary, fontWeight: '600' },
  fileMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },

  rightsConsent: { minHeight: 44, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  consentBox: {
    width: 22, height: 22, marginTop: 1, borderWidth: 1, borderColor: colors.textTertiary, borderRadius: radius.xs,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
  },
  consentBoxChecked: { borderColor: colors.primary, backgroundColor: colors.primary },
  rightsText: { flex: 1, ...typography.caption, color: colors.textSecondary, lineHeight: 18 },

  detailLoading: { marginTop: spacing.xxxl },
  detailHead: { gap: spacing.sm },
  detailTitle: { ...typography.heading2, color: colors.textPrimary },
  factsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fact: { flexGrow: 1, flexBasis: '44%', minWidth: 0, gap: 2 },
  factLabel: { ...typography.caption, color: colors.textSecondary },
  factValue: { ...typography.label, color: colors.textPrimary, fontWeight: '600' },
  warningText: { ...typography.caption, color: colors.warning },
  hashBox: { padding: spacing.sm, borderRadius: radius.xs, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
  hashLabel: { ...typography.micro, color: colors.textSecondary },
  hashText: { marginTop: spacing.xxs, color: colors.textPrimary, fontSize: 11 },
  linkBlock: { gap: spacing.sm },
  detailDescription: { ...typography.body, color: colors.textSecondary },
  previewScroll: { maxHeight: 300 },
  previewText: {
    color: colors.textPrimary, ...typography.caption, lineHeight: 18,
  },

  auditRow: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  auditDot: { width: 8, height: 8, marginTop: 5, borderRadius: 4, backgroundColor: colors.primary },
  auditAction: { ...typography.label, color: colors.textPrimary, fontWeight: '700' },
  auditMeta: { marginTop: 2, ...typography.caption, color: colors.textSecondary },

  reviewActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  rejectButton: {
    minHeight: 48, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    borderRadius: radius.sm, backgroundColor: colors.errorSoft,
  },
  rejectText: { color: colors.error, fontWeight: '700', fontSize: 14 },
  approveButton: {
    minHeight: 48, flex: 1.4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    borderRadius: radius.sm, backgroundColor: colors.success,
  },
  approveText: { color: colors.textInverse, fontWeight: '700', fontSize: 14 },

  adminActions: { flexDirection: 'row', gap: spacing.sm },
  secondaryButton: {
    minHeight: 48, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface,
  },
  secondaryText: { ...typography.label, color: colors.textPrimary, fontWeight: '600' },
  deleteButton: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    borderRadius: radius.sm, backgroundColor: colors.errorSoft,
  },
  deleteText: { color: colors.error, fontSize: 14, fontWeight: '700' },
});
