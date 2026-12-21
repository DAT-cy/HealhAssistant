import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { DoctorReviewRequest } from '@/api/services/doctor.service';
import AppModal from '@/components/ui/AppModal';
import { Pressable } from '@/components/ui/Pressable';
import DoctorChatThread from '@/features/Health/components/DoctorChatThread';
import { mergeChatMessages } from '@/utils/doctorReview';
import { colors, radius, shadows } from '@/theme/tokens';

interface Props {
  request: DoctorReviewRequest | null;
  visible: boolean;
  onClose: () => void;
  /** Vai trò người đang xem: quyết định bong bóng bên nào là "của mình". */
  viewer: 'DOCTOR' | 'USER';
  onSend: (content: string) => void;
  sending: boolean;
  /** Có được gửi không (yêu cầu đang chờ đúng phía người xem trả lời). */
  canSend: boolean;
}

/**
 * Hội thoại bổ sung thông tin dạng bong bóng chat nổi, dùng chung cho cả bác sĩ và người dùng,
 * thay vì nhúng cả khung chat vào trang. Chỉ chứa hội thoại của đúng yêu cầu đang mở.
 */
export default function ReviewChatModal({ request, visible, onClose, viewer, onSend, sending, canSend }: Props) {
  const { width, height } = useWindowDimensions();
  const chatWidth = Math.min(420, width - 24);
  const chatHeight = Math.min(560, height - 140);
  const isDoctor = viewer === 'DOCTOR';
  const waitingUser = request?.status === 'NEED_MORE_INFO';
  const messages = request ? mergeChatMessages(request) : [];

  const hint = isDoctor
    ? (waitingUser
      ? 'Tin nhắn gửi đi sẽ hiện ngay cho người dùng; họ trả lời xong yêu cầu quay lại cho bạn.'
      : 'Tin nhắn đầu tiên chuyển yêu cầu sang "Chờ bổ sung" và gửi cho người dùng.')
    : (canSend
      ? 'Trả lời bác sĩ ở ô bên dưới, yêu cầu sẽ quay lại cho bác sĩ xem tiếp.'
      : 'Cuộc hội thoại chỉ thuộc về yêu cầu này. Bác sĩ sẽ phản hồi ở đây.');
  const subtitle = isDoctor
    ? `Yêu cầu #${request?.id ?? '—'} · ${waitingUser ? 'Đang chờ người dùng trả lời' : 'Gửi câu hỏi để mở hội thoại'}`
    : `Yêu cầu #${request?.id ?? '—'} · ${canSend ? 'Đang chờ bạn trả lời' : 'Trao đổi với bác sĩ'}`;

  return (
    <AppModal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.bubbleWrap, { width: chatWidth, height: chatHeight }]}>
          <View style={styles.header}>
            <View style={styles.avatar}><Ionicons name="chatbubbles-outline" size={17} color={colors.primary} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.title}>Hội thoại bổ sung thông tin</Text>
              <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Đóng hội thoại" style={styles.iconButton}>
              <Ionicons name="close" size={17} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.hint}>
            <Ionicons name="information-circle-outline" size={13} color={colors.info} />
            <Text style={styles.hintText}>{hint}</Text>
          </View>

          <View style={styles.thread}>
            <DoctorChatThread
              requestId={request?.id ?? 0}
              messages={messages}
              viewer={viewer}
              canSend={Boolean(request) && canSend && !sending}
              sending={sending}
              placeholder={isDoctor ? 'Hỏi thêm người dùng (triệu chứng, thuốc, chỉ số…)' : 'Trả lời bác sĩ (thuốc đang dùng, triệu chứng, chỉ số…)'}
              onSend={onSend}
              fill
              title={isDoctor ? 'Tin nhắn với người dùng' : 'Tin nhắn với bác sĩ'}
              active={visible}
            />
          </View>
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(20, 10, 30, 0.28)' },
  bubbleWrap: { position: 'absolute', right: 12, bottom: 12, padding: 14, gap: 10, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...shadows.modal },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  subtitle: { marginTop: 1, color: colors.textSecondary, fontSize: 11 },
  iconButton: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  hint: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, padding: 8, borderRadius: radius.md, backgroundColor: colors.infoSoft },
  hintText: { flex: 1, color: colors.textSecondary, fontSize: 11, lineHeight: 15 },
  thread: { flex: 1, minHeight: 0 },
});
