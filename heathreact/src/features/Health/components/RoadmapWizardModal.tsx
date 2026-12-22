import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset } from 'expo-image-picker';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import RoadmapReferences from '@/components/common/RoadmapReferences';
import RoadmapDaySchedule from './RoadmapDaySchedule';
import { postureService } from '@/api/services/posture.service';
import type { PostureImageAssessmentResponse } from '@/api/types';
import { coachService } from '@/api/services/coach.service';
import { Pressable } from '@/components/ui/Pressable';
import ConfirmDialog, { type ConfirmOptions } from '@/components/ui/ConfirmDialog';
import Card from '@/components/ui/Card';
import AppButton from '@/components/ui/AppButton';
import { colors, palette, radius, spacing } from '@/theme/tokens';
import { useRoadmap } from '@/hooks/useRoadmap';
import { usePreviewDays } from '@/features/Health/hooks/useRoadmapDays';
import { useFavoriteActivities } from '@/features/Health/hooks/useFavoriteActivities';
import { useSports } from '@/hooks/useSports';
import type { PlannedActivityType, RoadmapDayDetail, RoadmapSlotRequest, SessionPeriod } from '@/api/services/coach.service';
import { diseaseService } from '@/api/services/disease.service';
import { notify } from '@/utils/notify';
import { profileService } from '@/api/services/profile.service';
import { ApiError } from '@/api/client';
import type { Disease } from '@/api/services/doctor.service';
import { DISPLAY_STEPS, datesToSchedule, dayOfWeekOf, displayStep, goalLabel, upcomingDates, needsConsent, toActivityOptions, applyMealTimesToAll, completeMealTimes, defaultMealTimes, mealTimeError, mealTimesPayload, nutritionModes, nutritionSummary, periods, doctorRoutingNotice, previewOutcome, scheduleError, scheduleMismatch, timeMinutes, weekdays, weeklyMinutes } from './roadmapWizard.utils';
import MealTimeEditor from './MealTimeEditor';
import type { MealTimes, NutritionMode, ActivityOption } from './roadmapWizard.utils';
import { FAVORITE_LABEL_MAX, activityTypeForLabel, activityTypeHint, favoriteError, normalizeLabel, type FavoriteActivity } from '@/features/Health/services/favoriteActivities';

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
interface Props { visible: boolean; onClose: () => void; onCompleted: () => void; goal: string; initialDiseaseCodes?: string[]; /** Id các yêu cầu bác sĩ người dùng đã có, để nhận ra khi backend dùng lại yêu cầu cũ. */ knownRequestIds?: number[]; /** Ngày bắt đầu được gợi ý sẵn (lộ trình tiếp theo bắt đầu sau lộ trình trước). */ initialStartDate?: string | null; /** Mở thẳng từ bước chọn lịch (3), dùng dữ liệu cũ (tên, bệnh lý) thay vì nhập lại từ đầu. */ initialStep?: Step; initialTitle?: string; /** Chế độ "Tạo lộ trình tiếp theo": chỉ 2 bước (bữa ăn, lịch tập) rồi ghép vào lộ trình này. */ mergeIntoRoadmapId?: number }

