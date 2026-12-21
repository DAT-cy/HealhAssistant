import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius } from '@/theme/tokens';

interface Props {
  onPress: () => void;
  /** Số tin nhắn chưa đọc → dấu đỏ ở góc trên bên phải biểu tượng. */
  unread?: number;
  title?: string;
  subtitle?: string;
  testID?: string;
  accessibilityLabel?: string;
}

/**
 * Nút mở hội thoại bổ sung thông tin (bong bóng chat nổi) kèm dấu đỏ báo tin nhắn mới,
 * dùng chung cho màn bác sĩ và màn người dùng.
 */
export default function ChatLauncher({ onPress, unread = 0, title = 'Hội thoại bổ sung thông tin', subtitle, testID, accessibilityLabel }: Props) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `${title}${unread ? `, ${unread} tin nhắn mới` : ''}`}
      style={styles.launcher}
    >
      <View style={styles.iconWrap}>
        <Ionicons name="chatbubbles-outline" size={18} color={colors.primary} />
        {unread > 0 ? (
          <View style={styles.badge} testID={testID ? `${testID}-badge` : undefined}>
            <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>
          {subtitle ?? (unread ? `${unread} tin nhắn mới · mở để xem và trả lời` : 'Mở khung chat để trao đổi')}
        </Text>
      </View>
      <Ionicons name="open-outline" size={16} color={colors.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  launcher: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.primarySoft },
  iconWrap: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, right: -7, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.error },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  title: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', marginBottom: 2 },
  subtitle: { color: colors.textSecondary, fontSize: 11, lineHeight: 16 },
});
