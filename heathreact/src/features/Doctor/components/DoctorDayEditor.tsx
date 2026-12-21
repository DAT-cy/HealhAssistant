import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import type { RoadmapDayDetail } from '@/api/services/coach.service';
import { Pressable } from '@/components/ui/Pressable';
import { palette } from '@/theme/tokens';
import { weekdays } from '@/features/Health/components/roadmapWizard.utils';

interface Props {
  days: RoadmapDayDetail[];
  /** 'manual' = sửa tay từng mục; 'ai' = chỉ nhập chỉ dẫn cho AI. */
  mode: 'manual' | 'ai';
  saving: boolean;
  aiRunning: boolean;
  error: string | null;
  /** Lưu chỉnh sửa tay (backend chỉ nhận nội dung, giữ nguyên giờ/thứ/ngày của người dùng). */
  onSave: (days: RoadmapDayDetail[]) => void;
  /** Nhờ AI điều chỉnh toàn bộ lịch theo chỉ dẫn. */
  onAiRevise: (instruction: string) => void;
}

const isMeal = (day: RoadmapDayDetail) => day.endTime == null;
const shortLabel = (label: string) => label.replace('Thứ ', 'T').replace('Chủ nhật', 'CN');

/**
 * Trình điều chỉnh lịch của bác sĩ, thiết kế theo màn "Lịch tập hôm nay":
 * chọn ngày → timeline gọn trong ngày → bấm đúng buổi/bữa ăn cần sửa mới mở form.
 * Khung giờ, thứ, ngày và số phút là lịch của người dùng nên không có ô sửa và backend cũng bỏ qua.
 */