export default function RoadmapWizardModal({ visible, onClose, onCompleted, goal, initialDiseaseCodes = [], knownRequestIds = [], initialStartDate = null, initialStep, initialTitle = '', mergeIntoRoadmapId }: Props) {
  const insets = useSafeAreaInsets();
  const roadmap = useRoadmap();
  const [step, setStep] = useState<Step>(initialStep ?? 1);
  const [title, setTitle] = useState(initialTitle);
  // Bước 2: kết quả quét tư thế (có thể bỏ qua) – đưa vào ngữ cảnh AI khi lập phương án.
  const [postureSummary, setPostureSummary] = useState('');
  const [diseaseCodes, setDiseaseCodes] = useState<string[]>([]);
  const [weeks, setWeeks] = useState(1);
  // Bước 3 chọn nhiều ngày tập → suy ra các thứ tập trong tuần và ngày bắt đầu (bỏ bước chọn thứ riêng).
  // Ngày tập gợi ý trước: mở thẳng từ bước chọn ngày (3) trở đi thì chọn sẵn tuần kế tiếp để có đủ lịch ăn/tập.
  const seedDates = () => initialStep && initialStep >= 3
    ? upcomingDates(7, initialStartDate ? new Date(`${initialStartDate}T00:00:00`) : new Date())
    : initialStartDate ? [initialStartDate] : [];
  const [selectedDates, setSelectedDates] = useState<string[]>(seedDates);
  const { startDate: firstDate, weekdaysSelected } = useMemo(() => datesToSchedule(selectedDates), [selectedDates]);
  const startDate = firstDate ?? initialStartDate ?? upcomingDates(1)[0];
  // Danh sách ngày để chọn dinh dưỡng: đúng khoảng của lộ trình (startDate + số tuần), không vượt sang
  // tuần sau – backend chỉ giữ ngày ăn trong khoảng này nên chọn ngày ngoài là bữa ăn bị mất khi kích hoạt.
  const nutritionSelectableDates = useMemo(() => {
    const range = upcomingDates(weeks * 7, new Date(`${startDate}T00:00:00`));
    const inRange = new Set(range);
    return [...new Set([...selectedDates.filter((date) => inRange.has(date)), ...range])].sort();
  }, [selectedDates, startDate, weeks]);
  const [weeklySlots, setWeeklySlots] = useState<RoadmapSlotRequest[]>([]);
  // Bước 4 (hiển thị): chế độ dinh dưỡng áp dụng cho những ngày đã chọn (đưa vào ngữ cảnh AI).
  const [nutritionEnabled, setNutritionEnabled] = useState(false);
  const [nutritionMode, setNutritionMode] = useState<NutritionMode>('BALANCED');
  const [nutritionDates, setNutritionDates] = useState<string[]>([]);
  // Giờ 3 bữa theo từng ngày ăn (chỉnh được; có nút áp dụng 1 ngày cho mọi ngày).
  const [mealTimes, setMealTimes] = useState<Record<string, MealTimes>>({});
  const [mealTimeTab, setMealTimeTab] = useState<string | null>(null);
  // Bước 5 (hiển thị): mục tiêu của quá trình (text tự do) gửi kèm AI khi lập 3 phương án.
  const [objective, setObjective] = useState('');
  const [dayTab, setDayTab] = useState(1);
  const [scheduleValidation, setScheduleValidation] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [direction, setDirection] = useState(1);
  const [page, setPage] = useState(0);
  const queryClient = useQueryClient();
  // Bộ môn yêu thích: tự nhập ở bước 5, dùng chung với Cài đặt cá nhân.
  const favorites = useFavoriteActivities();
  // Danh mục bộ môn do Admin quản lý: bước 5 lấy từ API, lỗi mạng thì dùng danh sách mặc định.
  const sports = useSports();
  const activityOptions = useMemo(() => toActivityOptions(sports.sports), [sports.sports]);
  // Bước 9 (lịch chi tiết): AI sinh lịch từng ngày cho phương án đã chọn ở bước 8 (sinh lười, cache theo preview).
  // `dayDetails` đọc từ cache thay vì giữ trong state.
  const previewDaysQuery = usePreviewDays(step === 9 ? roadmap.previewId : null, selected);
  const dayDetails = previewDaysQuery.data ?? null;
  const [loadingDays, setLoadingDays] = useState(false);
  // Người dùng đã bấm Hủy khi đang sinh lịch → lỗi huỷ không báo như lỗi thật.
  const cancelledDays = useRef(false);
  const [confirmingDays, setConfirmingDays] = useState(false);
  // Sau khi gửi bác sĩ: hiện màn hình chờ duyệt thay vì đóng wizard ngay.
  const [sentToDoctor, setSentToDoctor] = useState<{ requestId: number | null; planTitle: string; days: RoadmapDayDetail[]; diseaseCodes: string[]; riskSummary: string | null } | null>(null);
  const [showSentDetails, setShowSentDetails] = useState(false);
  // Hộp thoại xác nhận: Alert.alert không hiện trên bản web nên dùng ConfirmDialog chung.
  const [confirmOptions, setConfirmOptions] = useState<ConfirmOptions | null>(null);
  const slide = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ translateX: slide.value }] }));

  const reset = () => {
    setStep(initialStep ?? 1); setTitle(initialTitle); setPostureSummary(''); setDiseaseCodes(initialDiseaseCodes); setWeeks(1); setSelectedDates(seedDates()); setWeeklySlots([]); setDayTab(1);
    setNutritionEnabled(false); setNutritionMode('BALANCED'); setNutritionDates([]); setMealTimes({}); setMealTimeTab(null); setObjective('');
    setScheduleValidation(''); setSelected(null); setPage(0); setLoadingDays(false); setConfirmingDays(false);
    setSentToDoctor(null); setShowSentDetails(false);
  };
  // Reset the draft after the modal is dismissed so reopening always starts clean.
  // Reopen the wizard with the latest profile disease selection.
  // eslint-disable-next-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps
  useEffect(() => { if (!visible) reset(); }, [visible]);
  // Bước 3 đổi ngày tập thì bước 4 (dinh dưỡng) đồng bộ theo: bỏ ngày không còn tập, thêm ngày mới chọn.
  useEffect(() => {
    if (!nutritionEnabled) return;
    setNutritionDates((current) => {
      const kept = current.filter((date) => selectedDates.includes(date));
      return [...new Set([...kept, ...selectedDates])].sort();
    });
    setMealTimes((current) => {
      const next = { ...current };
      selectedDates.forEach((date) => { next[date] = next[date] ?? defaultMealTimes(); });
      return next;
    });
  }, [selectedDates, nutritionEnabled]);
  useEffect(() => {
    if (!visible) return;
    // Reanimated shared values are intentionally mutated to drive the transition.
    // eslint-disable-next-line react-hooks/immutability
    slide.value = direction > 0 ? 24 : -24;
    slide.value = withTiming(0, { duration: 280 });
  }, [step, page, visible, direction, slide]);

  const slotsForDay = useMemo(() => weeklySlots.filter((slot) => slot.dayOfWeek === dayTab), [weeklySlots, dayTab]);
  const diseaseQuery = useQuery({ queryKey: ['health', 'diseases'], queryFn: () => diseaseService.list(), enabled: visible });
  const selectedPlan = selected === null ? null : roadmap.options[selected];
  // Bước 5 (lịch tập): lý do chặn hiện ngay bên dưới danh sách khung giờ và ở thanh dưới, để người dùng biết vì sao chưa đi tiếp được.
  const step5Error = scheduleError(weeklySlots) || (weekdaysSelected.some((day) => !weeklySlots.some((slot) => slot.dayOfWeek === day)) ? 'Mỗi ngày đã chọn cần ít nhất một khung giờ tập.' : '');
  // Bước 4 (Dinh dưỡng) là bước riêng, bỏ qua được: chỉ chặn khi người dùng đã bật mà chưa chọn ngày.
  const step4Error = !nutritionEnabled ? '' : nutritionDates.length === 0 ? 'Chọn ít nhất một ngày để áp dụng dinh dưỡng.' : nutritionDates.some((date) => mealTimeError(mealTimes[date] ?? defaultMealTimes())) ? 'Giờ bữa ăn chưa hợp lệ: cần đúng dạng HH:mm và sáng < trưa < tối.' : '';
  const valid = step === 1 ? Boolean(title.trim()) : step === 2 ? Boolean(postureSummary) : step === 3 ? weeks > 0 && selectedDates.length > 0 : step === 4 ? !step4Error : step === 5 ? weekdaysSelected.length > 0 && !step5Error : true;
  const haptic = () => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };
  const go = (next: Step) => { haptic(); setDirection(next > step ? 1 : -1); setStep(next); };

  const requestClose = () => {
    if (title.trim() || weeklySlots.length) {
      setConfirmOptions({
        title: 'Bỏ lộ trình đang tạo?',
        message: 'Các thông tin bạn đã nhập sẽ bị xóa.',
        cancelLabel: 'Tiếp tục tạo',
        confirmLabel: 'Bỏ lộ trình',
        destructive: true,
        onConfirm: () => { reset(); onClose(); },
      });
    } else { reset(); onClose(); }
  };
  const toggleDate = (date: string) => {
    haptic();
    const day = dayOfWeekOf(date);
    const removeDate = () => {
      setSelectedDates((current) => current.filter((item) => item !== date));
      setWeeklySlots((current) => current.filter((slot) => slot.dayOfWeek !== day));
      // Chuyển sang một ngày còn lại (không mặc định về thứ 2 nếu thứ 2 không được chọn).
      if (dayTab === day) setDayTab(selectedDates.filter((item) => item !== date).map(dayOfWeekOf)[0] ?? day);
    };
    if (selectedDates.includes(date)) {
      if (weeklySlots.some((slot) => slot.dayOfWeek === day)) {
        setConfirmOptions({
          title: 'Xóa lịch của ngày này?',
          message: 'Các khung giờ đã nhập cho ngày này sẽ bị xóa.',
          cancelLabel: 'Giữ lại',
          confirmLabel: 'Xóa ngày',
          destructive: true,
          onConfirm: removeDate,
        });
        return;
      }
      removeDate();
      return;
    }
    setSelectedDates((current) => [...current, date].sort());
    setDayTab(day);
  };
  const addSlot = (dayOfWeek: number, period: SessionPeriod) => {
    const count = weeklySlots.filter((slot) => slot.dayOfWeek === dayOfWeek && slot.sessionPeriod === period).length;
    if (count >= 4) return;
    const firstHour = period === 'MORNING' ? 6 : period === 'AFTERNOON' ? 14 : 19;
    const startHour = firstHour + count;
    if (startHour >= 23) return;
    setWeeklySlots((current) => [...current, { dayOfWeek, sessionPeriod: period, startTime: `${String(startHour).padStart(2, '0')}:00`, endTime: `${String(startHour).padStart(2, '0')}:30`, activityType: 'OTHER', activity: '' }]);
    setScheduleValidation(''); haptic();
  };
  const updateSlot = (index: number, changes: Partial<RoadmapSlotRequest>) => { setWeeklySlots((current) => current.map((slot, slotIndex) => slotIndex === index ? { ...slot, ...changes } : slot)); setScheduleValidation(''); };
  const removeSlot = (index: number) => { setWeeklySlots((current) => current.filter((_, slotIndex) => slotIndex !== index)); setScheduleValidation(''); };
  const copyDayToAll = () => {
    const source = weeklySlots.filter((slot) => slot.dayOfWeek === dayTab);
    if (!source.length) return;
    setWeeklySlots((current) => [...current.filter((slot) => !weekdaysSelected.includes(slot.dayOfWeek)), ...weekdaysSelected.flatMap((day) => source.map((slot) => ({ ...slot, dayOfWeek: day })))]);
    haptic();
  };
  const finish = () => { reset(); onCompleted(); };
  /** Bước 5 xong: chế độ ghép đi thẳng tới AI tạo lộ trình (không qua màn xem lại của quy trình tạo mới), còn lại sang bước xem lại. */
  const afterSchedule = () => {
    const error = scheduleError(weeklySlots); setScheduleValidation(error); if (error) return;
    if (mergeIntoRoadmapId) { void generate(); return; }
    go(6);
  };
  const generate = async () => {
    const error = scheduleError(weeklySlots); setScheduleValidation(error); if (error) { go(5); return; }
    // Bản xem trước mới → lịch chi tiết cũ (cache theo previewId cũ) không còn áp dụng.
    setSelected(null); go(7);
    const preview = await roadmap.generate(goal, weeks, weeklySlots, postureSummary.trim() || undefined, undefined, diseaseCodes, objective.trim(), nutritionSummary(nutritionEnabled, nutritionMode, nutritionDates), nutritionEnabled ? nutritionDates : [], nutritionEnabled ? mealTimesPayload(nutritionDates, mealTimes) : [], mergeIntoRoadmapId ?? null);
    // Lộ trình được chuyển bác sĩ: vẫn hiện đủ phương án để xem trước, chỉ kích hoạt được sau khi bác sĩ duyệt.
    if (preview && previewOutcome(preview.routingDecision) === 'SENT_TO_DOCTOR') {
      const notice = doctorRoutingNotice(preview.reviewRequestId, knownRequestIds, preview.routingReason);
      notify[notice.kind](notice.title, `${notice.description} Phương án vẫn xem được bên dưới nhưng chưa kích hoạt được.`);
    }
    // Phương án lấy từ yêu cầu bác sĩ đã duyệt → nói rõ để người dùng không tưởng AI tự duyệt.
    if (preview && previewOutcome(preview.routingDecision) === 'OPTIONS' && preview.reviewRequestId != null) {
      notify.success(`Bác sĩ đã duyệt yêu cầu #${preview.reviewRequestId}`, preview.routingReason ?? 'Hãy chọn một phương án bác sĩ đã duyệt để kích hoạt.');
    }
  };
  const [consenting, setConsenting] = useState(false);
  /** Người dùng bấm "Đồng ý sử dụng dữ liệu hồ sơ" ngay tại màn lỗi → lưu đồng ý rồi tạo lại phương án. */
  const giveConsent = async () => {
    setConsenting(true);
    try {
      await profileService.updateConsent(true);
      notify.success('Đã đồng ý sử dụng dữ liệu hồ sơ');
      await generate();
    } catch (error) {
      notify.error('Chưa lưu được đồng ý', error instanceof ApiError ? error.message : 'Vui lòng thử lại.');
    } finally {
      setConsenting(false);
    }
  };
  const activate = async () => {
    if (selectedPlan === null || selected === null) return;
    const result = await roadmap.activate(selectedPlan, selected, title.trim(), null, startDate, mergeIntoRoadmapId ?? null);
    if (result === 'activated') { notify.success(mergeIntoRoadmapId ? 'Đã tạo lộ trình tiếp theo' : 'Tạo lộ trình thành công', title.trim() || undefined); finish(); }
    if (result === 'sent') {
      // Không tập được trước khi bác sĩ duyệt → mở màn hình chờ duyệt thay vì đóng wizard.
      setSentToDoctor({
        requestId: roadmap.reviewRequestId ?? null,
        planTitle: selectedPlan.title,
        days: dayDetails ?? [],
        diseaseCodes: roadmap.doctorWait?.diseaseCodes ?? [],
        riskSummary: roadmap.doctorWait?.riskSummary ?? null,
      });
      setShowSentDetails(false);
    }
  };
  /** Bước 9: AI sinh lịch từng ngày cho phương án đã chọn (chỉ sinh khi cache chưa có) trong lúc hiện thanh load. */
  const buildDays = async () => {
    if (selected === null || !roadmap.previewId) return;
    const previewId = roadmap.previewId;
    go(9);
    const cached = queryClient.getQueryData<RoadmapDayDetail[]>(['roadmap', 'preview-days', previewId, selected]);
    if (cached?.length) return;
    setLoadingDays(true);
    cancelledDays.current = false;
    try {
      const details = await coachService.generateDays(previewId, selected);
      queryClient.setQueryData(['roadmap', 'preview-days', previewId, selected], details);
    } catch (error) {
      // Người dùng tự huỷ → im lặng quay lại bước chọn phương án, không báo như lỗi.
      if (!cancelledDays.current) notify.error('Chưa tạo được lịch tập chi tiết', error instanceof ApiError ? error.message : 'Vui lòng thử lại.');
      go(8);
    } finally {
      setLoadingDays(false);
    }
  };
  /** Huỷ lần sinh lịch đang chạy: dừng request thật sự thay vì để màn hình treo tới hết timeout. */
  const cancelBuildDays = () => {
    if (selected === null || !roadmap.previewId) return;
    cancelledDays.current = true;
    coachService.cancelGenerateDays(roadmap.previewId, selected);
  };
  /** Người dùng xác nhận lịch trình: luôn đi qua activate – tự kích hoạt hoặc gửi bác sĩ duyệt tùy bệnh lý. */
  const confirmDays = async () => {
    if (!roadmap.previewId) return;
    // Lịch AI phải khớp đúng khung giờ bước 4 thì mới cho xác nhận (backend cũng chặn lại lần nữa).
    const mismatch = scheduleMismatch(weeklySlots, dayDetails ?? []);
    if (mismatch) {
      notify.error('Lịch chưa khớp', mismatch);
      go(8);
      return;
    }
    setConfirmingDays(true);
    try { await activate(); }
    finally { setConfirmingDays(false); }
  };

  const stepText: Record<Step, { title: string; detail: string }> = {
    1: { title: 'Lộ trình này tên là gì?', detail: 'Đặt tên để bạn dễ theo dõi mục tiêu.' },
    2: { title: 'Quét tư thế trước khi lên lịch', detail: 'Tuỳ chọn: kết quả giúp AI chọn bài tập phù hợp dáng người.' },
    3: { title: 'Bạn muốn theo trong bao lâu?', detail: `Mục tiêu: ${goalLabel(goal)}` },
    4: { title: 'Dinh dưỡng kèm theo', detail: 'Tuỳ chọn: chọn chế độ ăn và ngày áp dụng. Bạn có thể bỏ qua để chỉ tạo lộ trình tập luyện.' },
    5: { title: 'Tập lúc nào trong ngày?', detail: 'Tạo ít nhất một khung giờ cho mỗi ngày đã chọn.' },
    6: { title: 'Mục tiêu của quá trình', detail: 'Mô tả mục tiêu, sau đó AI sẽ đưa ra 3 phương án để bạn chọn.' },
    7: { title: roadmap.status === 'error' ? 'Chưa thể tạo phương án' : 'Chọn phương án phù hợp', detail: roadmap.status === 'error' ? 'Thông tin bạn đã nhập vẫn được giữ lại.' : 'Bấm vào một phương án để xem chi tiết trước khi xác nhận.' },
    8: { title: 'Chi tiết phương án', detail: 'Xem kỹ tổng quan, mục tiêu từng tuần và lưu ý an toàn trước khi tạo lịch tập.' },
    9: { title: loadingDays ? 'Đang tạo lịch tập chi tiết' : 'Xem lại lịch tập chi tiết', detail: loadingDays ? 'AI đang chia lịch từng ngày theo khung giờ bạn đã chọn.' : 'Lịch từng ngày cho phương án bạn đã chọn. Kiểm tra xong hãy xác nhận để bắt đầu.' },
  };
  if (!visible) return null;
  if (sentToDoctor) {
    return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={finish}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 24, gap: 12 }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Ionicons name="checkmark-circle" size={48} color={colors.success} />
          <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: '800', textAlign: 'center' }}>Lộ trình đã được gửi cho bác sĩ</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19, textAlign: 'center' }}>Vui lòng đợi bác sĩ kiểm tra và xác nhận trước khi bắt đầu tập luyện.</Text>
        </View>
        <View style={{ padding: 14, borderRadius: radius.md, backgroundColor: colors.primarySoft, gap: 6 }}>
          <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '800' }}>{sentToDoctor.planTitle}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{new Set(sentToDoctor.days.map((day) => day.dayOfWeek)).size} ngày · {sentToDoctor.days.length} buổi/tuần · {sentToDoctor.days.reduce((sum, day) => sum + day.estimatedMinutes, 0)} phút/tuần</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Thời gian gửi: {new Date().toLocaleString('vi-VN')}</Text>
          <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '700' }}>Trạng thái: Đang chờ bác sĩ xác nhận</Text>
          {sentToDoctor.requestId != null ? <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Yêu cầu #{sentToDoctor.requestId}</Text> : null}
          {sentToDoctor.diseaseCodes.length ? <View style={{ marginTop: 6, gap: 3 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '800' }}>Bệnh lý khiến cần bác sĩ</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{sentToDoctor.diseaseCodes.join(', ')}</Text>
            {sentToDoctor.riskSummary ? <Text style={{ color: colors.textSecondary, fontSize: 11, lineHeight: 16 }}>{sentToDoctor.riskSummary}</Text> : null}
          </View> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <View style={{ flex: 1 }}><AppButton label="Cập nhật hồ sơ sức khoẻ" variant="secondary" onPress={() => { finish(); router.push('/health-record' as never); }} /></View>
        </View>
        <Text style={{ color: colors.textSecondary, fontSize: 11, lineHeight: 16 }}>Sau khi bác sĩ duyệt, mở lại lộ trình và chọn phương án đã duyệt để kích hoạt.</Text>
        {showSentDetails ? <RoadmapDaySchedule days={sentToDoctor.days} pendingDoctor submitting={false} onBack={() => setShowSentDetails(false)} onConfirm={() => setShowSentDetails(false)} /> : null}
        <AppButton label={showSentDetails ? 'Ẩn chi tiết lộ trình' : 'Xem chi tiết lộ trình'} variant="secondary" onPress={() => setShowSentDetails((current) => !current)} />
        <AppButton label="Hoàn tất" onPress={finish} />
      </ScrollView>
    </Modal>;
  }
  return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={requestClose}>
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => step > (mergeIntoRoadmapId ? 3 : 1) ? go((step - 1) as Step) : requestClose()} accessibilityRole="button" accessibilityLabel={step > (mergeIntoRoadmapId ? 3 : 1) ? 'Quay lại' : 'Đóng'} style={styles.navButton}><Ionicons name={step > (mergeIntoRoadmapId ? 3 : 1) ? 'chevron-back' : 'close'} size={24} color={colors.textPrimary} /></Pressable>
        <ProgressBar step={step} />
        <View style={styles.navButton} />
      </View>
      <View style={styles.contentHeader}><Text style={styles.stepCount}>{`BƯỚC ${displayStep(step)} / ${DISPLAY_STEPS}`}</Text><Text style={styles.heading}>{stepText[step].title}</Text><Text style={styles.subheading}>{stepText[step].detail}</Text></View>
      <Animated.View style={[styles.animatedContent, animatedStyle]}>
        {step === 1 ? <TitleStep title={title} setTitle={setTitle} diseaseCodes={diseaseCodes} setDiseaseCodes={setDiseaseCodes} diseases={diseaseQuery.data ?? []} onNext={() => { if (title.trim()) go(2); }} /> : null}
        {step === 2 ? <PostureStep setSummary={setPostureSummary} /> : null}
        {step === 3 ? <DurationStep weeks={weeks} setWeeks={setWeeks} selectedDates={selectedDates} onToggleDate={toggleDate} startFrom={initialStartDate} /> : null}
        {step === 4 ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.stepBody}>
          <View style={styles.nutritionWrap}>
            <Card style={styles.nutritionCard}>
              <View style={styles.nutritionHeader}>
                <View style={styles.row}><Ionicons name="nutrition-outline" size={18} color={colors.primary} /><Text style={styles.nutritionTitle}>Chế độ dinh dưỡng</Text></View>
                <Switch value={nutritionEnabled} onValueChange={(value) => { setNutritionEnabled(value); haptic(); if (value) { const dates = nutritionDates.length ? nutritionDates : selectedDates.slice(); if (!nutritionDates.length) setNutritionDates(dates); setMealTimes((current) => { const next = { ...current }; dates.forEach((date) => { next[date] = next[date] ?? defaultMealTimes(); }); return next; }); setMealTimeTab((current) => current ?? dates.slice().sort()[0] ?? null); } }} trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.surface} accessibilityLabel="Áp dụng chế độ dinh dưỡng" />
              </View>
              <Text style={styles.nutritionHint}>Áp dụng kèm lộ trình tập, giúp AI cân đối bài tập với dinh dưỡng.</Text>
              {nutritionEnabled ? <>
                <View style={styles.chips}>{nutritionModes.map((mode) => <Pressable key={mode.key} onPress={() => { setNutritionMode(mode.key); haptic(); }} accessibilityRole="radio" accessibilityState={{ selected: nutritionMode === mode.key }} style={[styles.chip, nutritionMode === mode.key && styles.chipSelected]}><Text style={[styles.chipText, nutritionMode === mode.key && styles.selectedText]}>{mode.label}</Text></Pressable>)}</View>
                <View style={styles.nutritionPromptRow}>
                  <Text style={styles.diseasePrompt}>Áp dụng vào ngày nào?</Text>
                  <Pressable testID="nutrition-select-all" onPress={() => { const allDates = nutritionSelectableDates; setNutritionDates((current) => current.length === allDates.length ? [] : allDates); haptic(); }} accessibilityRole="button" style={styles.selectAllButton}>
                    <Text style={styles.selectAllText}>{nutritionDates.length === nutritionSelectableDates.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}</Text>
                  </Pressable>
                </View>
                <View style={styles.nutritionDays}>{nutritionSelectableDates.map((date) => { const checked = nutritionDates.includes(date); return <Pressable key={date} testID={`nutrition-${date}`} onPress={() => { setNutritionDates((current) => checked ? current.filter((item) => item !== date) : [...current, date]); if (!checked) { setMealTimes((current) => current[date] ? current : { ...current, [date]: defaultMealTimes() }); setMealTimeTab(date); } haptic(); }} accessibilityRole="checkbox" accessibilityState={{ checked }} style={[styles.nutritionDay, checked && styles.nutritionDaySelected]}><Text style={[styles.nutritionDayText, checked && styles.selectedText]}>{weekdays[dayOfWeekOf(date) - 1]} {date.slice(8, 10)}/{date.slice(5, 7)}</Text>{checked ? <Ionicons name="checkmark-circle" size={16} color={colors.textInverse} /> : null}</Pressable>; })}</View>
                {!nutritionDates.length ? <Text style={styles.error}>Chọn ít nhất một ngày để áp dụng dinh dưỡng.</Text> : null}
                {nutritionDates.length ? <MealTimeEditor
                  dates={nutritionDates.slice().sort()}
                  mealTimes={mealTimes}
                  onChange={(date, times) => setMealTimes((current) => ({ ...current, [date]: times }))}
                  onApplyAll={(date) => setMealTimes((current) => ({ ...current, ...applyMealTimesToAll(nutritionDates, completeMealTimes(current[date])) }))}
                /> : null}
              </> : null}
            </Card>
          </View>
        </ScrollView> : null}
        {step === 5 ? <View style={{ flex: 1 }}>
          <ScheduleStep selectedDays={weekdaysSelected} activeDay={dayTab} setActiveDay={setDayTab} slots={weeklySlots} slotsForDay={slotsForDay} addSlot={addSlot} updateSlot={updateSlot} removeSlot={removeSlot} copyDayToAll={copyDayToAll} error={scheduleValidation || step5Error} startDate={startDate} onNext={afterSchedule} favoriteItems={favorites.items} onAddFavorite={(label, activityType) => favorites.add.mutate({ label, activityType })} activityOptions={activityOptions} />
        </View> : null}
        {step === 6 ? <ReviewStep title={title} weeks={weeks} slots={weeklySlots} postureSummary={postureSummary} objective={objective} setObjective={setObjective} nutritionText={nutritionSummary(nutritionEnabled, nutritionMode, nutritionDates)} onEdit={(target) => go(target)} onGenerate={() => void generate()} /> : null}
        {step === 7 || step === 8 ? <PreviewStep roadmap={roadmap} step={step} selected={selected} setSelected={setSelected} weeks={weeks} slots={weeklySlots} page={page} setPage={setPage} onRetry={() => void generate()} onConsent={() => void giveConsent()} consenting={consenting} onOpenDetail={() => go(8)} onBuildDays={() => void buildDays()} onClose={finish} onBack={() => go(step === 8 ? 7 : 6)} /> : null}
        {step === 9 ? (loadingDays || !dayDetails ? <GeneratingDaysState onCancel={cancelBuildDays} /> : <RoadmapDaySchedule days={dayDetails} pendingDoctor={Boolean(roadmap.routingDecision && roadmap.routingDecision !== 'AUTO_ROADMAP')} doctorNote={roadmap.routingMessage} submitting={confirmingDays} confirmDisabled={Boolean(scheduleMismatch(weeklySlots, dayDetails))} confirmLabel={mergeIntoRoadmapId && !(roadmap.routingDecision && roadmap.routingDecision !== 'AUTO_ROADMAP') ? 'Tạo lộ trình tiếp theo' : undefined} onBack={() => go(8)} onConfirm={() => void confirmDays()} />) : null}
      </Animated.View>
      {step < 6 ? <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}>
        <Text style={[styles.hint, Boolean(step === 5 ? step5Error : step === 4 ? step4Error : '') && styles.hintError]}>{step === 4 ? step4Error || 'Chọn chế độ ăn kèm lộ trình, hoặc bỏ qua để chỉ tập luyện.' : step === 5 ? step5Error || 'Bạn có thể dùng cùng lịch cho các ngày đã chọn.' : step === 2 ? 'Quét tư thế để AI đánh giá tình trạng cơ thể trước khi lên lịch.' : 'Bạn có thể chỉnh lại ở bước trước.'}</Text>
        {step === 4 ? <Pressable onPress={() => { haptic(); go(5); }} accessibilityRole="button" accessibilityLabel="Bỏ qua dinh dưỡng" style={styles.skipButton}><Text style={styles.skipText}>Bỏ qua</Text></Pressable> : null}
        <NextFab disabled={!valid} onPress={() => { if (step === 1) go(2); else if (step === 2) go(3); else if (step === 3) go(4); else if (step === 4) go(5); else if (step === 5) afterSchedule(); }} />
      </View> : null}
      <ConfirmDialog options={confirmOptions} onClose={() => setConfirmOptions(null)} />
    </KeyboardAvoidingView>
  </Modal>;
}

