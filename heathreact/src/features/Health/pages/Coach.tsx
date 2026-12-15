import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import SoftCard from '@/components/ui/SoftCard';
import Badge from '@/components/ui/Badge';
import TypingIndicator from '@/components/ui/TypingIndicator';
import { AppInput } from '@/components/ui/AppInput';
import { ApiError } from '@/api/client';
import { PersonalDocument, PersonalProfileInput, personalAssistantService } from '@/api/services/personal-assistant.service';
import { chatService, CoachChatMessage, CoachChatThread } from '@/api/services/chat.service';
import { coachService, PlanReschedulePreview } from '@/api/services/coach.service';
import { colors, radius, screenPadding, spacing, typography } from '@/theme/tokens';

type Tab = 'chat' | 'documents' | 'profile';
const emptyProfile: PersonalProfileInput = {
  fitnessGoal: '', currentCondition: '', fitnessLevel: '', dietPreferences: '', dailyRoutine: '',
  availableTrainingTime: '', availableEquipment: '', healthLimits: '', personalRules: '', additionalGuidance: '',
};
const profileFields: { key: keyof PersonalProfileInput; label: string; placeholder: string; required?: boolean }[] = [
  { key: 'fitnessGoal', label: 'Mục tiêu tập luyện', placeholder: 'Ví dụ: cải thiện sức bền', required: true },
  { key: 'currentCondition', label: 'Thể trạng hiện tại', placeholder: 'Thông tin bạn muốn chia sẻ' },
  { key: 'fitnessLevel', label: 'Trình độ', placeholder: 'Mới bắt đầu, trung bình...' },
  { key: 'dietPreferences', label: 'Sở thích ăn uống', placeholder: 'Món thích, chế độ ăn...' },
  { key: 'dailyRoutine', label: 'Lịch sinh hoạt', placeholder: 'Giờ ngủ, giờ làm...' },
  { key: 'availableTrainingTime', label: 'Thời gian có thể tập', placeholder: 'Các ngày và khung giờ' },
  { key: 'availableEquipment', label: 'Thiết bị tập', placeholder: 'Tạ, thảm, không có...' },
  { key: 'healthLimits', label: 'Giới hạn sức khỏe', placeholder: 'Tùy chọn, chỉ nhập điều cần thiết' },
  { key: 'personalRules', label: 'Nguyên tắc cho trợ lý', placeholder: 'Ví dụ: ưu tiên bài tập tại nhà' },
  { key: 'additionalGuidance', label: 'Hướng dẫn bổ sung', placeholder: 'Thông tin khác bạn muốn trợ lý lưu ý' },
];

const QUICK_SUGGESTIONS = [
  'Hôm nay tôi nên tập gì?',
  'Tạo thực đơn cho tuần này',
  'Gợi ý bài tập phù hợp',
  'Cải thiện giấc ngủ của tôi',
  'Kiểm tra dinh dưỡng của tôi',
];

