import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { Pedometer } from 'expo-sensors';
import * as Speech from 'expo-speech';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { profileService } from '@/api/services/profile.service';
import AppButton from '@/components/ui/AppButton';
import Card from '@/components/ui/Card';
import Screen from '@/components/ui/Screen';
import SectionHeader from '@/components/ui/SectionHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import {
  RUNNING_LOCATION_TASK, addSteps, appendForegroundLocation, clearActiveRun, createRun,
  elapsedMs, finishRun, getActiveRun, getRunHistory, pauseRun, resumeRun, seedOrigin, type RunSession,
} from '@/features/Health/services/runningTracker';

const GOALS = [
  { key: 'fat-burn', label: 'Giảm mỡ', icon: 'flame-outline' as const },
  { key: '5k', label: 'Chinh phục 5K', icon: 'flag-outline' as const },
  { key: '10k', label: 'Chinh phục 10K', icon: 'trophy-outline' as const },
  { key: 'endurance', label: 'Duy trì sức bền', icon: 'heart-outline' as const },
];
const PLAN_KEY = 'running-tracker:plan';
// Expo Go không hỗ trợ theo dõi vị trí chạy nền; trên đó chỉ theo dõi GPS khi app mở.
const IN_EXPO_GO = Constants.executionEnvironment === 'storeClient';

function formatTime(milliseconds: number) {
  const total = Math.floor(milliseconds / 1000);
  return `${String(Math.floor(total / 3600)).padStart(2, '0')}:${String(Math.floor(total / 60) % 60).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
function formatPace(seconds: number | null | undefined) {
  if (!seconds || !Number.isFinite(seconds) || seconds > 1800) return '--:--';
  return `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;
}
function goalLabel(goal: string) { return GOALS.find((item) => item.key === goal)?.label ?? goal; }