function ProgressBar({ step }: { step: Step }) { const now = Math.min(displayStep(step), DISPLAY_STEPS); return <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: DISPLAY_STEPS, now }} style={styles.progressTrack}><View style={[styles.progressValue, { width: `${(now / DISPLAY_STEPS) * 100}%` }]} /></View>; }
function NextFab({ disabled, onPress }: { disabled: boolean; onPress: () => void }) { return <Pressable disabled={disabled} onPress={onPress} accessibilityRole="button" accessibilityLabel="Tiếp tục" style={[styles.nextFab, disabled && styles.nextFabDisabled]}><Ionicons name="arrow-forward" size={24} color={disabled ? colors.textSecondary : colors.textInverse} /></Pressable>; }
function diseaseDisplay(code: string, diseases: Disease[]) { return code.toUpperCase().startsWith('CUSTOM:') ? `${code.slice(7)} (tự khai)` : diseases.find((item) => item.code === code)?.name ?? code; }
function TitleStep({ title, setTitle, diseaseCodes, diseases, onNext }: { title: string; setTitle: (value: string) => void; diseaseCodes: string[]; setDiseaseCodes?: (value: string[]) => void; diseases: Disease[]; onNext: () => void }) { const suggestions = ['Giảm 5kg trong 3 tháng', 'Tăng cơ toàn thân', 'Chạy được 5km', 'Giãn cơ mỗi ngày']; return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.stepBody}><TextInput value={title} onChangeText={setTitle} autoFocus maxLength={60} returnKeyType="next" onSubmitEditing={onNext} placeholder="Ví dụ: Giảm 5kg trong 3 tháng" placeholderTextColor={colors.textSecondary} style={styles.titleInput} /><View style={styles.counterRow}><Text style={styles.inputHint}>Tên lộ trình</Text><Text style={styles.counter}>{title.length}/60</Text></View><View style={styles.chips}>{suggestions.map((item) => <Pressable key={item} onPress={() => setTitle(item)} style={styles.chip}><Text style={styles.chipText}>{item}</Text></Pressable>)}</View><View style={styles.profileNote}><Ionicons name="document-text-outline" size={18} color={colors.primary} /><View style={{ flex: 1 }}><Text style={styles.profileNoteTitle}>Bệnh lý lấy từ hồ sơ sức khỏe</Text><Text style={styles.diseaseHint}>{diseaseCodes.length ? diseaseCodes.map((code) => diseaseDisplay(code, diseases)).join(', ') : 'Không có bệnh lý cần lưu ý.'} Muốn thay đổi, hãy cập nhật ở Hồ sơ sức khỏe.</Text></View></View></ScrollView>; }
function DurationStep({ weeks, setWeeks, selectedDates, onToggleDate, startFrom }: { weeks: number; setWeeks: (value: number) => void; selectedDates: string[]; onToggleDate: (date: string) => void; startFrom?: string | null }) { const options = [{ value: 1, title: 'Kế hoạch tập trung cho tuần này' }]; const dates = upcomingDates(7, startFrom ? new Date(`${startFrom}T00:00:00`) : new Date()); return <ScrollView contentContainerStyle={styles.stepBody}>{options.map((item) => <OptionCard key={item.value} selected={weeks === item.value} onPress={() => { setWeeks(item.value); hapticLocal(); }} title="1 tuần" detail={item.title} />)}<Text style={styles.diseasePrompt}>Bạn tập vào những ngày nào?</Text><View style={styles.dayGrid}>{dates.map((date) => { const checked = selectedDates.includes(date); return <Pressable key={date} testID={`date-${date}`} onPress={() => onToggleDate(date)} accessibilityRole="checkbox" accessibilityState={{ checked }} style={[styles.dayChip, checked && styles.dayChipSelected]}><Text style={[styles.dayChipName, checked && styles.selectedText]}>{weekdays[dayOfWeekOf(date) - 1]}</Text><Text style={[styles.dayChipDate, checked && styles.selectedText]}>{date.slice(8, 10)}/{date.slice(5, 7)}</Text>{checked ? <Ionicons name="checkmark-circle" size={18} color={colors.textInverse} /> : null}</Pressable>; })}</View></ScrollView>; }
function orderedWeekdays(startDate: string) { const start = new Date(`${startDate}T00:00:00`).getDay(); const mondayIndex = start === 0 ? 6 : start - 1; return Array.from({ length: 7 }, (_, offset) => { const index = (mondayIndex + offset) % 7; return { day: index + 1, label: weekdays[index] }; }); }
function ScheduleStep({ selectedDays, activeDay, setActiveDay, slots, slotsForDay, addSlot, updateSlot, removeSlot, copyDayToAll, error, startDate, onNext, favoriteItems, onAddFavorite, activityOptions }: { selectedDays: number[]; activeDay: number; setActiveDay: (day: number) => void; slots: RoadmapSlotRequest[]; slotsForDay: RoadmapSlotRequest[]; addSlot: (day: number, period: SessionPeriod) => void; updateSlot: (index: number, changes: Partial<RoadmapSlotRequest>) => void; removeSlot: (index: number) => void; copyDayToAll: () => void; error: string; startDate: string; onNext: () => void; favoriteItems: FavoriteActivity[]; onAddFavorite: (label: string, activityType: PlannedActivityType) => void; activityOptions: ActivityOption[] }) { const labels = orderedWeekdays(startDate); return <ScrollView contentContainerStyle={styles.stepBody}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>{selectedDays.map((day) => <Pressable key={day} onPress={() => setActiveDay(day)} style={[styles.dayTab, activeDay === day && styles.dayTabSelected]}><Text style={[styles.dayTabText, activeDay === day && styles.selectedText]}>{labels.find((item) => item.day === day)?.label}</Text>{slots.some((slot) => slot.dayOfWeek === day) ? <Ionicons name="checkmark" size={13} color={activeDay === day ? colors.textInverse : colors.primary} /> : null}</Pressable>)}</ScrollView><View style={styles.scheduleSummary}><Text style={styles.summaryStrong}>{weeklyMinutes(slots)} phút/tuần</Text><Text style={styles.summaryMuted}>{slots.length} khung đã tạo</Text></View>{periods.map((period) => <PeriodEditor key={period.key} period={period} day={activeDay} slots={slots} addSlot={addSlot} updateSlot={updateSlot} removeSlot={removeSlot} favoriteItems={favoriteItems} onAddFavorite={onAddFavorite} activityOptions={activityOptions} />)}{error ? <Text style={styles.error}>{error}</Text> : null}<Pressable onPress={copyDayToAll} accessibilityRole="button" style={styles.copyButton}><Ionicons name="copy-outline" size={17} color={colors.primary} /><Text style={styles.copyText}>Dùng lịch này cho tất cả ngày đã chọn</Text></Pressable></ScrollView>; }
function PeriodEditor({ period, day, slots, addSlot, updateSlot, removeSlot, favoriteItems, onAddFavorite, activityOptions }: { period: { key: SessionPeriod; label: string; icon: 'sunny-outline' | 'partly-sunny-outline' | 'moon-outline' }; day: number; slots: RoadmapSlotRequest[]; addSlot: (day: number, period: SessionPeriod) => void; updateSlot: (index: number, changes: Partial<RoadmapSlotRequest>) => void; removeSlot: (index: number) => void; favoriteItems: FavoriteActivity[]; onAddFavorite: (label: string, activityType: PlannedActivityType) => void; activityOptions: ActivityOption[] }) { const entries = slots.map((slot, index) => ({ slot, index })).filter(({ slot }) => slot.dayOfWeek === day && slot.sessionPeriod === period.key); return <View style={styles.periodBlock}><View style={styles.periodHeader}><View style={styles.row}><Ionicons name={period.icon} size={17} color={colors.primary} /><Text style={styles.periodTitle}>{period.label}</Text></View><Pressable onPress={() => addSlot(day, period.key)} disabled={entries.length >= 4} style={styles.addSlot}><Text style={styles.addSlotText}>+ Thêm khung</Text></Pressable></View>{entries.map(({ slot, index }) => <SlotEditor key={`${period.key}-${index}`} slot={slot} index={index} updateSlot={updateSlot} removeSlot={removeSlot} favoriteItems={favoriteItems} onAddFavorite={onAddFavorite} activityOptions={activityOptions} />)}</View>; }
/** Một khung giờ: giờ bắt đầu/kết thúc, loại hoạt động, nội dung (bộ môn yêu thích hoặc tự nhập). */
function SlotEditor({ slot, index, updateSlot, removeSlot, favoriteItems, onAddFavorite, activityOptions }: { slot: RoadmapSlotRequest; index: number; updateSlot: (index: number, changes: Partial<RoadmapSlotRequest>) => void; removeSlot: (index: number) => void; favoriteItems: FavoriteActivity[]; onAddFavorite: (label: string, activityType: PlannedActivityType) => void; activityOptions: ActivityOption[] }) {
  // Bộ môn đang gõ để thêm vào danh sách yêu thích (rỗng = chưa mở ô nhập).
  const [draft, setDraft] = useState<string | null>(null);
  const [draftError, setDraftError] = useState('');
  const saveDraft = () => {
    const label = normalizeLabel(draft ?? '');
    const error = favoriteError(favoriteItems, label);
    if (error) { setDraftError(error); return; }
    onAddFavorite(label, activityTypeForLabel(label));
    updateSlot(index, { activity: withFavorite(label, contentText), activityType: activityTypeForLabel(label) });
    setDraft(null); setDraftError('');
  };
  // Bộ môn đang chọn (tối đa 1) suy ra từ nội dung khung giờ; phần còn lại là nội dung buổi tập.
  const hasFavoriteLabel = (activity: string, label: string) => { const current = activity.trim().toLowerCase(); const target = label.toLowerCase(); return current === target || current.startsWith(`${target} · `); };
  const selectedFavorite = favoriteItems.find((item) => hasFavoriteLabel(slot.activity, item.label));
  const contentText = selectedFavorite ? slot.activity.trim().slice(selectedFavorite.label.length).replace(/^[\s·:,-]+/, '') : slot.activity;
  /** Ghép bộ môn đã chọn với nội dung buổi tập thành chuỗi `activity` gửi backend. */
  const withFavorite = (label: string | undefined, content: string) => { const trimmed = content.trim(); if (!label) return content; return trimmed ? `${label} · ${trimmed}` : label; };
  // Chỉ một lựa chọn trên cả hai hàng chip: bộ môn (có sẵn hoặc vừa thêm) hoặc loại hoạt động.
  const typeSelected = (key: string) => !selectedFavorite && slot.activityType === key;
  return <View style={styles.slotCard}><View style={styles.timeRow}><TextInput value={slot.startTime} onChangeText={(value) => updateSlot(index, { startTime: value })} maxLength={5} keyboardType="numbers-and-punctuation" style={styles.timeInput} /><Text style={styles.toText}>-</Text><TextInput value={slot.endTime} onChangeText={(value) => updateSlot(index, { endTime: value })} maxLength={5} keyboardType="numbers-and-punctuation" style={styles.timeInput} /><Pressable onPress={() => removeSlot(index)} accessibilityRole="button" accessibilityLabel="Xóa khung giờ" style={styles.removeSlot}><Ionicons name="trash-outline" size={17} color={colors.error} /></Pressable></View><View style={styles.activityList}>{activityOptions.map((activity) => <Pressable key={activity.key} onPress={() => updateSlot(index, { activityType: activity.key as PlannedActivityType, activity: selectedFavorite ? contentText : slot.activity })} accessibilityRole="radio" accessibilityState={{ selected: typeSelected(activity.key) }} style={[styles.activityChip, typeSelected(activity.key) && styles.activityChipSelected]}><Text style={[styles.activityText, typeSelected(activity.key) && styles.selectedPrimary]}>{activity.label}</Text></Pressable>)}</View><View style={styles.activityPresets}>{favoriteItems.map((item) => <View key={item.id} style={[styles.favoriteChip, selectedFavorite?.id === item.id && styles.activityPresetSelected]}><Pressable onPress={() => updateSlot(index, { activity: withFavorite(selectedFavorite?.id === item.id ? undefined : item.label, contentText), activityType: selectedFavorite?.id === item.id ? slot.activityType : item.activityType })} accessibilityRole="radio" accessibilityState={{ selected: selectedFavorite?.id === item.id }} accessibilityLabel={`Chọn bộ môn ${item.label}`} style={styles.favoriteChipLabel}><Text style={[styles.activityPresetText, selectedFavorite?.id === item.id && styles.selectedPrimary]}>{item.label}</Text></Pressable></View>)}{draft === null ? <Pressable onPress={() => { setDraft(''); setDraftError(''); }} accessibilityRole="button" accessibilityLabel="Thêm bộ môn khác" style={styles.addFavoriteChip}><Ionicons name="add" size={13} color={colors.primary} /><Text style={styles.addFavoriteText}>Bộ môn khác</Text></Pressable> : null}</View>
    {draft !== null && <View style={styles.draftRow}><TextInput autoFocus value={draft} onChangeText={(value) => { setDraft(value); setDraftError(''); }} maxLength={FAVORITE_LABEL_MAX} placeholder="Ví dụ: Bơi lội, Yoga, Cầu lông" placeholderTextColor={colors.textSecondary} style={styles.draftInput} onSubmitEditing={saveDraft} returnKeyType="done" /><Pressable onPress={saveDraft} accessibilityRole="button" accessibilityLabel="Lưu bộ môn" style={styles.draftSave}><Ionicons name="checkmark" size={16} color={colors.textInverse} /></Pressable><Pressable onPress={() => { setDraft(null); setDraftError(''); }} accessibilityRole="button" accessibilityLabel="Huỷ nhập bộ môn" style={styles.draftCancel}><Ionicons name="close" size={16} color={colors.textSecondary} /></Pressable></View>}
    {draftError ? <Text style={styles.error}>{draftError}</Text> : null}
    <TextInput value={contentText} onChangeText={(value) => { const hint = selectedFavorite ? selectedFavorite.activityType : activityTypeHint(value); updateSlot(index, { activity: withFavorite(selectedFavorite?.label, value), ...(hint ? { activityType: hint } : {}) }); }} placeholder="Nội dung buổi tập" placeholderTextColor={colors.textSecondary} style={styles.activityInput} />
    <Text style={styles.durationText}>{Math.max(0, (timeMinutes(slot.endTime) ?? 0) - (timeMinutes(slot.startTime) ?? 0))} phút</Text>
  </View>;
}
function ReviewStep({ title, weeks, slots, postureSummary, objective, setObjective, nutritionText, onEdit, onGenerate }: { title: string; weeks: number; slots: RoadmapSlotRequest[]; postureSummary: string; objective: string; setObjective: (value: string) => void; nutritionText: string; onEdit: (step: Step) => void; onGenerate: () => void }) {
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.stepBody}>
    <View style={styles.reviewHero}><Ionicons name="checkmark-done-circle-outline" size={32} color={colors.primary} /><Text style={styles.reviewName}>{title}</Text><Text style={styles.summaryMuted}>{weeks} tuần · {slots.length} khung/tuần · {weeklyMinutes(slots)} phút/tuần</Text>{postureSummary ? <Text style={styles.summaryMuted}>Tư thế: {postureSummary}</Text> : null}{nutritionText ? <Text style={styles.summaryMuted}>{nutritionText}</Text> : null}</View>
    <View style={styles.objectiveBlock}>
      <Text style={styles.diseasePrompt}>Mục tiêu của quá trình</Text>
      <Text style={styles.diseaseHint}>Mô tả điều bạn muốn đạt được (ví dụ: giảm mỡ bụng, tăng sức bền). AI sẽ dựa vào đây để đề xuất 3 phương án.</Text>
      <TextInput value={objective} onChangeText={setObjective} multiline maxLength={300} placeholder="Ví dụ: giảm 3kg, ngủ ngon hơn, tập đều 4 buổi/tuần" placeholderTextColor={colors.textSecondary} style={styles.objectiveInput} />
    </View>
    {weekdays.map((day, index) => { const daySlots = slots.filter((slot) => slot.dayOfWeek === index + 1); return <View key={day} style={styles.reviewRow}><View style={styles.reviewRowText}><Text style={styles.reviewDay}>{day}</Text><Text style={styles.summaryMuted}>{daySlots.length ? daySlots.map((slot) => `${slot.startTime}-${slot.endTime}`).join(' · ') : 'Ngày nghỉ'}</Text></View></View>; })}
    <Pressable onPress={() => onEdit(5)} style={styles.editButton}><Ionicons name="create-outline" size={16} color={colors.primary} /><Text style={styles.copyText}>Sửa lịch</Text></Pressable>
    <Pressable onPress={() => onEdit(4)} style={styles.editButton}><Ionicons name="nutrition-outline" size={16} color={colors.primary} /><Text style={styles.copyText}>Sửa dinh dưỡng</Text></Pressable>
    <AppButton label="Tạo 3 phương án AI" onPress={onGenerate} />
  </ScrollView>;
}
function PreviewStep({ roadmap, step, selected, setSelected, weeks, slots, page, setPage, onRetry, onConsent, consenting, onOpenDetail, onBuildDays, onClose, onBack }: { onConsent: () => void; consenting: boolean; onClose: () => void; onBack: () => void; onOpenDetail: () => void; roadmap: ReturnType<typeof useRoadmap>; step: Step; selected: number | null; setSelected: (value: number) => void; weeks: number; slots: RoadmapSlotRequest[]; page: number; setPage: (value: number) => void; onRetry: () => void; onBuildDays: () => void }) {
  const [progress, setProgress] = useState(8);
  useEffect(() => {
    if (roadmap.status !== 'loading') {
      // Reset the visual progress before the next generation attempt.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProgress(0);
      return undefined;
    }
    // Start each generation at a visible, determinate baseline.
    setProgress(8);
    const timer = setInterval(() => setProgress((current) => Math.min(current + (current < 55 ? 8 : 3), 92)), 850);
    return () => clearInterval(timer);
  }, [roadmap.status]);
  if (roadmap.status === 'loading') return <GeneratingRoadmapState progress={progress}
    message={progress < 30 ? 'Đang chuẩn bị dữ liệu của bạn...' : progress < 55 ? 'Đang kiểm tra tài liệu nội bộ cho các bộ môn bạn chọn...' : progress < 80 ? 'Đang tìm kiếm tài liệu trên Internet cho bộ môn còn thiếu...' : 'Đang phân tích mục tiêu và lập phương án...'} />;
  if (roadmap.status === 'error') return <View style={styles.emptyState}><Text style={styles.error}>{roadmap.message}</Text>{needsConsent(roadmap.message) ? <AppButton label={consenting ? 'Đang lưu…' : 'Đồng ý sử dụng dữ liệu hồ sơ'} disabled={consenting} onPress={onConsent} /> : null}{roadmap.canRetry ? <AppButton label="Thử lại" onPress={onRetry} /> : null}<AppButton label="Quay lại bước trước" variant="secondary" onPress={onBack} /></View>;
  // Chỉ chặn khi không có phương án nào để xem (ca khẩn cấp / cần thêm thông tin).
  if ((!roadmap.options.length) && roadmap.routingDecision && roadmap.routingDecision !== 'AUTO_ROADMAP') return <DoctorRoutingState decision={roadmap.routingDecision} message={roadmap.routingMessage} onClose={onClose} />;
  if (!roadmap.options.length) return <View style={styles.emptyState}><Text style={styles.error}>Chưa có phương án nào được tạo.</Text><AppButton label="Thử lại" onPress={onRetry} /><AppButton label="Quay lại bước trước" variant="secondary" onPress={onBack} /></View>;
  // Có phương án nhưng đang chờ bác sĩ duyệt → xem được, chưa kích hoạt được.
  const pendingDoctor = Boolean(roadmap.routingDecision && roadmap.routingDecision !== 'AUTO_ROADMAP');
  const detailIndex = step === 8 ? selected : null;
  if (detailIndex !== null && roadmap.options[detailIndex]) {
    const plan = roadmap.options[detailIndex];
    return <View style={styles.previewWrap}>
      <ScrollView contentContainerStyle={styles.detailBody}>
        <View style={styles.previewTopline}><Text style={styles.variant}>Phương án {detailIndex + 1}</Text><Text style={styles.source}>{plan.source === 'fallback' ? 'Bản dự phòng' : 'Đề xuất AI'}</Text></View>
        <Text style={styles.previewTitle}>{plan.title}</Text>
        <Text style={styles.previewMeta}>{weeks} tuần · {slots.length} khung/tuần</Text>
        {pendingDoctor ? <View style={styles.pendingBanner}><Text style={styles.pendingTitle}>Đang chờ bác sĩ duyệt</Text><Text style={styles.pendingText}>{roadmap.routingMessage || 'Bạn có thể xem trước. Bác sĩ duyệt xong mới kích hoạt được.'}</Text></View> : null}
        <View style={styles.previewSection}><Text style={styles.previewLabel}>Tổng quan</Text><Text style={styles.previewOverview}>{plan.overview}</Text></View>
        <View style={styles.previewSection}><Text style={styles.previewLabel}>Mục tiêu từng tuần</Text>{plan.weeklyPlan.map((week, weekIndex) => <View key={weekIndex} style={styles.weekRow}><Text style={styles.weekBadge}>{weekIndex + 1}</Text><Text style={styles.weekPlan}>{week}</Text></View>)}</View>
        <View style={styles.safetyBox}><Text style={styles.previewLabel}>Lưu ý an toàn</Text>{plan.safetyNotes.map((note, noteIndex) => <Text key={noteIndex} style={styles.safety}>• {note}</Text>)}</View>
        {plan.references?.length ? <Text style={styles.previewMeta}>
          {`Đã dùng ${plan.references.length} nguồn`}
          {` · ${new Set(plan.references.filter((item) => item.diseaseCode).map((item) => item.diseaseCode)).size} bệnh`}
          {` · ${plan.references.filter((item) => item.categoryCode === 'NUTRITION' || item.categoryCode === 'FOOD').length} tài liệu dinh dưỡng`}
          {` · ${plan.references.filter((item) => item.categoryCode === 'EXERCISE').length} tài liệu tập luyện`}
        </Text> : null}
        <RoadmapReferences references={plan.references} />
      </ScrollView>
      <View style={styles.detailActions}>
        <AppButton label="Quay lại 3 phương án" variant="secondary" onPress={onBack} />
        <AppButton label="Xem lịch tập chi tiết" onPress={onBuildDays} />
      </View>
    </View>;
  }
  return <View style={styles.previewWrap}>
    <ScrollView contentContainerStyle={styles.planList}>
        {roadmap.options.map((plan, index) => ({ plan, index }))
        // Phương án bám mục tiêu đã hậu kiểm được đưa lên đầu; chỉ đổi thứ tự hiển thị, không đổi chỉ số gửi backend.
        .sort((a, b) => Number(b.plan.goalAligned === true) - Number(a.plan.goalAligned === true))
        .map(({ plan, index }) => <View key={`${index}-${plan.title}`} style={styles.planBlock}>
        <Pressable onPress={() => { setSelected(index); setPage(index); onOpenDetail(); }} accessibilityRole="button" accessibilityLabel={`Xem chi tiết ${plan.title}`} style={styles.planCard}>
        <View style={styles.previewTopline}><Text style={styles.variant}>Phương án {index + 1}</Text><View style={styles.badgeRow}>{plan.goalAligned === true ? <View style={styles.goalBadge}><Ionicons name="checkmark-circle" size={11} color={colors.success} /><Text style={styles.goalBadgeText}>Phù hợp mục tiêu</Text></View> : null}<Text style={styles.source}>{plan.source === 'fallback' ? 'Bản dự phòng' : 'Đề xuất AI'}</Text></View></View>
        <Text style={styles.planTitle}>{plan.title}</Text>
        <Text style={styles.optionOverview} numberOfLines={2}>{plan.overview}</Text>
        <View style={styles.optionFooter}><Text style={styles.optionMeta}>{plan.weeklyPlan.length} tuần · {plan.safetyNotes.length} lưu ý an toàn</Text><View style={styles.optionLink}><Text style={styles.optionLinkText}>Xem chi tiết</Text><Ionicons name="chevron-forward" size={12} color={colors.primary} /></View></View>
      </Pressable>
      {/* Nguồn nằm NGOÀI vùng bấm để bấm nguồn mở xem trước, không mở nhầm chi tiết phương án. */}
      <RoadmapReferences references={plan.references} compact />
      </View>)}
    </ScrollView>
    <View style={styles.detailActions}>
      <AppButton label="Quay lại bước trước" variant="secondary" onPress={onBack} />
    </View>
  </View>;
}
function DoctorRoutingState({ decision, message, onClose }: { decision: string; message: string; onClose: () => void }) {
  const urgent = decision === 'URGENT_MEDICAL_ATTENTION';
  const needsInfo = decision === 'NEED_MORE_INFORMATION';
  return <View style={[styles.routingState, urgent && styles.routingUrgent]}>
    <View style={[styles.routingIcon, urgent && styles.routingIconUrgent]}><Ionicons name={urgent ? 'medical-outline' : 'person-outline'} size={31} color={urgent ? colors.error : colors.primary} /></View>
    <Text style={styles.routingTitle}>{urgent ? 'Cần hỗ trợ y tế ngay' : needsInfo ? 'Cần bổ sung thông tin' : 'Đã chuyển bác sĩ kiểm tra'}</Text>
    <Text style={styles.routingMessage}>{message || 'Hệ thống chưa đủ cơ sở để tạo lộ trình an toàn tự động.'}</Text>
    <Text style={styles.routingHint}>{urgent ? 'Vui lòng liên hệ cơ sở y tế hoặc cấp cứu gần nhất. Không chờ bác sĩ online.' : needsInfo ? 'Hãy cập nhật thêm thông tin sức khỏe rồi thử tạo lại.' : 'Lộ trình sẽ chỉ được áp dụng sau khi bác sĩ hoàn tất đánh giá.'}</Text>
    <View style={{ marginTop: 16, alignSelf: 'stretch' }}><AppButton label="Về màn lộ trình" onPress={onClose} /></View>
  </View>;
}
function GeneratingDaysState({ onCancel }: { onCancel?: () => void }) {
  const [progress, setProgress] = useState(8);
  useEffect(() => {
    // Không bao giờ chạm 100% khi chưa có dữ liệu: dừng ở 95% nghĩa là vẫn đang chờ AI.
    const timer = setInterval(() => setProgress((current) => Math.min(current + (current < 55 ? 8 : 3), 95)), 850);
    return () => clearInterval(timer);
  }, []);
  return <GeneratingRoadmapState progress={progress} title="Đang tạo lịch tập chi tiết"
    message={progress < 30 ? 'Đang chuẩn bị dữ liệu của bạn...' : progress < 65 ? 'Đang chia lịch từng ngày theo khung giờ...' : 'AI vẫn đang xử lý – chưa xong thì thanh này dừng ở 95%.'}
    onCancel={onCancel} />;
}
function GeneratingRoadmapState({ progress, title = 'Đang tạo phương án', message: customMessage, onCancel }: { progress: number; title?: string; message?: string; onCancel?: () => void }) {
  const message = customMessage ?? (progress < 30 ? 'Đang chuẩn bị dữ liệu của bạn...' : progress < 65 ? 'Đang phân tích mục tiêu và lịch tập...' : 'Đang hoàn thiện các phương án phù hợp...');
  // Giai đoạn tìm tài liệu: kiểm tra kho nội bộ trước, rồi mới tìm Internet cho bộ môn còn thiếu.
  const stageTitle = progress >= 30 && progress < 85 ? 'Đang tìm kiếm tài liệu' : title;
  return <View style={styles.generatingState} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: progress }} accessibilityLabel={stageTitle}>
    <View style={styles.generatingIcon}><Ionicons name={progress >= 30 && progress < 85 ? 'library-outline' : 'sparkles-outline'} size={30} color={colors.primary} /></View>
    <Text style={styles.generatingTitle}>{stageTitle}</Text>
    <Text style={styles.generatingMessage}>{message}</Text>
    {progress >= 30 && progress < 85 ? <View style={styles.generatingStages}>
      <Text style={styles.generatingStage}>{progress < 55 ? '●' : '✓'} Kiểm tra tài liệu nội bộ</Text>
      <Text style={styles.generatingStage}>{progress < 55 ? '○' : progress < 80 ? '●' : '✓'} Tìm tài liệu Internet cho bộ môn còn thiếu</Text>
    </View> : null}
    <View style={styles.generatingTrack}><View style={[styles.generatingValue, { width: `${progress}%` }]} /></View>
    <View style={styles.generatingMeta}><Text style={styles.generatingPercent}>{progress}%</Text><Text style={styles.generatingHint}>Có thể mất một chút thời gian</Text></View>
    {onCancel ? <View style={{ marginTop: 20, alignSelf: 'stretch' }}><AppButton label="Hủy" variant="secondary" onPress={onCancel} /></View> : null}
  </View>;
}
function OptionCard({ selected, onPress, title, detail }: { selected: boolean; onPress: () => void; title: string; detail: string }) { return <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected }} style={[styles.planCard, selected && styles.optionCardSelected]}><View style={styles.optionCopy}><Text style={styles.planTitle}>{title}</Text><Text style={styles.optionDetail}>{detail}</Text></View><Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={selected ? colors.primary : colors.border} /></Pressable>; }
function hapticLocal() { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); }

