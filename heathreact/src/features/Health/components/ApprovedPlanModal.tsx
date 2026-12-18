import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '@/api/client';
import { coachService, type RoadmapDayDetail } from '@/api/services/coach.service';
import RoadmapReferences from '@/components/common/RoadmapReferences';
import AppModal from '@/components/ui/AppModal';
import { Pressable } from '@/components/ui/Pressable';
import RoadmapDaySchedule from '@/features/Health/components/RoadmapDaySchedule';
import { colors, palette } from '@/theme/tokens';
import { notify } from '@/utils/notify';
import { stripWeekPrefix } from '@/utils/doctorReview';

interface Props {
  requestId: number | null;
  onClose: () => void;
  onActivated: () => void;
}

/** Người dùng chọn 1 trong các phương án bác sĩ đã duyệt, xem lộ trình chi tiết rồi mới kích hoạt. */
export default function ApprovedPlanModal({ requestId, onClose, onActivated }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  // Chỉ sau khi chọn phương án mới sinh lộ trình chi tiết (bước cuối), không gộp làm một.
  const [daysOpen, setDaysOpen] = useState(false);
  const [buildingDays, setBuildingDays] = useState(false);
  const [dayDetails, setDayDetails] = useState<RoadmapDayDetail[] | null>(null);
  const queryClient = useQueryClient();
  const previewQuery = useQuery({
    queryKey: ['approved-preview', requestId],
    queryFn: () => coachService.approvedPreview(requestId!),
    enabled: requestId != null,
    gcTime: 0,
    staleTime: 0,
  });
  const activateMutation = useMutation({
    mutationFn: (index: number) => coachService.activate(previewQuery.data!.previewId!, index, previewQuery.data!.options[index]?.title),
    onSuccess: (_, index) => {
      notify.success('Đã kích hoạt lộ trình bác sĩ duyệt', previewQuery.data?.options[index]?.title);
      setSelected(null);
      setDaysOpen(false);
      setDayDetails(null);
      onActivated();
    },
    onError: (error) => notify.error('Chưa kích hoạt được', error instanceof ApiError ? error.message : 'Vui lòng thử lại.'),
  });
  const options = previewQuery.data?.options ?? [];
  const errorMessage = previewQuery.error instanceof ApiError ? previewQuery.error.message : previewQuery.isError ? 'Không tải được phương án.' : '';
  const previewId = previewQuery.data?.previewId;

  /** Bước cuối: sinh lịch tập chi tiết cho phương án đã chọn trước khi kích hoạt. */
  const buildDays = async () => {
    if (selected == null || !previewId) return;
    setDaysOpen(true);
    const cached = queryClient.getQueryData<RoadmapDayDetail[]>(['roadmap', 'preview-days', previewId, selected]);
    if (cached?.length) { setDayDetails(cached); return; }
    setBuildingDays(true);
    try {
      const details = await coachService.generateDays(previewId, selected);
      queryClient.setQueryData(['roadmap', 'preview-days', previewId, selected], details);
      setDayDetails(details);
    } catch (error) {
      notify.error('Chưa tạo được lộ trình chi tiết', error instanceof ApiError ? error.message : 'Vui lòng thử lại.');
      setDaysOpen(false);
    } finally {
      setBuildingDays(false);
    }
  };

  if (daysOpen) {
    return <AppModal visible={requestId != null} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>LỘ TRÌNH CHI TIẾT · PHƯƠNG ÁN {(selected ?? 0) + 1}</Text>
            <Text style={styles.title}>Xem lịch tập trước khi bắt đầu</Text>
          </View>
          <Pressable testID="approved-days-close" onPress={onClose} accessibilityRole="button" accessibilityLabel="Đóng"><Ionicons name="close" size={24} color={colors.textPrimary} /></Pressable>
        </View>
        {buildingDays ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} /> : null}
        {!buildingDays && dayDetails ? <RoadmapDaySchedule
          days={dayDetails}
          pendingDoctor={false}
          submitting={activateMutation.isPending}
          onBack={() => setDaysOpen(false)}
          onConfirm={() => selected != null && activateMutation.mutate(selected)}
        /> : null}
      </View>
    </AppModal>;
  }

  return (
    <AppModal visible={requestId != null} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>BÁC SĨ ĐÃ DUYỆT · YÊU CẦU #{requestId}</Text>
            <Text style={styles.title}>Chọn phương án để bắt đầu</Text>
          </View>
          <Pressable testID="approved-close" onPress={onClose} accessibilityRole="button" accessibilityLabel="Đóng"><Ionicons name="close" size={24} color={colors.textPrimary} /></Pressable>
        </View>
        {previewQuery.isLoading ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} /> : null}
        {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
        <ScrollView contentContainerStyle={styles.list}>
          {options.map((option, index) => (
            <Pressable key={`${option.title}-${index}`} testID={`approved-option-${index}`} onPress={() => setSelected(index)} accessibilityRole="radio" accessibilityState={{ checked: selected === index }}
              style={[styles.option, selected === index && styles.optionSelected]}>
              <Text style={styles.optionTitle}>Phương án {index + 1}: {option.title}</Text>
              <Text style={styles.body}>{option.overview}</Text>
              {option.weeklyPlan.map((week, weekIndex) => <Text key={weekIndex} style={styles.muted}>Tuần {weekIndex + 1}: {stripWeekPrefix(week)}</Text>)}
              <RoadmapReferences references={option.references} compact />
            </Pressable>
          ))}
        </ScrollView>
        {options.length ? (
          <Pressable testID="approved-build-days" onPress={() => void buildDays()} disabled={selected == null}
            accessibilityRole="button" style={[styles.activate, selected == null && styles.dim]}>
            <Text style={styles.activateText}>Xem lộ trình chi tiết</Text>
          </Pressable>
        ) : null}
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 18, gap: 12, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 8 },
  eyebrow: { color: colors.success, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  title: { marginTop: 4, color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  error: { color: colors.error, fontSize: 13, lineHeight: 19 },
  list: { gap: 10, paddingBottom: 20 },
  option: { gap: 5, padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  body: { color: colors.textPrimary, fontSize: 13, lineHeight: 19 },
  muted: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
  activate: { alignItems: 'center', justifyContent: 'center', height: 50, borderRadius: 14, backgroundColor: colors.primary },
  activateText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  dim: { opacity: 0.5 },
});