export default function RunningCardioPage() {
  const profileQuery = useQuery({ queryKey: ['profile', 'me'], queryFn: profileService.getMine });
  const [goal, setGoal] = useState('endurance');
  const [session, setSession] = useState<RunSession | null>(null);
  const [history, setHistory] = useState<RunSession[]>([]);
  const [locationStatus, setLocationStatus] = useState('Chưa cấp quyền vị trí');
  const [motionAvailable, setMotionAvailable] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [rpe, setRpe] = useState<number | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [healthMessage, setHealthMessage] = useState('');
  const foregroundSubscription = useRef<Location.LocationSubscription | null>(null);
  const stepSubscription = useRef<{ remove: () => void } | null>(null);
  const stepBaseline = useRef<number | null>(null);
  const cadenceWindowStart = useRef(0);
  const lastSpeechAt = useRef(0);
  const lastLapKilometer = useRef(0);
  const lastGuidance = useRef('');
  const sessionRef = useRef<RunSession | null>(null);

  const refresh = useCallback(async () => {
    const [active, runs, selectedGoal] = await Promise.all([getActiveRun(), getRunHistory(), AsyncStorage.getItem(PLAN_KEY)]);
    setSession(active);
    sessionRef.current = active;
    setHistory(runs);
    if (selectedGoal && GOALS.some((item) => item.key === selectedGoal)) setGoal(selectedGoal);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const stopSensors = useCallback(async () => {
    foregroundSubscription.current?.remove();
    foregroundSubscription.current = null;
    stepSubscription.current?.remove();
    stepSubscription.current = null;
    try {
      if (await Location.hasStartedLocationUpdatesAsync(RUNNING_LOCATION_TASK)) {
        await Location.stopLocationUpdatesAsync(RUNNING_LOCATION_TASK);
      }
    } catch { /* Location task may be unavailable in Expo Go or after OS termination. */ }
  }, []);

  useEffect(() => () => {
    foregroundSubscription.current?.remove();
    stepSubscription.current?.remove();
    void Location.hasStartedLocationUpdatesAsync(RUNNING_LOCATION_TASK)
      .then(async (started) => { if (started) await Location.stopLocationUpdatesAsync(RUNNING_LOCATION_TASK); })
      .catch(() => {});
    Speech.stop();
  }, []);

  const startSensors = useCallback(async () => {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') throw new Error('Cần quyền vị trí khi dùng ứng dụng để ghi quãng đường chạy.');
    setLocationStatus('Đã cấp quyền vị trí khi dùng ứng dụng');

    let background = false;
    if (!IN_EXPO_GO && (Platform.OS === 'ios' || Platform.OS === 'android')) {
      try {
        const bg = await Location.requestBackgroundPermissionsAsync();
        background = bg.status === 'granted';
      } catch { background = false; }
    }

    const options: Location.LocationOptions = {
      accuracy: Location.Accuracy.BestForNavigation,
      distanceInterval: 5,
      timeInterval: 1000,
      mayShowUserSettingsDialog: true,
    };
    foregroundSubscription.current = await Location.watchPositionAsync(options, (location) => {
      void appendForegroundLocation(location).then(refresh).catch(() => {});
    });

    if (background) {
      try {
        await Location.startLocationUpdatesAsync(RUNNING_LOCATION_TASK, {
          ...options,
          pausesUpdatesAutomatically: false,
          showsBackgroundLocationIndicator: true,
          foregroundService: { notificationTitle: 'Đang theo dõi buổi chạy', notificationBody: 'Health Assistant đang ghi nhận quãng đường của bạn.' },
        });
        setLocationStatus('GPS hoạt động khi mở app và chạy nền');
      } catch {
        setLocationStatus('GPS hoạt động khi mở app; chưa bật được chạy nền trên bản build này');
      }
    } else if (IN_EXPO_GO) {
      setLocationStatus('Expo Go: GPS hoạt động khi mở app (chạy nền cần dev build)');
    } else {
      setLocationStatus('GPS hoạt động khi mở app; quyền chạy nền chưa được cấp');
    }

    const available = await Pedometer.isAvailableAsync().catch(() => false);
    if (available) {
      const permission = await Pedometer.requestPermissionsAsync().catch(() => ({ granted: false } as { granted: boolean }));
      const granted = permission.granted;
      setMotionAvailable(granted);
      if (granted) {
        stepBaseline.current = null;
        cadenceWindowStart.current = Date.now();
        stepSubscription.current = Pedometer.watchStepCount(({ steps }) => {
          if (stepBaseline.current === null) {
            stepBaseline.current = steps;
            cadenceWindowStart.current = Date.now();
            return;
          }
          const delta = Math.max(0, steps - stepBaseline.current);
          stepBaseline.current = steps;
          const minutes = Math.max(1 / 60, (Date.now() - cadenceWindowStart.current) / 60_000);
          if (delta > 0) void addSteps(delta, Math.round(delta / minutes)).then((next) => {
            if (next) { setSession(next); sessionRef.current = next; }
          });
          if (Date.now() - cadenceWindowStart.current >= 60_000) cadenceWindowStart.current = Date.now();
        });
      }
    } else setMotionAvailable(false);
  }, [refresh]);

  // Mỗi lần vào màn: hỏi quyền vị trí iPhone (nếu chưa cấp) và kiểm tra tín hiệu GPS
  // để quãng đường được tính chính xác ngay từ điểm xuất phát.
  useFocusEffect(useCallback(() => {
    let alive = true;
    void (async () => {
      try {
        // Web: trình duyệt sẽ hỏi quyền vị trí (cần HTTPS hoặc localhost).
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!alive) return;
        if (permission.status !== 'granted') {
          setLocationStatus(Platform.OS === 'web'
            ? 'Chưa cấp quyền vị trí · cho phép trình duyệt truy cập vị trí'
            : 'Chưa cấp quyền vị trí · mở Cài đặt iPhone > Health Assistant > Vị trí');
          return;
        }
        setLocationStatus('Đã cấp quyền vị trí · đang chờ tín hiệu GPS');
        const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (!alive) return;
        const accuracy = current.coords.accuracy;
        setLocationStatus(accuracy != null && accuracy > 50
          ? `GPS yếu · sai số ±${Math.round(accuracy)} m, nên đứng nơi thoáng`
          : `GPS sẵn sàng${accuracy != null ? ` · sai số ±${Math.round(accuracy)} m` : ''}`);
      } catch {
        if (alive) setLocationStatus(Platform.OS === 'web'
          ? 'Trình duyệt không cho lấy vị trí · kiểm tra quyền vị trí của trang'
          : 'Đã cấp quyền vị trí · chưa lấy được tín hiệu GPS');
      }
    })();
    return () => { alive = false; };
  }, []));

  useFocusEffect(useCallback(() => {
    let alive = true;
    void refresh().then(async () => {
      if (!alive) return;
      const restored = await getActiveRun();
      if (!restored || restored.status !== 'IN_PROGRESS') return;
      Alert.alert(
        'Khôi phục buổi chạy?',
        `Tìm thấy phiên chạy chưa kết thúc, đã ghi ${(restored.distanceMeters / 1000).toFixed(2)} km. Bạn muốn tiếp tục theo dõi hay lưu kết quả hiện có?`,
        [
          { text: 'Lưu kết quả hiện có', onPress: () => { void stopSensors().then(() => finishRun(null, profileQuery.data?.weightKg ?? null)).then(() => refresh()); } },
          { text: 'Tiếp tục chạy', onPress: () => { void startSensors().then(refresh).catch(() => Alert.alert('Chưa khôi phục được GPS', 'Hãy kiểm tra quyền vị trí trong Cài đặt iPhone.')); } },
        ],
      );
    });
    return () => { alive = false; };
  }, [profileQuery.data?.weightKg, refresh, startSensors, stopSensors]));

  const sessions7d = useMemo(() => history.filter((run) => run.endedAt && now - run.endedAt <= 7 * 86_400_000), [history, now]);
  const weekDistance = sessions7d.reduce((sum, run) => sum + run.distanceMeters, 0);
  const latestRun = sessions7d[0];
  const currentElapsed = session ? elapsedMs(session, now) : 0;
  const distanceKm = (session?.distanceMeters ?? 0) / 1000;
  const currentPace = distanceKm >= 0.02 ? currentElapsed / 1000 / distanceKm : null;
  const profileAge = profileQuery.data?.age ?? null;
  const estimatedHrMax = profileAge ? 220 - profileAge : null;
  const zone2 = estimatedHrMax ? `${Math.round(estimatedHrMax * 0.6)}–${Math.round(estimatedHrMax * 0.7)} BPM (ước tính)` : 'Cần tuổi trong hồ sơ để ước tính';

  const strategy = useMemo(() => {
    const recoveryAdjusted = latestRun?.rpe != null && latestRun.rpe >= 8;
    if (!history.length && weekDistance === 0) {
      return {
        title: 'Chạy đánh giá nền tảng · 15 phút',
        detail: 'Chạy hoặc đi bộ nhanh ở mức thoải mái. Đây là buổi baseline để ghi nhận pace và nhịp chân ban đầu.',
        pace: 480,
        stage: 'Khởi động 3 phút đi bộ · 9 phút chạy/đi bộ thoải mái · 3 phút thả lỏng.',
      };
    }
    if (recoveryAdjusted) {
      return {
        title: 'Chạy phục hồi nhẹ · Zone 1–2',
        detail: 'Buổi gần nhất có RPE cao. Giữ nỗ lực nhẹ, rút ngắn buổi tập và dành thêm thời gian phục hồi.',
        pace: Math.max(420, (latestRun?.averagePaceSeconds ?? 480) + 45),
        stage: 'Khởi động 5 phút đi bộ · 15–20 phút chạy rất nhẹ · thả lỏng 5 phút.',
      };
    }
    const pace = latestRun?.averagePaceSeconds ?? 480;
    const goalText = goal === '5k' ? 'Chinh phục 5K' : goal === '10k' ? 'Chinh phục 10K' : goalLabel(goal);
    const safeWeeklyTarget = weekDistance > 0 ? Math.min(5, weekDistance / 1000 * 1.1) : 2;
    return {
      title: goal === 'fat-burn' ? 'Chạy nền tảng Zone 2 · 30 phút' : `Buổi sức bền cho mục tiêu ${goalText}`,
      detail: `Tải 7 ngày gần nhất ${(weekDistance / 1000).toFixed(1)} km. Giữ mức tăng tuần kế tiếp không quá 10% (mục tiêu tham khảo tối đa ${safeWeeklyTarget.toFixed(1)} km). Pace ban đầu lấy từ buổi gần nhất; giảm tốc nếu thấy gắng sức.`,
      pace: pace,
      stage: goal === '5k' || goal === '10k'
        ? 'Khởi động 8 phút nhẹ · 4 × 3 phút nhịp vừa, xen 2 phút đi bộ/chạy chậm · thả lỏng 5 phút.'
        : 'Khởi động 5 phút đi bộ nhanh · chạy nhẹ 20 phút · thả lỏng 5 phút.',
    };
  }, [goal, history.length, latestRun, weekDistance]);

  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS' || !currentPace || distanceKm < 0.05) return;
    const tooFast = currentPace < session.targetPaceSeconds * 0.92;
    const tooSlow = currentPace > session.targetPaceSeconds * 1.12;
    const guidance = tooFast ? 'fast' : tooSlow ? 'slow' : '';
    const km = Math.floor(distanceKm);
    const isLap = km > lastLapKilometer.current && km > 0;
    if (isLap) {
      lastLapKilometer.current = km;
      const lapMessage = `Đã hoàn thành ${km} ki lô mét. Thời gian ${formatTime(currentElapsed)}. Pace trung bình ${formatPace(currentPace)} phút mỗi ki lô mét.`;
      Speech.speak(lapMessage, { language: 'vi-VN', rate: 0.95 });
      lastSpeechAt.current = Date.now();
      lastGuidance.current = '';
      return;
    }
    if (guidance && (guidance !== lastGuidance.current || Date.now() - lastSpeechAt.current >= 45_000)) {
      if (Date.now() - lastSpeechAt.current < 45_000) return;
      const paceText = formatPace(session.targetPaceSeconds).replace(':', ' phút ');
      Speech.speak(guidance === 'fast'
        ? `Bạn đang chạy nhanh hơn mục tiêu. Hãy giảm tốc độ về khoảng ${paceText} phút mỗi ki lô mét.`
        : `Bạn đang chạy chậm hơn mục tiêu. Tăng nhịp từ từ nếu vẫn cảm thấy thoải mái.`, { language: 'vi-VN', rate: 0.95 });
      lastSpeechAt.current = Date.now();
      lastGuidance.current = guidance;
    }
  }, [currentElapsed, currentPace, distanceKm, session]);

  const startWorkout = async () => {
    setBusy(true);
    try {
      await AsyncStorage.setItem(PLAN_KEY, goal);
      // GPS quality check and 3-2-1 start flow.
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') throw new Error('Bạn chưa cấp quyền vị trí. Có thể cấp quyền trong Cài đặt iPhone để bắt đầu theo dõi.');
      const first = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.BestForNavigation });
      if ((first.coords.accuracy ?? 999) > 50) {
        const proceed = await new Promise<boolean>((resolve) => Alert.alert(
          'Tín hiệu GPS yếu',
          `Độ chính xác hiện tại khoảng ${Math.round(first.coords.accuracy ?? 999)} m. Bạn có thể đợi tín hiệu tốt hơn hoặc tiếp tục; đoạn GPS yếu sẽ được đánh dấu.`,
          [{ text: 'Đợi thêm', style: 'cancel', onPress: () => resolve(false) }, { text: 'Tiếp tục', onPress: () => resolve(true) }],
        ));
        if (!proceed) return;
      }
      for (let number = 3; number >= 1; number -= 1) {
        setCountdown(number);
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
      setCountdown(null);
      const created = await createRun({ goal, strategy: strategy.title, targetPaceSeconds: strategy.pace });
      setSession(created);
      sessionRef.current = created;
      lastLapKilometer.current = 0;
      lastSpeechAt.current = 0;
      lastGuidance.current = '';
      // Điểm gốc = vị trí vừa kiểm tra GPS: quãng đường tính từ đúng lúc bật.
      await seedOrigin(first);
      Speech.speak('Bắt đầu buổi chạy. Chúc bạn tập luyện an toàn.', { language: 'vi-VN' });
      await startSensors();
      setHealthMessage('');
    } catch (error) {
      setCountdown(null);
      Alert.alert('Chưa bắt đầu được', error instanceof Error ? error.message : 'Vui lòng kiểm tra quyền vị trí và thử lại.');
      await clearActiveRun();
      setSession(null);
      sessionRef.current = null;
    } finally { setBusy(false); }
  };

  const pauseWorkout = async () => {
    await stopSensors();
    const paused = await pauseRun();
    setSession(paused);
    sessionRef.current = paused;
    Speech.stop();
  };

  const resumeWorkout = async () => {
    setBusy(true);
    try {
      await startSensors();
      const resumed = await resumeRun();
      setSession(resumed);
      sessionRef.current = resumed;
    } catch (error) {
      Alert.alert('Chưa tiếp tục được', error instanceof Error ? error.message : 'Kiểm tra quyền vị trí.');
    } finally { setBusy(false); }
  };

  const finishWorkout = async () => {
    if (distanceKm < 0.2 && currentElapsed < 120_000) {
      Alert.alert('Buổi chạy còn ngắn', 'Cần tối thiểu 0,2 km hoặc 2 phút để tạo báo cáo. Bạn muốn tiếp tục chạy hay hủy buổi tập?', [
        { text: 'Tiếp tục chạy', style: 'cancel' },
        { text: 'Hủy buổi tập', style: 'destructive', onPress: () => { void stopSensors().then(clearActiveRun).then(() => { setSession(null); sessionRef.current = null; }); } },
      ]);
      return;
    }
    await stopSensors();
    if (rpe == null) {
      Alert.alert('Đánh giá mức độ nỗ lực', 'Bạn cảm thấy buổi chạy này nặng đến mức nào?', [
        { text: 'Bỏ qua (ước tính)', onPress: () => { void completeRun(null); } },
        ...[3, 5, 7, 9].map((value) => ({ text: String(value), onPress: () => { setRpe(value); void completeRun(value); } })),
      ]);
      return;
    }
    await completeRun(rpe);
  };

  const completeRun = async (score: number | null) => {
    setBusy(true);
    try {
      const completed = await finishRun(score, profileQuery.data?.weightKg ?? null);
      setSession(null);
      sessionRef.current = null;
      setHistory(await getRunHistory());
      setHealthMessage(completed ? 'Báo cáo đã lưu trên thiết bị. Chưa đồng bộ Apple Health vì ứng dụng chưa tích hợp HealthKit.' : 'Không tìm thấy buổi chạy cần lưu.');
      setRpe(null);
      Speech.speak('Buổi chạy đã lưu. Hãy uống nước và dành thời gian phục hồi.', { language: 'vi-VN' });
    } catch {
      Alert.alert('Chưa lưu được', 'Phiên chạy vẫn được lưu cục bộ để bạn có thể khôi phục sau.');
    } finally { setBusy(false); }
  };

  const strategyPaceText = `${formatPace(strategy.pace)} phút/km`;
  const recentCount = sessions7d.length;

  return <Screen title="Running & Cardio" subtitle="Huấn luyện viên điều tốc cá nhân" showBack>
    {profileQuery.isPending ? <LoadingState label="Đang đọc hồ sơ và lịch sử chạy..." /> : null}
    {profileQuery.isError ? <ErrorState message="Không tải được hồ sơ. Chiến thuật vẫn dùng quy tắc an toàn cục bộ." onRetry={() => void profileQuery.refetch()} /> : null}

    {!session ? <>
      <Card style={styles.hero}>
        <View style={styles.heroIcon}><Ionicons name="navigate-outline" size={26} color={colors.primary} /></View>
        <Text style={styles.heroTitle}>Chọn mục tiêu buổi chạy</Text>
        <Text style={styles.helper}>Chiến thuật cá nhân dựa trên hồ sơ và hoạt động 7 ngày gần nhất.</Text>
        <View style={styles.goalGrid}>
          {GOALS.map((item) => <Pressable key={item.key} onPress={() => { setGoal(item.key); void AsyncStorage.setItem(PLAN_KEY, item.key); }} accessibilityRole="radio" accessibilityState={{ checked: goal === item.key }} style={({ pressed }) => [styles.goalOption, goal === item.key && styles.goalSelected, pressed && { opacity: 0.8 }]}>
            <Ionicons name={item.icon} size={17} color={goal === item.key ? colors.primary : colors.textSecondary} />
            <Text style={[styles.goalLabel, goal === item.key && { color: colors.primary }]}>{item.label}</Text>
          </Pressable>)}
        </View>
      </Card>

      <SectionHeader title="Chiến thuật hôm nay" subtitle={history.length ? 'Điều chỉnh theo tải vận động và mức nỗ lực gần đây' : 'Chạy baseline để ghi nhận dữ liệu đầu vào'} />
      <Card>
        <View style={styles.strategyHeading}>
          <View style={styles.strategyIcon}><Ionicons name="sparkles-outline" size={18} color={colors.aiAccent} /></View>
          <View style={{ flex: 1 }}><Text style={styles.strategyTitle}>{strategy.title}</Text><Text style={styles.strategyMeta}>Pace mục tiêu · {strategyPaceText}</Text></View>
        </View>
        <Text style={styles.strategyDetail}>{strategy.detail}</Text>
        <View style={styles.stageBox}>
          <Text style={styles.stageLabel}>CÁC CHẶNG</Text>
          <Text style={styles.stageText}>{strategy.stage}</Text>
        </View>
        <View style={styles.zoneRow}><Ionicons name="heart-outline" size={16} color={colors.error} /><Text style={styles.zoneText}>Zone 2 tham khảo: {zone2}</Text></View>
        <Text style={styles.smallNote}>Nhịp tim tối đa chỉ được ước tính theo công thức 220 − tuổi; chưa có dữ liệu HR thời gian thực từ HealthKit/Apple Watch.</Text>
      </Card>

      <Card style={styles.loadCard}>
        <View style={styles.loadTop}><Text style={styles.loadTitle}>Tải vận động 7 ngày</Text><Text style={styles.loadCount}>{recentCount} buổi</Text></View>
        <Text style={styles.loadDistance}>{(weekDistance / 1000).toFixed(2)} km</Text>
        <Text style={styles.smallNote}>Giới hạn đề xuất tăng tải tuần kế tiếp: tối đa 10% so với dữ liệu đã ghi trong ứng dụng. {recentCount ? '' : 'Chưa có dữ liệu HealthKit; chỉ dùng buổi chạy ghi trong app.'}</Text>
      </Card>

      {history.length === 0 ? <Card style={styles.coldStart}>
        <Ionicons name="leaf-outline" size={20} color={colors.success} />
        <View style={{ flex: 1 }}><Text style={styles.coldTitle}>Buổi đánh giá đầu vào</Text><Text style={styles.smallNote}>15 phút nhẹ nhàng để tạo pace nền. Đi bộ khi cần; dừng nếu thấy đau hoặc chóng mặt.</Text></View>
      </Card> : null}
      <AppButton label={busy ? 'Đang chuẩn bị GPS...' : countdown ? `Bắt đầu sau ${countdown}` : 'Bắt đầu buổi chạy'} icon="play" loading={busy} disabled={busy || countdown != null} onPress={() => void startWorkout()} />
    </> : <>
      <Card style={styles.liveCard}>
        <View style={styles.liveTop}><View style={[styles.liveDot, session.status === 'PAUSED' && { backgroundColor: colors.warning }]} /><Text style={styles.liveLabel}>{session.status === 'PAUSED' ? 'ĐANG TẠM DỪNG' : 'ĐANG GHI NHẬN'}</Text><Text style={styles.liveGoal}>{goalLabel(session.goal)}</Text></View>
        <Text style={styles.timer}>{formatTime(currentElapsed)}</Text>
        <Text style={styles.timerCaption}>THỜI GIAN</Text>
        <View style={styles.metrics}>
          <Metric value={distanceKm.toFixed(2)} unit="km" label="Quãng đường" />
          <Metric value={formatPace(currentPace)} unit="/km" label="Pace trung bình" />
          <Metric value={session.cadenceSpm ? String(session.cadenceSpm) : '--'} unit="SPM" label="Nhịp chân" />
        </View>
        <View style={styles.liveInfo}><Ionicons name="navigate" size={14} color={colors.primary} /><Text style={styles.liveInfoText}>{locationStatus}</Text></View>
        <View style={styles.liveInfo}><Ionicons name="heart-outline" size={14} color={colors.error} /><Text style={styles.liveInfoText}>Nhịp tim: chưa có cảm biến HealthKit/BLE</Text></View>
        <View style={styles.liveInfo}><Ionicons name={motionAvailable ? 'footsteps-outline' : 'alert-circle-outline'} size={14} color={motionAvailable ? colors.success : colors.warning} /><Text style={styles.liveInfoText}>{motionAvailable ? `${session.steps} bước · cadence ước tính từ bộ đếm bước` : 'Chưa có quyền Motion & Fitness; GPS vẫn tiếp tục ghi'}</Text></View>
        {currentPace ? <PaceGauge current={currentPace} target={session.targetPaceSeconds} /> : <Text style={styles.gpsHint}>Đang chờ đủ quãng đường GPS để tính pace…</Text>}
      </Card>
      <View style={styles.actionRow}>
        {session.status === 'IN_PROGRESS'
          ? <View style={{ flex: 1 }}><AppButton label="Tạm dừng" variant="secondary" icon="pause" disabled={busy} onPress={() => void pauseWorkout()} /></View>
          : <View style={{ flex: 1 }}><AppButton label="Tiếp tục" icon="play" loading={busy} disabled={busy} onPress={() => void resumeWorkout()} /></View>}
        <View style={{ flex: 1 }}><AppButton label="Kết thúc" variant="danger" icon="stop" loading={busy} disabled={busy} onPress={() => void finishWorkout()} /></View>
      </View>
      <Card style={styles.rpeCard}>
        <Text style={styles.rpeTitle}>Mức nỗ lực cảm nhận</Text>
        <Text style={styles.smallNote}>Chọn từ 1 (rất nhẹ) đến 10 (tối đa). Có thể nhập khi kết thúc.</Text>
        <View style={styles.rpeRow}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => <Pressable key={score} onPress={() => setRpe(score)} accessibilityRole="button" accessibilityState={{ selected: rpe === score }} style={({ pressed }) => [styles.rpeButton, rpe === score && styles.rpeSelected, pressed && { opacity: 0.8 }]}><Text style={[styles.rpeNumber, rpe === score && { color: '#fff' }]}>{score}</Text></Pressable>)}</View>
      </Card>
    </>}

    {session?.status === 'PAUSED' ? <Card style={styles.restoreCard}><Ionicons name="save-outline" size={18} color={colors.primary} /><Text style={styles.restoreText}>Phiên chạy đã được lưu trên thiết bị. Bạn có thể tiếp tục hoặc kết thúc để lưu kết quả đến thời điểm này.</Text></Card> : null}

    {healthMessage ? <Card style={styles.infoCard}><Ionicons name="information-circle-outline" size={17} color={colors.primary} /><Text style={styles.infoText}>{healthMessage}</Text></Card> : null}

    {history.length ? <>
      <SectionHeader title="Lịch sử chạy gần đây" subtitle="Đã lưu cục bộ trên thiết bị" />
      {history.slice(0, 5).map((run) => <Card key={run.id} style={styles.historyCard}>
        <View style={styles.historyIcon}><Ionicons name="walk-outline" size={18} color={colors.primary} /></View>
        <View style={{ flex: 1 }}><Text style={styles.historyTitle}>{goalLabel(run.goal)} · {(run.distanceMeters / 1000).toFixed(2)} km</Text><Text style={styles.historyMeta}>{new Date(run.endedAt ?? run.startedAt).toLocaleString('vi-VN')} · {formatTime(elapsedMs(run))} · RPE {run.rpe ?? '—'}</Text></View>
        <Text style={styles.historyPace}>{formatPace(run.averagePaceSeconds)}</Text>
      </Card>)}
    </> : null}
    <Card style={styles.disclaimer}>
      <Ionicons name="shield-checkmark-outline" size={17} color={colors.primary} />
      <Text style={styles.smallNote}>Dữ liệu GPS và buổi chạy được lưu cục bộ trên thiết bị. App chưa đọc/ghi Apple HealthKit, chưa đo nhịp tim, VO₂ Max hoặc bản đồ heatmap. Calories, pace tuân thủ và thời gian hồi phục là ước tính, không phải chẩn đoán y tế.</Text>
    </Card>
  </Screen>;
}