/** Chọn giờ sáng/trưa/tối cho từng ngày ăn; có nút áp dụng giờ của ngày đang chọn cho mọi ngày. */

/**
 * Bước 2: đánh giá tình trạng cơ thể hiện tại từ ảnh. Người dùng có 2 lựa chọn: chụp ảnh trực tiếp
 * hoặc tải ảnh lên; AI phân tích ảnh và kết quả được áp dụng ngay vào lộ trình.
 */
function PostureStep({ setSummary }: { setSummary: (value: string) => void }) {
  const [view, setView] = useState<'FRONT' | 'SIDE'>('FRONT');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [result, setResult] = useState<PostureImageAssessmentResponse | null>(null);
  const [pending, setPending] = useState<ImagePickerAsset | null>(null);
  const [message, setMessage] = useState('');

  const apply = (response: PostureImageAssessmentResponse) => {
    setResult(response);
    setStatus('success');
    // Ảnh chưa đủ rõ → không áp dụng vào lộ trình, buộc người dùng chọn/chụp ảnh tốt hơn.
    if (!response.reliable) { setSummary(''); return; }
    const metrics = response.shoulderImbalanceDegrees !== null
      ? `Vai lệch ${response.shoulderImbalanceDegrees.toFixed(1)}°, chậu nghiêng ${(response.pelvicTiltDegrees ?? 0).toFixed(1)}°, đầu đưa trước ${(response.forwardHeadDegrees ?? 0).toFixed(1)}°. `
      : '';
    setSummary(`${metrics}${response.overallCondition}${response.recommendations.length ? ` Gợi ý: ${response.recommendations.slice(0, 3).join('; ')}` : ''}`);
  };

  /** Chỉ chọn ảnh; AI chỉ chạy sau khi người dùng bấm xác nhận. */
  const choose = (asset: ImagePickerAsset) => {
    setPending(asset);
    setResult(null);
    setStatus('idle');
    setMessage('');
    setSummary('');
  };

  const analyze = async () => {
    if (!pending) return;
    setStatus('loading');
    setMessage('');
    try {
      apply(await postureService.assessImage(pending, view));
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof ApiError ? error.message : 'Không thể phân tích ảnh tư thế.');
    }
  };

  const pickLibrary = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { setStatus('error'); setMessage('Cần quyền truy cập ảnh để tải ảnh lên.'); return; }
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [3, 4], quality: 0.6 });
    if (!picked.canceled && picked.assets?.[0]) choose(picked.assets[0]);
  };

  const capture = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) { setStatus('error'); setMessage('Cần quyền camera để chụp ảnh tư thế.'); return; }
    const shot = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [3, 4], quality: 0.6, cameraType: view === 'FRONT' ? ImagePicker.CameraType.front : ImagePicker.CameraType.back });
    if (!shot.canceled && shot.assets?.[0]) choose(shot.assets[0]);
  };

  const [scanFallback] = useState(Platform.OS === 'web');
  const scan = scanFallback ? pickLibrary : capture;

  return <ScrollView contentContainerStyle={styles.stepBody}>
    <Card style={styles.postureViewer}>
      {pending ? <Image source={{ uri: pending.uri }} style={styles.posturePhoto} resizeMode="cover" /> : <Ionicons name="scan-outline" size={54} color={colors.aiAccent} />}
      <Text style={styles.postureViewerTitle}>{pending ? 'Ảnh tư thế đã chọn' : 'Khung kiểm tra tư thế'}</Text>
      <Text style={styles.postureViewerText}>{pending ? 'Ảnh chưa được phân tích. Bấm xác nhận bên dưới để AI đánh giá.' : 'Chụp hoặc tải ảnh toàn thân, đủ sáng, đứng thẳng để AI đánh giá tình trạng cơ thể hiện tại.'}</Text>
      <View style={styles.postureModeBadge}><Ionicons name="sparkles-outline" size={13} color={colors.aiAccent} /><Text style={[styles.postureModeText, { color: colors.aiAccent }]}>AI đánh giá từ ảnh</Text></View>
    </Card>

    <View style={styles.postureSegment}>
      <Pressable onPress={() => setView('FRONT')} accessibilityRole="button" accessibilityState={{ selected: view === 'FRONT' }} style={[styles.postureSegmentItem, view === 'FRONT' && styles.postureSegmentActive]}>
        <Text style={[styles.postureSegmentText, view === 'FRONT' && styles.selectedPrimary]}>Chính diện</Text>
      </Pressable>
      <Pressable onPress={() => setView('SIDE')} accessibilityRole="button" accessibilityState={{ selected: view === 'SIDE' }} style={[styles.postureSegmentItem, view === 'SIDE' && styles.postureSegmentActive]}>
        <Text style={[styles.postureSegmentText, view === 'SIDE' && styles.selectedPrimary]}>Nghiêng bên</Text>
      </Pressable>
    </View>

    <View style={styles.postureActions}>
      <View style={{ flex: 1 }}><AppButton label={scanFallback ? 'Chọn ảnh' : 'Chụp ảnh'} icon="camera-outline" variant="ai" onPress={() => void scan()} disabled={status === 'loading'} /></View>
      <View style={{ flex: 1 }}><AppButton label="Tải ảnh lên" icon="image-outline" variant="secondary" onPress={() => void pickLibrary()} disabled={status === 'loading'} /></View>
    </View>

    {pending ? <AppButton label={result ? 'Đánh giá lại' : 'Xác nhận & đánh giá'} icon="checkmark-circle-outline" onPress={() => void analyze()} loading={status === 'loading'} /> : null}

    {status === 'loading' ? <Text style={styles.postureHint}>AI đang đánh giá tình trạng cơ thể, vui lòng đợi...</Text> : null}
    {status === 'error' ? <Text style={styles.error}>{message}</Text> : null}

    {result ? <Card>
      <View style={styles.postureResultRow}>
        <Text style={styles.postureResultTitle}>Tình trạng cơ thể hiện tại</Text>
        <Text style={[styles.postureReliable, { color: result.reliable ? colors.success : colors.warning }]}>{result.reliable ? 'Đủ tin cậy' : 'Độ tin cậy thấp'}</Text>
      </View>
      {result.shoulderImbalanceDegrees !== null ? <View style={styles.postureMetrics}>
        <MetricTile label="Chênh lệch vai" value={`${result.shoulderImbalanceDegrees.toFixed(1)}°`} />
        <MetricTile label="Nghiêng chậu" value={`${(result.pelvicTiltDegrees ?? 0).toFixed(1)}°`} />
        <MetricTile label="Đầu đưa trước" value={`${(result.forwardHeadDegrees ?? 0).toFixed(1)}°`} />
      </View> : <Text style={styles.postureUnreliable}>Chưa đủ rõ để đo chính xác. Hãy chụp lại toàn thân, đủ sáng.</Text>}
      <View style={styles.postureSummaryBox}>
        <Ionicons name="sparkles-outline" size={14} color={colors.aiAccent} />
        <View style={{ flex: 1 }}>
          <Text style={styles.postureSummaryTitle}>Đánh giá tình trạng cơ thể</Text>
          <Text style={styles.postureSummaryText}>{result.overallCondition}</Text>
        </View>
      </View>
      {result.observedIssues.length ? <View style={styles.postureFindings}>
        {result.observedIssues.map((issue) => <View key={issue} style={styles.postureFindingRow}>
          <View style={styles.postureFindingDot} />
          <Text style={styles.postureFindingText}>{issue}</Text>
        </View>)}
      </View> : null}
      {result.recommendations.length ? <View style={styles.postureFindings}>
        {result.recommendations.map((item) => <View key={item} style={styles.postureFindingRow}>
          <Ionicons name="fitness-outline" size={11} color={colors.primary} style={{ marginTop: 4 }} />
          <Text style={styles.postureFindingText}>{item}</Text>
        </View>)}
      </View> : null}
      {result.reliable ? <View style={styles.postureApplied}>
        <Ionicons name="checkmark-circle" size={14} color={colors.success} />
        <Text style={styles.postureAppliedText}>Đã áp dụng vào lộ trình của bạn</Text>
      </View> : <View style={styles.postureApplied}>
        <Ionicons name="alert-circle" size={14} color={colors.warning} />
        <Text style={[styles.postureAppliedText, { color: colors.warning }]}>Chưa áp dụng: hãy chọn ảnh toàn thân rõ hơn rồi đánh giá lại</Text>
      </View>}
      <Pressable onPress={() => { setResult(null); setPending(null); setStatus('idle'); setSummary(''); }} accessibilityRole="button" style={styles.postureClear}>
        <Ionicons name="trash-outline" size={14} color={colors.error} />
        <Text style={styles.postureClearText}>Xoá kết quả và đánh giá lại</Text>
      </Pressable>
    </Card> : null}

    <Text style={styles.postureHint}>Kết quả chỉ hỗ trợ chọn bài tập, không thay thế chẩn đoán y khoa.</Text>
  </ScrollView>;
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return <View style={styles.metricTile}>
    <Text style={styles.metricValue}>{value}</Text>
    <Text style={styles.metricLabel}>{label}</Text>
  </View>;
}

