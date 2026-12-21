import { useCallback, useRef, useState } from 'react';
import { GeminiRoadmapResponse } from '@/api/types';
import { ApiError } from '@/api/client';
import { coachService, RoadmapSlotRequest, NutritionMealTime } from '@/api/services/coach.service';

type State = { status: 'idle' | 'loading' | 'success' | 'error'; data: GeminiRoadmapResponse | null; message: string; canRetry: boolean; routingDecision: string | null; routingMessage: string };
/** Lý do backend yêu cầu chờ bác sĩ (409 ROADMAP_WAIT_DOCTOR) để màn chờ giải thích rõ. */
export interface DoctorWaitInfo { requestId: number | null; diseaseCodes: string[]; riskSummary: string | null; policyVersion: string | null }

// Roadmap là AI call nên có timeout dài; lỗi hiển thị rõ ràng, không nuốt lỗi.
export function useRoadmap() {
  const [state, setState] = useState<State>({ status: 'idle', data: null, message: '', canRetry: false, routingDecision: null, routingMessage: '' });
  const [options, setOptions] = useState<GeminiRoadmapResponse[]>([]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [activated, setActivated] = useState(false);
  const [routingDecision, setRoutingDecision] = useState<string | null>(null);
  const [routingMessage, setRoutingMessage] = useState('');
  // Yêu cầu bác sĩ đang chờ sau khi gửi (để màn hình chờ hiển thị mã yêu cầu).
  const [reviewRequestId, setReviewRequestId] = useState<number | null>(null);
  const [doctorWait, setDoctorWait] = useState<DoctorWaitInfo | null>(null);
  const attempts = useRef(0);

  const generate = useCallback(async (goal: string, weeks: number, schedule: RoadmapSlotRequest[], postureSummary?: string, restrictions?: string, diseaseCodes?: string[], objective?: string, nutritionPlan?: string, nutritionDates?: string[], nutritionMealTimes?: NutritionMealTime[], mergeIntoRoadmapId?: number | null) => {
    if (attempts.current >= 3) {
      setState({ status: 'error', data: null, message: 'Đã thử lại quá số lần cho phép. Vui lòng thử lại sau.', canRetry: false, routingDecision, routingMessage });
      return null;
    }
    attempts.current += 1;
    setOptions([]);
    setPreviewId(null);
    setRoutingDecision(null);
    setRoutingMessage('');
    setReviewRequestId(null);
    setState({ status: 'loading', data: null, message: '', canRetry: false, routingDecision: null, routingMessage: '' });
    try {
      const preview = await coachService.preview({ goal, weeks, schedule, postureSummary, restrictions, diseaseCodes, objective, nutritionPlan, nutritionDates, nutritionMealTimes, mergeIntoRoadmapId });
      setOptions(preview.options);
      setPreviewId(preview.previewId);
      setRoutingDecision(preview.routingDecision ?? 'AUTO_ROADMAP');
      setRoutingMessage(preview.routingReason ?? '');
      attempts.current = 0;
      setState({ status: 'success', data: null, message: '', canRetry: false, routingDecision: preview.routingDecision ?? 'AUTO_ROADMAP', routingMessage: preview.routingReason ?? '' });
      return preview;
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Không thể tạo lộ trình lúc này.';
      const retryable = error instanceof ApiError
        && (error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500)
        && error.code !== 'AI-ERR-CONFIG' && error.code !== 'AI-ERR-AUTH';
      setState({ status: 'error', data: null, message, canRetry: retryable && attempts.current < 3, routingDecision: null, routingMessage: '' });
      return null;
    }
  }, [routingDecision, routingMessage]);

  const activate = useCallback(async (plan: GeminiRoadmapResponse, optionIndex: number, title?: string, draftId?: number | null, startDate?: string, mergeIntoRoadmapId?: number | null): Promise<'activated' | 'sent' | false> => {
    setState({ status: 'loading', data: plan, message: '', canRetry: false, routingDecision, routingMessage });
    try {
      if (!previewId) throw new Error('Hãy tạo lại bản xem trước trước khi kích hoạt.');
      await coachService.activate(previewId, optionIndex, title, draftId, startDate, mergeIntoRoadmapId);
      setActivated(true);
      setState({ status: 'success', data: plan, message: '', canRetry: false, routingDecision, routingMessage });
      return 'activated';
    } catch (error) {
      // Bệnh cần bác sĩ: xác nhận = gửi phương án sang bác sĩ, chưa phải lỗi.
      if (error instanceof ApiError && error.status === 409 && error.code === 'ROADMAP_WAIT_DOCTOR') {
        const requestId = Number(error.validationErrors?.reviewRequestId);
        const request = Number.isFinite(requestId) && requestId > 0 ? requestId : null;
        setReviewRequestId(request);
        setDoctorWait({
          requestId: request,
          diseaseCodes: (error.validationErrors?.diseaseCodes ?? '').split(',').map((code) => code.trim()).filter(Boolean),
          riskSummary: error.validationErrors?.riskSummary ?? null,
          policyVersion: error.validationErrors?.policyVersion ?? null,
        });
        setState({ status: 'success', data: plan, message: '', canRetry: false, routingDecision: 'DOCTOR_REVIEW_REQUIRED', routingMessage: error.message });
        return 'sent';
      }
      const message = error instanceof ApiError || error instanceof Error ? error.message : 'Không thể kích hoạt lộ trình.';
      setState({ status: 'error', data: plan, message, canRetry: false, routingDecision, routingMessage });
      return false;
    }
  }, [previewId, routingDecision, routingMessage]);

  return { ...state, options, previewId, activated, routingDecision, routingMessage, reviewRequestId, doctorWait, generate, activate };
}
