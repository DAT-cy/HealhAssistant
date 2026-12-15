import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import SectionHeader from '@/components/ui/SectionHeader';
import { Pressable } from '@/components/ui/Pressable';
import { profileService } from '@/api/services/profile.service';
import { colors, radius, spacing, typography } from '@/theme/tokens';

/** Chăm sóc da – thin client: dùng dữ liệu hồ sơ thật, không tự chẩn đoán tình trạng da. */
type SkinType = 'da dầu' | 'da khô' | 'da hỗn hợp' | 'da thường' | 'da nhạy cảm';

const routines: Record<SkinType, { morning: string[]; evening: string[] }> = {
  'da dầu': {
    morning: ['Rửa mặt bằng sữa rửa mặt dịu nhẹ (gel)', 'Kem chống nắng kiềm dầu (SPF 30+)'],
    evening: ['Tẩy trang nếu có trang điểm / kem chống nắng', 'Rửa mặt', 'Sản phẩm chứa BHA/AHA 2–3 lần/tuần', 'Dưỡng ẩm dạng gel'],
  },
  'da khô': {
    morning: ['Rửa mặt bằng nước ấm hoặc sữa rửa mặt dưỡng ẩm', 'Serum HA', 'Kem dưỡng ẩm', 'Kem chống nắng'],
    evening: ['Tẩy trang', 'Rửa mặt dịu nhẹ', 'Serum dưỡng ẩm', 'Kem dưỡng đậm đặc'],
  },
  'da hỗn hợp': {
    morning: ['Rửa mặt dịu nhẹ', 'Dưỡng ẩm vùng chữ T dạng nhẹ', 'Kem chống nắng'],
    evening: ['Tẩy trang', 'Rửa mặt', 'Dưỡng ẩm theo vùng (T nhẹ, U đậm hơn)'],
  },
  'da thường': {
    morning: ['Rửa mặt dịu nhẹ', 'Dưỡng ẩm', 'Kem chống nắng'],
    evening: ['Tẩy trang', 'Rửa mặt', 'Dưỡng ẩm'],
  },
  'da nhạy cảm': {
    morning: ['Rửa mặt bằng nước ấm hoặc sản phẩm không mùi', 'Dưỡng ẩm tối giản', 'Chống nắng vật lý'],
    evening: ['Tẩy trang dịu', 'Rửa mặt không xà phòng', 'Dưỡng ẩm phục hồi (ceramide)'],
  },
};

export default function Beauty() {
  const [skinType, setSkinType] = useState<SkinType | null>(null);
  const profileQuery = useQuery({ queryKey: ['profile', 'me'], queryFn: profileService.getMine, retry: 1 });
  const allergies = profileQuery.data?.allergies?.trim();
  const routine = skinType ? routines[skinType] : null;

  return (
    <Screen title="Chăm sóc da" subtitle="Quy trình dưỡng da tham khảo · không thay thế bác sĩ" activeTab="Beauty" showBack>
      {profileQuery.isPending ? <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} /> : null}

      {allergies ? (
        <Card style={styles.alertCard}>
          <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
          <Text style={styles.alertText}>Hồ sơ của bạn ghi nhận dị ứng: {allergies}. Kiểm tra thành phần sản phẩm trước khi dùng.</Text>
        </Card>
      ) : null}

      <SectionHeader title="Loại da của bạn" subtitle="Chọn để xem quy trình gợi ý" />
      <View style={styles.chipRow}>
        {(Object.keys(routines) as SkinType[]).map((type) => (
          <Pressable
            key={type}
            onPress={() => setSkinType(type)}
            accessibilityRole="radio"
            accessibilityState={{ selected: skinType === type }}
            style={[styles.chip, skinType === type && styles.chipActive]}
          >
            <Text style={[styles.chipText, skinType === type && { color: colors.primary }]}>{type}</Text>
          </Pressable>
        ))}
      </View>

      {routine ? (
        <>
          <Card style={styles.routineCard}>
            <Text style={styles.routineTitle}>Buổi sáng</Text>
            {routine.morning.map((step, index) => (
              <View key={step} style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{index + 1}</Text></View>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </Card>
          <Card style={styles.routineCard}>
            <Text style={styles.routineTitle}>Buổi tối</Text>
            {routine.evening.map((step, index) => (
              <View key={step} style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{index + 1}</Text></View>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </Card>
        </>
      ) : (
        <Text style={styles.helper}>Chọn loại da ở trên để xem quy trình dưỡng da sáng/tối.</Text>
      )}

      <SectionHeader title="Lưu ý an toàn" />
      <Card>
        <Text style={styles.tip}>• Thử sản phẩm mới ở vùng da nhỏ trong 24 giờ trước khi dùng toàn mặt.</Text>
        <Text style={styles.tip}>• Luôn dùng kem chống nắng khi có AHA/BHA/retinoid.</Text>
        <Text style={styles.tip}>• Da nổi mụn nặng, đau, sưng hoặc lan nhanh: gặp bác sĩ da liễu.</Text>
        <Text style={styles.tip}>• Màn này chỉ là gợi ý tham khảo, không chẩn đoán bệnh da.</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  alertCard: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: colors.errorSoft, borderColor: colors.errorSoft },
  alertText: { flex: 1, color: colors.textPrimary, fontSize: 11, lineHeight: 16 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  routineCard: { gap: spacing.sm },
  routineTitle: { ...typography.heading3, color: colors.textPrimary },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stepNumber: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  stepNumberText: { ...typography.caption, color: colors.primary, fontWeight: '800' },
  stepText: { ...typography.caption, color: colors.textSecondary, lineHeight: 17, flex: 1 },
  helper: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.sm },
  tip: { ...typography.caption, color: colors.textSecondary, lineHeight: 18, marginTop: 4 },
});