const styles = StyleSheet.create({
  profileNote: { flexDirection: 'row', gap: 10, marginTop: 18, padding: 14, borderRadius: 14, backgroundColor: colors.primarySoft },
  profileNoteTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800', marginBottom: 4 },
  container: { flex: 1, backgroundColor: colors.background },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: 14, paddingHorizontal: spacing.lg }, navButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { flex: 1, height: 4, overflow: 'hidden', borderRadius: 2, backgroundColor: colors.border }, progressValue: { height: '100%', borderRadius: 2, backgroundColor: colors.primary },
  contentHeader: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.md }, stepCount: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1 }, heading: { marginTop: 8, color: colors.textPrimary, fontSize: 30, lineHeight: 36, fontWeight: '800' }, subheading: { marginTop: 8, color: colors.textSecondary, fontSize: 14, lineHeight: 20 }, animatedContent: { flex: 1 }, stepBody: { flexGrow: 1, gap: 12, paddingHorizontal: spacing.xl, paddingBottom: 18 }, bottomBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: 16 }, hint: { flex: 1, color: colors.textSecondary, fontSize: 11, lineHeight: 16 }, hintError: { color: colors.error, fontWeight: '700' }, nextFab: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 28, backgroundColor: colors.primary }, nextFabDisabled: { backgroundColor: colors.border },
  skipButton: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  skipText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  titleInput: { minHeight: 64, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, color: colors.textPrimary, fontSize: 20, fontWeight: '700' }, counterRow: { flexDirection: 'row', justifyContent: 'space-between' }, inputHint: { color: colors.textSecondary, fontSize: 12 }, counter: { color: colors.textSecondary, fontSize: 12 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.primarySoft }, chipText: { color: colors.primaryDark, fontSize: 12, fontWeight: '700' },
  diseasePrompt: { marginTop: 12, color: colors.textPrimary, fontSize: 14, fontWeight: '800' }, diseaseHint: { color: colors.textSecondary, fontSize: 11, lineHeight: 16 }, diseaseChoices: { gap: 7 }, diseaseChoice: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, backgroundColor: colors.surface }, diseaseChoiceSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft }, diseaseChoiceText: { flex: 1, color: colors.textPrimary, fontSize: 12, fontWeight: '700' }, diseaseCode: { color: colors.textSecondary, fontSize: 10, fontWeight: '800' },
  optionCard: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface }, optionCardSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft }, optionCopy: { flex: 1 }, optionTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' }, optionDetail: { marginTop: 4, color: colors.textSecondary, fontSize: 13 },
  dayGrid: { gap: 8 }, dayChip: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface }, dayChipSelected: { borderColor: colors.primary, backgroundColor: colors.primary }, dayChipName: { flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: '700' }, dayChipDate: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' }, selectedText: { color: colors.textInverse },
  tabs: { gap: 8, paddingBottom: 4, alignItems: 'center' }, dayTab: { minWidth: 66, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised }, dayTabSelected: { backgroundColor: colors.primary, borderColor: colors.primary }, dayTabText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800' }, scheduleSummary: { padding: 14, borderRadius: radius.md, backgroundColor: colors.primarySoft }, summaryStrong: { color: colors.primaryDark, fontSize: 18, fontWeight: '800' }, summaryMuted: { marginTop: 3, color: colors.textSecondary, fontSize: 12, lineHeight: 18 }, periodBlock: { paddingTop: 14, borderTopWidth: 1, borderColor: colors.border }, periodHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, periodTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' }, addSlot: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.sm, backgroundColor: colors.primarySoft }, addSlotText: { color: colors.primary, fontSize: 12, fontWeight: '800' }, slotCard: { marginTop: 9, padding: 11, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised }, timeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, timeInput: { flex: 1, minHeight: 42, borderRadius: 8, backgroundColor: colors.surface, color: colors.textPrimary, textAlign: 'center', fontWeight: '700' }, toText: { color: colors.textSecondary }, removeSlot: { width: 36, height: 42, alignItems: 'center', justifyContent: 'center' }, activityList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }, activityChip: { paddingVertical: 7, paddingHorizontal: 9, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, backgroundColor: colors.surface }, activityChipSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft }, activityText: { color: colors.textSecondary, fontSize: 10, fontWeight: '700' }, selectedPrimary: { color: colors.primary }, activityInput: { minHeight: 40, marginTop: 9, paddingHorizontal: 10, borderRadius: 8, backgroundColor: colors.surface, color: colors.textPrimary, fontSize: 12 }, durationText: { marginTop: 5, color: colors.textSecondary, fontSize: 10 }, error: { color: colors.error, fontSize: 12, lineHeight: 18 }, copyButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.sm, backgroundColor: colors.primarySoft }, copyText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  reviewHero: { alignItems: 'center', padding: 18, borderRadius: radius.md, backgroundColor: colors.primarySoft }, reviewName: { marginTop: 7, color: colors.primaryDark, fontSize: 18, fontWeight: '800' }, reviewRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }, reviewRowText: { flex: 1 }, reviewDay: { color: colors.textPrimary, fontWeight: '800' }, editButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  previewWrap: { flex: 1, paddingBottom: spacing.lg }, planList: { gap: 10, paddingHorizontal: spacing.xl, paddingBottom: 12 }, planBlock: { gap: 2 }, planCard: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 6 }, planTitle: { color: colors.textPrimary, fontSize: 16, lineHeight: 22, fontWeight: '800' }, optionOverview: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 }, optionFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 }, optionMeta: { color: colors.textSecondary, fontSize: 11 }, optionLink: { flexDirection: 'row', alignItems: 'center', gap: 2 }, optionLinkText: { color: colors.primary, fontSize: 12, fontWeight: '800' }, detailBody: { paddingHorizontal: spacing.xl, paddingBottom: 16 }, detailActions: { gap: 8, paddingHorizontal: spacing.xl, paddingTop: 10 }, pendingBanner: { marginBottom: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.warningSoft, gap: 4 }, pendingTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' }, pendingText: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 }, previewPager: { gap: 12, paddingHorizontal: spacing.xl, paddingBottom: 16 }, previewPage: { width: 320, maxHeight: 430, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.surface }, previewPageContent: { padding: 18 }, previewTopline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, variant: { color: colors.primary, fontSize: 12, fontWeight: '800' }, badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 }, goalBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.successSoft }, goalBadgeText: { color: colors.success, fontSize: 9, fontWeight: '800' }, previewTitle: { marginTop: 10, color: colors.textPrimary, fontSize: 20, lineHeight: 26, fontWeight: '800' }, previewLabel: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' }, previewSection: { marginTop: 16 }, previewOverview: { marginTop: 6, color: colors.textSecondary, fontSize: 13, lineHeight: 20 }, previewMeta: { marginTop: 8, color: colors.textSecondary, fontSize: 12 }, weekRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 9 }, weekBadge: { width: 22, height: 22, paddingTop: 3, borderRadius: 11, backgroundColor: colors.primarySoft, color: colors.primary, fontSize: 11, fontWeight: '800', textAlign: 'center' }, weekPlan: { flex: 1, color: colors.textPrimary, fontSize: 12, lineHeight: 18 }, safetyBox: { marginTop: 16, padding: 11, borderRadius: radius.sm, backgroundColor: '#FDF6E9' }, safety: { marginTop: 6, color: '#8A6A3C', fontSize: 12, lineHeight: 18 }, source: { color: colors.textSecondary, fontSize: 11 }, selectPlan: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 16, borderRadius: radius.sm, backgroundColor: colors.primarySoft }, selectPlanSelected: { backgroundColor: colors.primary }, selectPlanText: { color: colors.primary, fontWeight: '800' }, pagerDots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: spacing.md }, pagerDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border }, pagerDotActive: { width: 18, backgroundColor: colors.primary }, emptyState: { paddingHorizontal: spacing.xl, gap: 14 }, done: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, gap: 14 }, doneIcon: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center', borderRadius: 42, backgroundColor: colors.success }, doneTitle: { color: colors.textPrimary, fontSize: 28, fontWeight: '800', textAlign: 'center' }, doneDetail: { color: colors.textSecondary, fontSize: 15, textAlign: 'center' },
  generatingState: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: 10 }, generatingIcon: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', borderRadius: 32, backgroundColor: colors.primarySoft }, generatingTitle: { marginTop: 8, color: colors.textPrimary, fontSize: 21, fontWeight: '800', textAlign: 'center' }, generatingMessage: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, textAlign: 'center' }, generatingTrack: { height: 10, marginTop: 14, overflow: 'hidden', borderRadius: 5, backgroundColor: colors.border }, generatingValue: { height: '100%', borderRadius: 5, backgroundColor: colors.primary }, generatingMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }, generatingPercent: { color: colors.primary, fontSize: 12, fontWeight: '800' }, generatingHint: { color: colors.textSecondary, fontSize: 11 }, generatingStages: { gap: 4, marginTop: 4, alignSelf: 'stretch', paddingHorizontal: 4 }, generatingStage: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
  routingState: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: 11 }, routingUrgent: { backgroundColor: colors.errorSoft }, routingIcon: { width: 66, height: 66, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', borderRadius: 33, backgroundColor: colors.primarySoft }, routingIconUrgent: { backgroundColor: '#FBE4E8' }, routingTitle: { color: colors.textPrimary, fontSize: 21, fontWeight: '800', textAlign: 'center' }, routingMessage: { color: colors.textPrimary, fontSize: 14, lineHeight: 21, textAlign: 'center' }, routingHint: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  activityPresets: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 },
  activityPresetSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  activityPresetText: { color: colors.textSecondary, fontSize: 10, fontWeight: '700' },
  favoriteChip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, backgroundColor: colors.surface, overflow: 'hidden' },
  favoriteChipLabel: { paddingVertical: 7, paddingLeft: 9, paddingRight: 5 },
  favoriteChipRemove: { paddingHorizontal: 5, paddingVertical: 8 },
  addFavoriteChip: { minHeight: 31, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 9, borderRadius: radius.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: colors.primarySoft },
  addFavoriteText: { color: colors.primary, fontSize: 10, fontWeight: '800' },
  draftRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7 },
  draftInput: { flex: 1, minHeight: 40, paddingHorizontal: 10, borderRadius: 8, backgroundColor: colors.surface, color: colors.textPrimary, fontSize: 12 },
  draftSave: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.primary },
  draftCancel: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' },
  postureViewer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 30, gap: 6, borderWidth: 1, borderColor: colors.aiAccentSoft, backgroundColor: colors.surface },
  postureViewerTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', marginTop: 8 },
  postureViewerText: { color: colors.textSecondary, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  postureModeBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.secondarySoft },
  postureModeText: { color: colors.textSecondary, fontSize: 11, fontWeight: '600' },
  postureSegment: { flexDirection: 'row', gap: 8, padding: 4, borderRadius: radius.lg, backgroundColor: colors.secondarySoft },
  postureSegmentItem: { flex: 1, paddingVertical: 11, borderRadius: radius.md, alignItems: 'center' },
  postureSegmentActive: { backgroundColor: colors.surface },
  postureSegmentText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  postureResultRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  postureResultTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  postureReliable: { fontSize: 11, fontWeight: '800' },
  postureMetrics: { flexDirection: 'row', gap: 8, marginTop: 12 },
  metricTile: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: radius.lg, backgroundColor: colors.primarySofter },
  metricValue: { color: colors.primary, fontSize: 17, fontWeight: '800' },
  metricLabel: { color: colors.textSecondary, fontSize: 10, marginTop: 4, textAlign: 'center' },
  postureUnreliable: { color: colors.warning, lineHeight: 20, marginTop: 13, fontSize: 13 },
  postureFindings: { marginTop: 14, gap: 7 },
  postureFindingRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  postureFindingDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary, marginTop: 7 },
  postureFindingText: { flex: 1, color: colors.textSecondary, lineHeight: 20, fontSize: 12 },
  postureSummaryBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginTop: 14, padding: 10, borderRadius: radius.sm, backgroundColor: colors.aiAccentSoft },
  postureSummaryTitle: { color: colors.aiAccent, fontSize: 11, fontWeight: '800', marginBottom: 3 },
  postureSummaryText: { flex: 1, color: colors.textPrimary, fontSize: 11, lineHeight: 17 },
  postureClear: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 12, minHeight: 36 },
  postureClearText: { color: colors.error, fontSize: 11, fontWeight: '700' },
  postureHint: { color: colors.textSecondary, fontSize: 11, lineHeight: 17, textAlign: 'center' },
  posturePhoto: { width: '100%', height: 220, borderRadius: radius.md, marginBottom: 6 },
  postureActions: { flexDirection: 'row', gap: 10 },
  postureApplied: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  postureAppliedText: { color: colors.success, fontSize: 11, fontWeight: '700' },
  nutritionWrap: { paddingBottom: 18 },
  nutritionCard: { gap: 8 },
  nutritionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nutritionTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  nutritionHint: { color: colors.textSecondary, fontSize: 11, lineHeight: 16 },
  nutritionDays: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  nutritionPromptRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  selectAllButton: { marginTop: 12, paddingHorizontal: 10, minHeight: 30, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  selectAllText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  nutritionDay: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 10, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  nutritionDaySelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  nutritionDayText: { color: colors.textPrimary, fontSize: 11, fontWeight: '700' },
  chipSelected: { backgroundColor: colors.primary },
  objectiveBlock: { padding: 14, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  objectiveInput: { minHeight: 84, marginTop: 10, padding: 12, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised, color: colors.textPrimary, fontSize: 13, textAlignVertical: 'top' },
});