export default function CoachPage() {
  const [tab, setTab] = useState<Tab>('chat');
  const [profile, setProfile] = useState<PersonalProfileInput>(emptyProfile);
  const [documents, setDocuments] = useState<PersonalDocument[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [threadId, setThreadId] = useState<string>();
  const [messages, setMessages] = useState<CoachChatMessage[]>([]);
  const [threads, setThreads] = useState<CoachChatThread[]>([]);
  const [proposal, setProposal] = useState<PlanReschedulePreview | null>(null);
  const [beforeSlots, setBeforeSlots] = useState<Record<number, { activity: string; startTime: string; endTime: string; sessionPeriod: string }>>({});
  const [message, setMessage] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const scrollRef = useRef<ScrollView | null>(null);

  const refreshDocuments = useCallback(async () => setDocuments(await personalAssistantService.listDocuments()), []);
  const refreshThreads = useCallback(async () => setThreads(await chatService.threads()), []);
  useEffect(() => {
    let active = true;
    Promise.all([personalAssistantService.getProfile(), personalAssistantService.listDocuments()]).then(([savedProfile, savedDocs]) => {
      if (!active) return;
      setProfile({ ...emptyProfile, ...Object.fromEntries(Object.entries(savedProfile).filter(([key]) => key in emptyProfile)) } as PersonalProfileInput);
      setDocuments(savedDocs);
    }).catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'Không tải được dữ liệu trợ lý.'); });
    return () => { active = false; };
  }, []);
  useEffect(() => { void chatService.threads().then(setThreads).catch(() => undefined); }, []);

  const run = async (task: () => Promise<void>, success?: string) => {
    setBusy(true); setError(''); setNotice('');
    try { await task(); if (success) setNotice(success); }
    catch (e) { setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Không thể hoàn thành thao tác.'); }
    finally { setBusy(false); }
  };
  const saveProfile = () => run(async () => {
    const result = await personalAssistantService.saveProfile(profile);
    setProfile({ ...emptyProfile, ...Object.fromEntries(Object.entries(result).filter(([key]) => key in emptyProfile)) } as PersonalProfileInput);
  }, 'Đã lưu hồ sơ trợ lý.');
  const uploadPdf = () => run(async () => {
    const selected = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
    if (selected.canceled) return;
    const file = selected.assets[0];
    const title = docTitle.trim() || file.name.replace(/\.pdf$/i, '');
    const result = await personalAssistantService.uploadPdf({ uri: file.uri, name: file.name, mimeType: file.mimeType }, title);
    setDocTitle(''); await refreshDocuments();
    if (result.status === 'FAILED') setError(result.processingError || 'Không thể xử lý PDF.');
  });
  const saveText = () => run(async () => {
    if (!docTitle.trim()) throw new Error('Nhập tiêu đề tài liệu.');
    const editingDocument = documents.find(item => item.id === editingId);
    if (editingDocument?.sourceType === 'PDF') await personalAssistantService.updateMetadata(editingDocument.id, docTitle.trim(), editingDocument.description || '');
    else if (!docContent.trim()) throw new Error('Nhập nội dung tài liệu.');
    else if (editingId) await personalAssistantService.updateText(editingId, docTitle.trim(), docContent.trim());
    else await personalAssistantService.createText(docTitle.trim(), docContent.trim());
    setEditingId(null); setDocTitle(''); setDocContent(''); await refreshDocuments();
  }, 'Đã lưu nội dung tài liệu.');
  const editText = (item: PersonalDocument) => run(async () => {
    if (item.sourceType === 'PDF') {
      const title = item.title;
      setEditingId(item.id); setDocTitle(title);
      await personalAssistantService.updateMetadata(item.id, title, item.description || '');
      setNotice('Có thể sửa tiêu đề và mô tả PDF. Nội dung PDF không chỉnh sửa được.');
      return;
    }
    const text = await personalAssistantService.getText(item.id);
    setEditingId(item.id); setDocTitle(item.title); setDocContent(text); setTab('documents');
  });
  const removeDocument = (item: PersonalDocument) => Alert.alert('Xóa tài liệu?', `Xóa “${item.title}” khỏi trợ lý cá nhân?`, [
    { text: 'Hủy', style: 'cancel' },
    { text: 'Xóa', style: 'destructive', onPress: () => void run(async () => { await personalAssistantService.removeDocument(item.id); await refreshDocuments(); }, 'Đã xóa tài liệu.') },
  ]);
  const retryDocument = (id: number) => run(async () => { await personalAssistantService.retry(id); await refreshDocuments(); });
  const send = () => run(async () => {
    if (!message.trim()) return;
    const question = message.trim(); setMessage('');
    const response = await chatService.send(question, threadId);
    setThreadId(response.threadId); setProposal(response.scheduleProposal);
    if (response.scheduleProposal) {
      const current = await coachService.schedule(response.scheduleProposal.roadmapId);
      setBeforeSlots(Object.fromEntries(current.map(slot => [slot.id, { activity: slot.activity, startTime: slot.startTime, endTime: slot.endTime, sessionPeriod: slot.sessionPeriod }])));
    }
    const history = await chatService.history(response.threadId);
    if (response.references.length) {
      const lastAssistant = history.findLastIndex(item => item.role === 'ASSISTANT');
      if (lastAssistant >= 0) history[lastAssistant] = { ...history[lastAssistant], references: response.references };
    }
    setMessages(history);
    await refreshThreads();
  });
  const fillSuggestion = (question: string) => { setMessage(question); };
  const openThread = (thread: CoachChatThread) => run(async () => {
    setThreadId(thread.threadId); setMessages(await chatService.history(thread.threadId)); setProposal(null);
  });
  const newThread = () => { setThreadId(undefined); setMessages([]); setProposal(null); setError(''); setNotice(''); };
  const deleteCurrentThread = () => {
    if (!threadId) return;
    Alert.alert('Xóa hội thoại?', 'Lịch sử hội thoại này sẽ bị xóa khỏi tài khoản.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => void run(async () => {
        await chatService.deleteThread(threadId); setThreadId(undefined); setMessages([]); setProposal(null); await refreshThreads();
      }, 'Đã xóa hội thoại.') },
    ]);
  };
  const confirmSchedule = () => run(async () => {
    if (!proposal) return;
    const result = await chatService.confirmProposal(proposal.previewId);
    setProposal(result);
    setNotice(result.status === 'ACCEPTED' ? 'Đã áp dụng lịch mới.' : 'Backend chưa xác nhận áp dụng lịch.');
  });
  const rejectSchedule = () => run(async () => {
    if (!proposal) return;
    const result = await chatService.rejectProposal(proposal.previewId);
    setProposal(result); setNotice('Đã từ chối đề xuất; lịch không thay đổi.');
  });

  const statusColor = (status: PersonalDocument['status']) => status === 'COMPLETED' ? colors.success : status === 'FAILED' ? colors.error : colors.warning;

  return (
    <Screen title="AI Coach" subtitle="Trợ lý có ngữ cảnh riêng cho bạn" activeTab="Coach">
      {/* Segmented control */}
      <View style={styles.segmented}>
        {([['chat', 'Chat'], ['documents', 'Tài liệu'], ['profile', 'Hồ sơ']] as const).map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setTab(key)}
            style={({ pressed }) => [styles.segment, tab === key && styles.segmentActive, pressed && styles.pressed]}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }}
          >
            <Text style={[styles.segmentText, tab === key && styles.segmentTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <View style={[styles.notice, { backgroundColor: colors.errorSoft }]}><Ionicons name="alert-circle-outline" size={16} color={colors.error} /><Text style={[styles.noticeText, { color: colors.error }]}>{error}</Text></View> : null}
      {notice ? <View style={[styles.notice, { backgroundColor: colors.successSoft }]}><Ionicons name="checkmark-circle-outline" size={16} color={colors.success} /><Text style={[styles.noticeText, { color: colors.success }]}>{notice}</Text></View> : null}

      {tab === 'profile' ? (
        <>
          <SoftCard tone="ai">
            <View style={styles.aiHeader}>
              <View style={styles.aiIcon}><Ionicons name="sparkles" size={17} color={colors.aiAccent} /></View>
              <View style={styles.aiHeaderCopy}>
                <Text style={styles.aiTitle}>Hồ sơ cá nhân</Text>
                <Text style={styles.aiMeta}>Chỉ nhập thông tin cần thiết. Giới hạn và nguyên tắc cá nhân không thể ghi đè hướng dẫn an toàn.</Text>
              </View>
            </View>
          </SoftCard>
          <Card>
            <View style={{ gap: spacing.md }}>
              {profileFields.map(field => (
                <AppInput
                  key={field.key}
                  label={field.label + (field.required ? ' *' : '')}
                  value={profile[field.key] || ''}
                  onChangeText={value => setProfile(current => ({ ...current, [field.key]: value }))}
                  placeholder={field.placeholder}
                  multiline
                />
              ))}
              <Pressable
                onPress={() => void saveProfile()}
                disabled={busy}
                accessibilityRole="button"
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, busy && styles.disabled]}
              >
                {busy ? <ActivityIndicator size="small" color={colors.textInverse} /> : <Text style={styles.primaryButtonText}>Lưu hồ sơ</Text>}
              </Pressable>
            </View>
          </Card>
        </>
      ) : null}

      {tab === 'documents' ? (
        <>
          <Card>
            <Text style={styles.cardTitle}>Thêm tài liệu</Text>
            <View style={{ gap: spacing.md, marginTop: spacing.md }}>
              <AppInput label="Tiêu đề" value={docTitle} onChangeText={setDocTitle} placeholder="Tên tài liệu" />
              {documents.find(item => item.id === editingId)?.sourceType !== 'PDF' ? (
                <AppInput label="Nội dung dạng text" value={docContent} onChangeText={setDocContent} placeholder="Nhập hướng dẫn, mục tiêu hoặc nội dung cần tham chiếu" multiline />
              ) : (
                <Text style={styles.hint}>PDF chỉ hỗ trợ cập nhật tiêu đề; để thay nội dung hãy xóa và tải lại file.</Text>
              )}
              <View style={styles.rowWrap}>
                <Pressable onPress={() => void saveText()} disabled={busy} style={({ pressed }) => [styles.primaryButton, styles.flexButton, pressed && styles.pressed, busy && styles.disabled]}>
                  <Text style={styles.primaryButtonText}>{editingId ? 'Lưu thay đổi' : 'Lưu text'}</Text>
                </Pressable>
                <Pressable onPress={() => void uploadPdf()} disabled={busy} style={({ pressed }) => [styles.secondaryButton, styles.flexButton, pressed && styles.pressed, busy && styles.disabled]}>
                  <Ionicons name="document-attach-outline" size={17} color={colors.textPrimary} />
                  <Text style={styles.secondaryButtonText}>Chọn PDF</Text>
                </Pressable>
                {editingId ? (
                  <Pressable onPress={() => { setEditingId(null); setDocTitle(''); setDocContent(''); }} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
                    <Text style={styles.secondaryButtonText}>Hủy sửa</Text>
                  </Pressable>
                ) : null}
              </View>
              <Text style={styles.hint}>PDF tối đa 5 MB. File được lưu trong vùng runtime riêng của tài khoản; PDF scan chưa hỗ trợ OCR.</Text>
            </View>
          </Card>
          <Text style={styles.sectionLabel}>Tài liệu của bạn ({documents.length})</Text>
          {documents.length === 0 ? <Card><Text style={styles.hint}>Chưa có tài liệu.</Text></Card> : documents.map(item => (
            <Card key={item.id}>
              <View style={styles.docHeader}>
                <View style={styles.docCopy}>
                  <Text style={styles.docTitle}>{item.title}</Text>
                  <Text style={styles.docMeta}>{item.sourceType} · {item.chunkCount} đoạn</Text>
                </View>
                <Badge label={item.status} tone={item.status === 'COMPLETED' ? 'success' : item.status === 'FAILED' ? 'danger' : 'warning'} />
              </View>
              {item.processingError ? <Text style={styles.docError}>{item.processingError}</Text> : null}
              <View style={[styles.rowWrap, { marginTop: spacing.md }]}>
                <Pressable onPress={() => void editText(item)} style={({ pressed }) => [styles.secondaryButton, styles.flexButton, pressed && styles.pressed]}>
                  <Text style={styles.secondaryButtonText}>{item.sourceType === 'TEXT' ? 'Sửa nội dung' : 'Sửa tiêu đề'}</Text>
                </Pressable>
                {item.status === 'FAILED' ? (
                  <Pressable onPress={() => void retryDocument(item.id)} style={({ pressed }) => [styles.secondaryButton, styles.flexButton, pressed && styles.pressed]}>
                    <Text style={styles.secondaryButtonText}>Thử lại</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={() => removeDocument(item)} style={({ pressed }) => [styles.dangerButton, pressed && styles.pressed]}>
                  <Text style={styles.dangerButtonText}>Xóa</Text>
                </Pressable>
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {tab === 'chat' ? (
        <>
          {/* AI welcome card */}
          <SoftCard tone="ai">
            <View style={styles.aiHeader}>
              <View style={styles.aiIcon}><Ionicons name="sparkles" size={17} color={colors.aiAccent} /></View>
              <View style={styles.aiHeaderCopy}>
                <Text style={styles.aiTitle}>Tư vấn có ngữ cảnh riêng</Text>
                <Text style={styles.aiMeta}>Trợ lý tìm trong hồ sơ và tài liệu của bạn trước, sau đó mới tham khảo Knowledge Base chung.</Text>
              </View>
            </View>
          </SoftCard>

          <View style={styles.rowWrap}>
            <Pressable onPress={newThread} style={({ pressed }) => [styles.secondaryButton, styles.flexButton, pressed && styles.pressed]}>
              <Ionicons name="add" size={17} color={colors.textPrimary} />
              <Text style={styles.secondaryButtonText}>Hội thoại mới</Text>
            </Pressable>
            {threadId ? (
              <Pressable onPress={deleteCurrentThread} style={({ pressed }) => [styles.dangerButton, pressed && styles.pressed]}>
                <Text style={styles.dangerButtonText}>Xóa hội thoại</Text>
              </Pressable>
            ) : null}
          </View>

          {threads.length ? (
            <Card>
              <Text style={styles.cardTitle}>Hội thoại gần đây</Text>
              <View style={{ gap: 4, marginTop: spacing.sm }}>
                {threads.slice(0, 5).map(thread => (
                  <Pressable key={thread.threadId} onPress={() => void openThread(thread)} style={({ pressed }) => [styles.threadRow, pressed && styles.pressed]}>
                    <Ionicons name="chatbubble-ellipses-outline" size={15} color={threadId === thread.threadId ? colors.primary : colors.textTertiary} />
                    <Text numberOfLines={1} style={[styles.threadText, threadId === thread.threadId && { color: colors.primary }]}>{thread.lastMessage}</Text>
                  </Pressable>
                ))}
              </View>
            </Card>
          ) : null}

          {messages.length === 0 ? (
            <Card>
              <Text style={styles.cardTitle}>Gợi ý câu hỏi</Text>
              <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
                {QUICK_SUGGESTIONS.map(question => (
                  <Pressable key={question} onPress={() => fillSuggestion(question)} style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
                    <Ionicons name="arrow-forward-circle-outline" size={17} color={colors.aiAccent} />
                    <Text style={styles.suggestionText}>{question}</Text>
                  </Pressable>
                ))}
              </View>
            </Card>
          ) : null}

          {/* Chat messages */}
          {messages.map(item => {
            const isUser = item.role === 'USER';
            return (
              <View key={item.id} style={[styles.bubbleRow, isUser && styles.bubbleRowUser]}>
                {!isUser ? (
                  <View style={styles.botAvatar}>
                    <Ionicons name="sparkles" size={14} color={colors.aiAccent} />
                  </View>
                ) : null}
                <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleBot]}>
                  <Text style={styles.bubbleLabel}>{isUser ? 'Bạn' : 'Trợ lý AI'}</Text>
                  <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>{item.message}</Text>
                  {item.sources?.length || item.references?.length ? (
                    <View style={styles.sourceBox}>
                      <Text style={styles.sourceTitle}>Nguồn đã truy xuất</Text>
                      {item.sources?.map((source, idx) => (
                        <Text key={`${source.documentId}-${source.chunkIndex}-${idx}`} style={styles.sourceText}>
                          {source.sourceType === 'PERSONAL_DOCUMENT' ? 'Tài liệu cá nhân' : 'Knowledge Base'}: {source.title} · đoạn {source.chunkIndex + 1}
                        </Text>
                      ))}
                      {item.references?.map((source, idx) => (
                        <Text key={`ref-${source.title}-${idx}`} style={styles.sourceText}>
                          {source.title}{source.organization ? ` · ${source.organization}` : ''}{source.chunk ? ` · đoạn ${source.chunk}` : ''}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })}

          {busy && messages.length ? (
            <View style={styles.bubbleRow}>
              <View style={styles.botAvatar}><Ionicons name="sparkles" size={14} color={colors.aiAccent} /></View>
              <View style={[styles.bubble, styles.bubbleBot]}><TypingIndicator /></View>
            </View>
          ) : null}

          {proposal ? (
            <Card style={styles.proposalCard}>
              <Text style={styles.cardTitle}>Đề xuất lịch · {proposal.status}</Text>
              <Text style={styles.proposalSummary}>{proposal.summary}</Text>
              {proposal.changes.map((change, i) => {
                const before = beforeSlots[change.slotId];
                return (
                  <View key={`${change.slotId}-${i}`} style={styles.changeRow}>
                    <Text style={styles.changeBefore}>
                      Trước: {before ? `${before.activity} · ${before.sessionPeriod} ${before.startTime}-${before.endTime}` : `Hoạt động #${change.slotId}`}
                    </Text>
                    <Text style={styles.changeAfter}>
                      Sau: {change.action === 'CANCEL' ? 'Hủy hoạt động' : `${change.activity} · ${change.sessionPeriod} ${change.startTime}-${change.endTime}`}
                    </Text>
                    <Text style={styles.changeReason}>{change.reason}</Text>
    </View>
  );
              })}
              {proposal.safetyNotes.map((note, i) => <Text key={`note-${i}`} style={styles.safetyNote}>{note}</Text>)}
              {proposal.status === 'PENDING' ? (
                <View style={styles.rowWrap}>
                  <Pressable onPress={() => void confirmSchedule()} style={({ pressed }) => [styles.primaryButton, styles.flexButton, pressed && styles.pressed]}>
                    <Text style={styles.primaryButtonText}>Áp dụng lịch</Text>
                  </Pressable>
                  <Pressable onPress={() => void rejectSchedule()} style={({ pressed }) => [styles.secondaryButton, styles.flexButton, pressed && styles.pressed]}>
                    <Text style={styles.secondaryButtonText}>Từ chối</Text>
                  </Pressable>
                </View>
              ) : null}
            </Card>
          ) : null}

          {/* Input */}
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
            <View style={styles.composer}>
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Hỏi về mục tiêu, lịch tập hoặc dinh dưỡng..."
                placeholderTextColor={colors.textTertiary}
                multiline
                style={styles.composerInput}
                accessibilityLabel="Nhập câu hỏi cho trợ lý"
              />
              <Pressable
                onPress={() => void send()}
                disabled={busy || !message.trim()}
                accessibilityRole="button"
                accessibilityLabel="Gửi câu hỏi"
                style={({ pressed }) => [styles.sendButton, (busy || !message.trim()) && styles.disabled, pressed && styles.pressed]}
              >
                <Ionicons name="send" size={18} color={colors.textInverse} />
    </Pressable>
            </View>
          </KeyboardAvoidingView>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.45 },
  segmented: { flexDirection: 'row', backgroundColor: colors.secondarySoft, padding: 4, borderRadius: radius.lg, gap: 3 },
  segment: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  segmentActive: { backgroundColor: colors.surface },
  segmentText: { ...typography.label, color: colors.textSecondary },
  segmentTextActive: { color: colors.textPrimary, fontWeight: '700' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
  noticeText: { flex: 1, ...typography.caption, lineHeight: 17 },
  aiHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  aiIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  aiHeaderCopy: { flex: 1, minWidth: 0 },
  aiTitle: { ...typography.heading3, color: colors.textPrimary },
  aiMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 4, lineHeight: 17 },
  cardTitle: { ...typography.heading3, color: colors.textPrimary },
  sectionLabel: { ...typography.heading3, color: colors.textPrimary, marginTop: spacing.sm },
  hint: { ...typography.caption, color: colors.textSecondary, lineHeight: 17 },
  rowWrap: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  flexButton: { flexGrow: 1, flexBasis: '30%' },
  primaryButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.primary },
  primaryButtonText: { ...typography.label, color: colors.textInverse, fontWeight: '700' },
  secondaryButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.secondarySoft },
  secondaryButtonText: { ...typography.label, color: colors.textPrimary, fontWeight: '600' },
  dangerButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.errorSoft },
  dangerButtonText: { ...typography.label, color: colors.error, fontWeight: '600' },
  threadRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 7 },
  threadText: { flex: 1, ...typography.body, color: colors.textPrimary },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface },
  suggestionText: { flex: 1, ...typography.body, color: colors.aiAccent },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  bubbleRowUser: { justifyContent: 'flex-end' },
  botAvatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.aiAccentSoft },
  bubble: { maxWidth: '86%', padding: spacing.md, borderRadius: radius.xl },
  bubbleBot: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xs },
  bubbleUser: { backgroundColor: colors.primary, borderTopRightRadius: radius.xs },
  bubbleLabel: { ...typography.micro, color: colors.textTertiary, marginBottom: 4 },
  bubbleText: { ...typography.body, color: colors.textPrimary, lineHeight: 21 },
  bubbleTextUser: { color: colors.textInverse },
  sourceBox: { marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 4 },
  sourceTitle: { ...typography.micro, color: colors.textSecondary },
  sourceText: { ...typography.caption, color: colors.aiAccent },
  proposalCard: { borderWidth: 1, borderColor: colors.borderStrong },
  proposalSummary: { ...typography.body, color: colors.textPrimary, marginTop: 6 },
  changeRow: { paddingVertical: spacing.sm, marginTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  changeBefore: { ...typography.caption, color: colors.textSecondary },
  changeAfter: { ...typography.label, color: colors.textPrimary, marginTop: 3 },
  changeReason: { ...typography.caption, color: colors.textSecondary, marginTop: 3 },
  safetyNote: { ...typography.caption, color: colors.warning, marginTop: 4 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  composerInput: { flex: 1, maxHeight: 110, minHeight: 40, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, ...typography.body, color: colors.textPrimary },
  sendButton: { width: 44, height: 44, borderRadius: radius.lg, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  docHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  docCopy: { flex: 1, minWidth: 0 },
  docTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  docMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 3 },
  docError: { ...typography.caption, color: colors.error, marginTop: spacing.sm },
  unused: { paddingHorizontal: screenPadding },
});