export default function DoctorDayEditor({ days, mode, saving, aiRunning, error, onSave, onAiRevise }: Props) {
  const [draft, setDraft] = useState<RoadmapDayDetail[]>(days);
  const [instruction, setInstruction] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const manual = mode === 'manual';

  // Lịch mới từ server (sau khi lưu hoặc AI sửa) thay bản nháp cũ.
  const [source, setSource] = useState(days);
  if (source !== days) { setSource(days); setDraft(days); }

  const groups = weekdays.map((label, index) => ({
    day: index + 1,
    label,
    items: draft.map((item, index) => ({ item, index }))
      .filter(({ item }) => item.dayOfWeek === index + 1)
      .sort((a, b) => (a.item.startTime ?? '').localeCompare(b.item.startTime ?? '')),
  })).filter((group) => group.items.length > 0);
  const selectedDay = activeDay ?? groups[0]?.day ?? null;
  const group = groups.find((item) => item.day === selectedDay) ?? null;

  const update = (index: number, patch: Partial<RoadmapDayDetail>) =>
    setDraft((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  return (
    <View style={styles.container}>
      {manual ? <>
      {/* Dải chọn ngày giống màn lịch của người dùng. */}
      <View style={styles.dayTabs}>
        {groups.map((item) => {
          const active = item.day === selectedDay;
          const meals = item.items.filter(({ item: day }) => isMeal(day)).length;
          const training = item.items.length - meals;
          return (
            <Pressable
              key={item.day}
              onPress={() => { setActiveDay(item.day); setOpenKey(null); }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.dayTab, active && styles.dayTabActive]}
            >
              <Text style={[styles.dayTabLabel, active && styles.dayTabActiveText]}>{shortLabel(item.label)}</Text>
              <Text style={[styles.dayTabMeta, active && styles.dayTabActiveText]}>
                {[training ? `${training} buổi` : null, meals ? `${meals} bữa` : null].filter(Boolean).join(' · ')}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {group ? (
        <View style={styles.timeline}>
          {group.items.map(({ item, index }) => {
            const key = `${index}-${item.startTime ?? 'meal'}`;
            const open = openKey === key;
            const meal = isMeal(item);
            return (
              <View key={key} style={styles.row}>
                <View style={styles.timeColumn}>
                  <Text style={styles.time}>{item.startTime ?? '--:--'}</Text>
                  {meal ? null : <Text style={styles.timeEnd}>{item.endTime}</Text>}
                </View>
                <View style={[styles.dot, { backgroundColor: meal ? palette.success : palette.primary }]} />
                <View style={styles.card}>
                  <Pressable
                    onPress={() => setOpenKey(open ? null : key)}
                    style={styles.cardHeader}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    accessibilityLabel={`Sửa ${item.sessionName}`}
                  >
                    <Ionicons name={meal ? 'restaurant-outline' : 'barbell-outline'} size={15} color={meal ? palette.success : palette.primary} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.cardTitle} numberOfLines={1}>{item.sessionName}</Text>
                      <Text style={styles.cardMeta}>{meal ? 'bữa ăn' : `${item.estimatedMinutes} phút · ${item.exercises.length} bài`}</Text>
                    </View>
                    <Text style={styles.editLabel}>{open ? 'Đóng' : 'Sửa'}</Text>
                    <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={15} color={palette.textMuted} />
                  </Pressable>
                  {open ? (
                    <View style={styles.cardBody}>
                      <Text style={styles.locked}>Giờ, thứ, ngày, số phút do người dùng chọn nên không sửa được.</Text>
                      {meal ? (
                        <>
                          <Field label="Món ăn (mỗi dòng một món)" value={(item.meals ?? []).join('\n')} onChange={(text) => update(index, { meals: lines(text) })} testID={`meal-${index}`} />
                          <Field label="3 món gợi ý (mỗi dòng một món)" value={(item.mealOptions ?? []).map((option) => option.name).join('\n')} onChange={(text) => {
                            const names = lines(text);
                            const old = item.mealOptions ?? [];
                            update(index, { mealOptions: names.map((name) => old.find((option) => option.name === name) ?? { name, reason: '', caloriesKcal: null, proteinG: null, carbG: null, fatG: null }) });
                          }} testID={`meal-options-${index}`} />
                          <Field label="Gợi ý ăn uống quanh buổi tập" value={(item.mealTips ?? []).join('\n')} onChange={(text) => update(index, { mealTips: lines(text) })} testID={`meal-tips-${index}`} />
                        </>
                      ) : (
                        <>
                          <Field label="Tên buổi" value={item.sessionName} onChange={(text) => update(index, { sessionName: text })} testID={`session-name-${index}`} />
                          <Field label="Nhóm cơ / mục tiêu" value={item.focus} onChange={(text) => update(index, { focus: text })} testID={`focus-${index}`} />
                          {item.exercises.map((exercise, exerciseIndex) => (
                            <View key={exerciseIndex} style={styles.exercise}>
                              <Text style={styles.exerciseTitle}>Bài {exerciseIndex + 1}</Text>
                              <Field label="Tên bài" value={exercise.name} onChange={(text) => update(index, { exercises: item.exercises.map((e, i) => i === exerciseIndex ? { ...e, name: text } : e) })} />
                              <View style={{ flexDirection: 'row', gap: 8 }}>
                                <View style={{ flex: 1 }}><Field label="Hiệp" value={String(exercise.sets)} onChange={(text) => update(index, { exercises: item.exercises.map((e, i) => i === exerciseIndex ? { ...e, sets: Number(text.replace(/[^0-9]/g, '')) || e.sets } : e) })} /></View>
                                <View style={{ flex: 2 }}><Field label="Lần lặp" value={exercise.reps} onChange={(text) => update(index, { exercises: item.exercises.map((e, i) => i === exerciseIndex ? { ...e, reps: text } : e) })} /></View>
                              </View>
                              <Field label="Ghi chú bài" value={exercise.note ?? ''} onChange={(text) => update(index, { exercises: item.exercises.map((e, i) => i === exerciseIndex ? { ...e, note: text } : e) })} />
                            </View>
                          ))}
                          <Field label="Hướng dẫn" value={item.guidance} onChange={(text) => update(index, { guidance: text })} />
                          <Field label="Lưu ý an toàn" value={item.safetyNote} onChange={(text) => update(index, { safetyNote: text })} />
                        </>
                      )}
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      ) : <Text style={styles.empty}>Chưa có lịch chi tiết để điều chỉnh.</Text>}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable onPress={() => onSave(draft)} disabled={saving} style={[styles.saveButton, saving && styles.dim]} accessibilityRole="button" accessibilityLabel="Lưu chỉnh sửa">
        {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>Lưu chỉnh sửa</Text>}
      </Pressable>
      </> : null}

      {manual ? null : (
        <View style={styles.aiBox}>
          <Text style={styles.aiHint}>Ví dụ: đổi chạy bộ thành đi bộ nhanh, giảm bài gập gối, bữa sáng ít tinh bột hơn. AI không được đổi giờ, thứ hay ngày của người dùng.</Text>
          <TextInput
            value={instruction}
            onChangeText={setInstruction}
            multiline
            maxLength={1000}
            placeholder="Mô tả điều cần chỉnh…"
            placeholderTextColor={palette.textMuted}
            style={styles.input}
            testID="doctor-ai-instruction"
          />
          <Pressable
            onPress={() => onAiRevise(instruction.trim())}
            disabled={aiRunning || !instruction.trim()}
            style={[styles.aiButton, (aiRunning || !instruction.trim()) && styles.dim]}
            accessibilityRole="button"
            accessibilityLabel="Điều chỉnh bằng AI"
          >
            {aiRunning ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.aiButtonText}>Điều chỉnh bằng AI</Text>}
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      )}
    </View>
  );
}

const lines = (text: string) => text.split('\n').map((value) => value.trim()).filter(Boolean);

function Field({ label, value, onChange, testID }: { label: string; value: string; onChange: (text: string) => void; testID?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} multiline style={styles.input} placeholderTextColor={palette.textMuted} testID={testID} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  dayTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dayTab: { minWidth: 54, paddingVertical: 6, paddingHorizontal: 10, alignItems: 'center', borderRadius: 9, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface },
  dayTabActive: { backgroundColor: palette.primary, borderColor: palette.primary },
  dayTabLabel: { color: palette.text, fontSize: 12, fontWeight: '800' },
  dayTabMeta: { marginTop: 2, color: palette.textMuted, fontSize: 9, fontWeight: '600' },
  dayTabActiveText: { color: '#FFFFFF' },
  timeline: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  timeColumn: { width: 40, paddingTop: 10, alignItems: 'flex-end' },
  time: { color: palette.text, fontSize: 11, fontWeight: '800' },
  timeEnd: { color: palette.textMuted, fontSize: 9 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 14 },
  card: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, overflow: 'hidden' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10 },
  cardTitle: { color: palette.text, fontSize: 12, fontWeight: '700' },
  cardMeta: { color: palette.textMuted, fontSize: 10, marginTop: 1 },
  editLabel: { color: palette.primary, fontSize: 10, fontWeight: '800' },
  cardBody: { gap: 8, padding: 10, paddingTop: 0 },
  locked: { color: palette.textMuted, fontSize: 10, fontStyle: 'italic' },
  exercise: { gap: 6, padding: 8, borderRadius: 8, backgroundColor: palette.bg },
  exerciseTitle: { color: palette.primary, fontSize: 10, fontWeight: '800' },
  fieldLabel: { color: palette.textMuted, fontSize: 10, fontWeight: '700' },
  input: { minHeight: 38, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.bg, color: palette.text, fontSize: 12 },
  aiToggle: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1, borderColor: palette.primary, backgroundColor: palette.primarySoft },
  aiToggleText: { flex: 1, color: palette.primary, fontSize: 12, fontWeight: '800' },
  aiBox: { gap: 6, padding: 10, borderRadius: 10, backgroundColor: palette.primarySoft },
  aiHint: { color: palette.text, fontSize: 11, lineHeight: 16 },
  aiButton: { minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: palette.primary },
  aiButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  empty: { color: palette.textMuted, fontSize: 12, textAlign: 'center', paddingVertical: 10 },
  error: { color: palette.danger, fontSize: 12 },
  saveButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: palette.primary },
  saveText: { color: '#FFFFFF', fontWeight: '800' },
  dim: { opacity: 0.6 },
});