function Metric({ value, unit, label }: { value: string; unit: string; label: string }) {
  return <View style={styles.metric}><Text style={styles.metricValue}>{value}<Text style={styles.metricUnit}> {unit}</Text></Text><Text style={styles.metricLabel}>{label}</Text></View>;
}
function PaceGauge({ current, target }: { current: number; target: number }) {
  const delta = Math.round(current - target);
  const status = Math.abs(delta) < target * 0.12 ? 'Đúng vùng mục tiêu' : delta < 0 ? 'Đang nhanh hơn mục tiêu' : 'Đang chậm hơn mục tiêu';
  const color = Math.abs(delta) < target * 0.12 ? colors.success : colors.warning;
  return <View style={styles.paceGauge}><Ionicons name="speedometer-outline" size={16} color={color} /><Text style={[styles.paceGaugeText, { color }]}>{status} · mục tiêu {formatPace(target)}/km</Text></View>;
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 7 },
  heroIcon: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: colors.primarySoft },
  heroTitle: { ...typography.heading3, color: colors.textPrimary, marginTop: 3 },
  helper: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', lineHeight: 18 },
  goalGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  goalOption: { width: '48%', minHeight: 48, flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, paddingHorizontal: 7 },
  goalSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  goalLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  strategyHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  strategyIcon: { width: 36, height: 36, borderRadius: 13, backgroundColor: colors.aiAccentSoft, alignItems: 'center', justifyContent: 'center' },
  strategyTitle: { color: colors.textPrimary, fontSize: 14, lineHeight: 19, fontWeight: '800' },
  strategyMeta: { color: colors.primary, fontSize: 11, fontWeight: '700', marginTop: 3 },
  strategyDetail: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 10 },
  stageBox: { padding: 11, marginTop: 10, borderRadius: 12, backgroundColor: colors.surfaceRaised, gap: 4 },
  stageLabel: { color: colors.textTertiary, fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  stageText: { color: colors.textPrimary, fontSize: 12, lineHeight: 18 },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10 },
  zoneText: { flex: 1, color: colors.textPrimary, fontSize: 11, fontWeight: '700' },
  smallNote: { color: colors.textSecondary, fontSize: 10, lineHeight: 16, marginTop: 7 },
  loadCard: { gap: 3 }, loadTop: { flexDirection: 'row', justifyContent: 'space-between' },
  loadTitle: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' }, loadCount: { color: colors.textSecondary, fontSize: 11 },
  loadDistance: { color: colors.primary, fontSize: 25, fontWeight: '800' },
  coldStart: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: colors.successSoft, borderColor: colors.successSoft },
  coldTitle: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' },
  liveCard: { alignItems: 'center', paddingVertical: spacing.xl },
  liveTop: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot: { width: 8, height: 8, borderRadius: 5, backgroundColor: colors.success },
  liveLabel: { color: colors.success, fontSize: 10, letterSpacing: 0.6, fontWeight: '900' },
  liveGoal: { marginLeft: 'auto', color: colors.textSecondary, fontSize: 10 },
  timer: { color: colors.textPrimary, fontSize: 48, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 20 },
  timerCaption: { color: colors.textTertiary, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  metrics: { width: '100%', flexDirection: 'row', gap: 3, marginTop: 22, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.border },
  metric: { flex: 1, alignItems: 'center' }, metricValue: { color: colors.textPrimary, fontSize: 19, fontWeight: '800' },
  metricUnit: { color: colors.textSecondary, fontSize: 10, fontWeight: '600' }, metricLabel: { color: colors.textSecondary, fontSize: 10, marginTop: 4 },
  liveInfo: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 11 },
  liveInfoText: { flex: 1, color: colors.textSecondary, fontSize: 10, lineHeight: 15 },
  paceGauge: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, marginTop: 15, padding: 10, borderRadius: 12, backgroundColor: colors.surfaceRaised },
  paceGaugeText: { fontSize: 11, fontWeight: '800' }, gpsHint: { color: colors.textSecondary, fontSize: 11, marginTop: 16 },
  actionRow: { flexDirection: 'row', gap: 9 },
  rpeCard: { gap: 7 }, rpeTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
  rpeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 5 },
  rpeButton: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.surfaceRaised },
  rpeSelected: { backgroundColor: colors.primary }, rpeNumber: { color: colors.textSecondary, fontSize: 11, fontWeight: '800' },
  restoreCard: { flexDirection: 'row', gap: 9, alignItems: 'center', backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  restoreText: { flex: 1, color: colors.textPrimary, fontSize: 11, lineHeight: 17 },
  infoCard: { flexDirection: 'row', gap: 8, backgroundColor: colors.infoSoft, borderColor: colors.infoSoft },
  infoText: { flex: 1, color: colors.textPrimary, fontSize: 11, lineHeight: 17 },
  historyCard: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  historyIcon: { width: 35, height: 35, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.primarySoft },
  historyTitle: { color: colors.textPrimary, fontSize: 11, fontWeight: '800' },
  historyMeta: { color: colors.textSecondary, fontSize: 9, marginTop: 3 }, historyPace: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  disclaimer: { flexDirection: 'row', gap: 8, backgroundColor: colors.infoSoft, borderColor: colors.infoSoft },
});
