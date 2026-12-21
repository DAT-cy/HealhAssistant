package health_assistant.module.coach.dto;

import java.util.List;

/**
 * Lịch tập chi tiết AI sinh ra cho từng buổi người dùng đã đăng ký (sau khi chọn 1 trong 3 phương án).
 * Mỗi khung giờ ở bước 4 là một buổi riêng (dayOfWeek + startTime/endTime), không gộp.
 * Lưu kèm bản xem trước để người dùng xem lại và xác nhận trước khi gửi bác sĩ.
 * Ngoài bài tập, mỗi buổi còn có mục tiêu định lượng và cách xác nhận hoàn thành
 * (chạy bộ/đi bộ phải gửi ảnh cho AI xác minh; các hoạt động khác người dùng tự xác nhận).
 */
public record RoadmapDayDetail(int dayOfWeek, String date, String sessionName, String focus, int estimatedMinutes,
                               List<ExerciseDetail> exercises, String guidance, String safetyNote,
                               String startTime, String endTime,
                               /** Gợi ý ăn uống quanh buổi tập (trước/sau tập), rỗng khi không cần. */
                               List<String> mealTips,
                               /** Các bữa ăn trong ngày (dinh dưỡng), rỗng khi ngày đó không áp dụng chế độ ăn. */
                               List<String> meals,
                               /** 3 món gợi ý cho bữa ăn này (AI sinh, hợp trước/sau tập), rỗng với buổi tập. */
                               List<MealOption> mealOptions,
                               /** Món người dùng đã chọn (null cho tới khi chọn sau khi bác sĩ duyệt). */
                               String selectedMeal,
                               /** Loại hoạt động của buổi: RUNNING, WALKING, GYM, STRENGTH, MOBILITY, OTHER. */
                               String activityType,
                               /** Mục tiêu cụ thể của buổi (km, bước, phút, cường độ, chỉ số bắt buộc). */
                               TargetMetrics targetMetrics,
                               /** AI_IMAGE_VERIFICATION (chạy bộ/đi bộ) hoặc USER_CONFIRMATION (còn lại). */
                               String completionMethod) {

    /** Chỉ chạy bộ và đi bộ mới mở ứng dụng ngoài và gửi ảnh cho AI xác minh. */
    public static final String AI_IMAGE_VERIFICATION = "AI_IMAGE_VERIFICATION";
    /** Các hoạt động còn lại: người dùng tự xác nhận hoàn thành. */
    public static final String USER_CONFIRMATION = "USER_CONFIRMATION";

    public static boolean requiresImageVerification(String activityType) {
        if (activityType == null) return false;
        String type = activityType.trim().toUpperCase(java.util.Locale.ROOT);
        return "RUNNING".equals(type) || "WALKING".equals(type);
    }

    public static String completionMethodFor(String activityType) {
        return requiresImageVerification(activityType) ? AI_IMAGE_VERIFICATION : USER_CONFIRMATION;
    }

    /** Dữ liệu cũ chưa có khung giờ vẫn đọc được (các trường sau null). */
    public RoadmapDayDetail(int dayOfWeek, String date, String sessionName, String focus, int estimatedMinutes,
                            List<ExerciseDetail> exercises, String guidance, String safetyNote) {
        this(dayOfWeek, date, sessionName, focus, estimatedMinutes, exercises, guidance, safetyNote, null, null);
    }

    /** Bản chưa có gợi ý ăn uống (giữ tương thích với code đang dựng lịch tập). */
    public RoadmapDayDetail(int dayOfWeek, String date, String sessionName, String focus, int estimatedMinutes,
                            List<ExerciseDetail> exercises, String guidance, String safetyNote,
                            String startTime, String endTime) {
        this(dayOfWeek, date, sessionName, focus, estimatedMinutes, exercises, guidance, safetyNote, startTime, endTime, List.of(), List.of());
    }

    /** Bản có gợi ý ăn uống nhưng chưa có 3 món (code cũ dựng bữa ăn). */
    public RoadmapDayDetail(int dayOfWeek, String date, String sessionName, String focus, int estimatedMinutes,
                            List<ExerciseDetail> exercises, String guidance, String safetyNote,
                            String startTime, String endTime, List<String> mealTips, List<String> meals) {
        this(dayOfWeek, date, sessionName, focus, estimatedMinutes, exercises, guidance, safetyNote, startTime, endTime, mealTips, meals, List.of(), null);
    }

    /** Bản 14 trường cũ (chưa có mục tiêu/chế độ xác nhận) để JSON cũ và code cũ đọc được. */
    public RoadmapDayDetail(int dayOfWeek, String date, String sessionName, String focus, int estimatedMinutes,
                            List<ExerciseDetail> exercises, String guidance, String safetyNote,
                            String startTime, String endTime, List<String> mealTips, List<String> meals,
                            List<MealOption> mealOptions, String selectedMeal) {
        this(dayOfWeek, date, sessionName, focus, estimatedMinutes, exercises, guidance, safetyNote, startTime, endTime,
                mealTips, meals, mealOptions, selectedMeal, null, null, null);
    }

    /** Dữ liệu cũ lưu thiếu trường → luôn trả danh sách thay vì null. */
    @Override
    public List<String> mealTips() {
        return mealTips == null ? List.of() : mealTips;
    }

    @Override
    public List<String> meals() {
        return meals == null ? List.of() : meals;
    }

    @Override
    public List<MealOption> mealOptions() {
        return mealOptions == null ? List.of() : mealOptions;
    }

    /** Buổi cũ chưa lưu phương thức hoàn thành: suy ra từ loại hoạt động (mặc định người dùng tự xác nhận). */
    public String completionMethodResolved() {
        if (completionMethod != null && !completionMethod.isBlank()) return completionMethod;
        return completionMethodFor(activityType);
    }

    public RoadmapDayDetail withMealTips(List<String> tips) {
        return new RoadmapDayDetail(dayOfWeek, date, sessionName, focus, estimatedMinutes, exercises, guidance, safetyNote,
                startTime, endTime, tips == null ? List.of() : tips, meals(), mealOptions(), selectedMeal, activityType, targetMetrics, completionMethod);
    }

    public RoadmapDayDetail withMeals(List<String> mealList) {
        return new RoadmapDayDetail(dayOfWeek, date, sessionName, focus, estimatedMinutes, exercises, guidance, safetyNote,
                startTime, endTime, mealTips(), mealList == null ? List.of() : mealList, mealOptions(), selectedMeal, activityType, targetMetrics, completionMethod);
    }

    public RoadmapDayDetail withMealOptions(List<MealOption> options) {
        return new RoadmapDayDetail(dayOfWeek, date, sessionName, focus, estimatedMinutes, exercises, guidance, safetyNote,
                startTime, endTime, mealTips(), meals(), options == null ? List.of() : options, selectedMeal, activityType, targetMetrics, completionMethod);
    }

    public RoadmapDayDetail withSelectedMeal(String mealName) {
        return new RoadmapDayDetail(dayOfWeek, date, sessionName, focus, estimatedMinutes, exercises, guidance, safetyNote,
                startTime, endTime, mealTips(), meals(), mealOptions(), mealName, activityType, targetMetrics, completionMethod);
    }

    public RoadmapDayDetail withDate(String newDate) {
        return new RoadmapDayDetail(dayOfWeek, newDate, sessionName, focus, estimatedMinutes, exercises, guidance, safetyNote,
                startTime, endTime, mealTips(), meals(), mealOptions(), selectedMeal, activityType, targetMetrics, completionMethod);
    }

    /** Gắn mục tiêu định lượng + phương thức hoàn thành cho buổi tập. */
    public RoadmapDayDetail withTargets(String newActivityType, TargetMetrics metrics, String method) {
        return new RoadmapDayDetail(dayOfWeek, date, sessionName, focus, estimatedMinutes, exercises, guidance, safetyNote,
                startTime, endTime, mealTips(), meals(), mealOptions(), selectedMeal,
                newActivityType, metrics, method == null ? completionMethodFor(newActivityType) : method);
    }

    /**
     * Mục tiêu của một buổi: các chỉ số định lượng AI đặt ra, chỉ số nào bắt buộc, chỉ số nào tham khảo
     * và điều kiện để coi là hoàn thành. Chỉ số phù hợp với từng loại hoạt động (không dùng chung một bộ).
     */
    public record TargetMetrics(Double distanceKm, Integer steps, Integer durationMinutes, String intensity,
                                /** Tên các chỉ số bắt buộc, vd ["distanceKm"] với chạy bộ, ["steps"] với đi bộ. */
                                List<String> requiredMetrics,
                                /** Chỉ số chỉ để tham khảo, không bắt buộc đạt. */
                                List<String> referenceMetrics,
                                /** Câu mô tả điều kiện hoàn thành cho người dùng đọc. */
                                String completionCriteria) {

        @Override
        public List<String> requiredMetrics() {
            return requiredMetrics == null ? List.of() : requiredMetrics;
        }

        @Override
        public List<String> referenceMetrics() {
            return referenceMetrics == null ? List.of() : referenceMetrics;
        }

        /** Giá trị của một chỉ số theo tên ("distanceKm", "steps", "durationMinutes"). */
        public Double valueOf(String metric) {
            if (metric == null) return null;
            return switch (metric) {
                case "distanceKm" -> distanceKm;
                case "steps" -> steps == null ? null : steps.doubleValue();
                case "durationMinutes" -> durationMinutes == null ? null : durationMinutes.doubleValue();
                default -> null;
            };
        }

        /** Nhãn ngắn hiển thị: "3.0 km · 4.000 bước · 30 phút · Trung bình". */
        public String metricLabel() {
            java.util.List<String> parts = new java.util.ArrayList<>();
            if (distanceKm != null && distanceKm > 0) parts.add(String.format(java.util.Locale.ROOT, "%.1f km", distanceKm));
            if (steps != null && steps > 0) parts.add(String.format(java.util.Locale.ROOT, "%,d bước", steps).replace(',', '.'));
            if (durationMinutes != null && durationMinutes > 0) parts.add(durationMinutes + " phút");
            if (intensity != null && !intensity.isBlank()) parts.add(intensity);
            return String.join(" · ", parts);
        }
    }

    /**
     * Một bài tập cụ thể. Cardio bắt buộc có số liệu rõ ràng: chạy bộ có quãng đường (km) + số phút,
     * đi bộ có số bước + số phút; bài sức mạnh có hiệp, lần lặp và nghỉ.
     */
    public record ExerciseDetail(String name, int sets, String reps, String restSeconds, String note,
                                 Double distanceKm, Integer steps, Integer durationMinutes,
                                 /** Pace mục tiêu (phút/km) – chạy bộ, đi bộ nhanh. */
                                 Double paceMinPerKm,
                                 /** Tốc độ dự kiến (km/h) – xe đạp, chạy, bơi quy đổi. */
                                 Double speedKmh,
                                 /** Số chặng/lượt/vòng khi môn chia nhỏ (bơi, chạy interval, xe đạp). */
                                 Integer rounds,
                                 /** Cường độ của riêng bài: Nhẹ/Trung bình/Cao. */
                                 String intensity,
                                 /** Loại nghỉ giữa hiệp/chặng: ACTIVE_RECOVERY (đi bộ chậm, thở sâu) hoặc FULL_REST. */
                                 String restType,
                                 /** Quãng đường mỗi chặng (km) – bơi, chạy interval, xe đạp. */
                                 Double distancePerRoundKm,
                                 /** Nghỉ giữa các chặng/lượt (giây), tách khỏi nghỉ giữa hiệp. */
                                 Integer restBetweenRoundsSeconds) {

        /** Nghỉ chủ động (đi bộ chậm, thở sâu, giãn nhẹ) thay vì nghỉ hoàn toàn. */
        public static final String ACTIVE_RECOVERY = "ACTIVE_RECOVERY";
        /** Nghỉ hoàn toàn tại chỗ. */
        public static final String FULL_REST = "FULL_REST";

        /** Dữ liệu cũ (chưa có số liệu cardio) vẫn đọc được. */
        public ExerciseDetail(String name, int sets, String reps, String restSeconds, String note) {
            this(name, sets, reps, restSeconds, note, null, null, null);
        }

        /** Dữ liệu cardio trước khi có thông số chuyên môn (pace/tốc độ/chặng) vẫn đọc được. */
        public ExerciseDetail(String name, int sets, String reps, String restSeconds, String note,
                              Double distanceKm, Integer steps, Integer durationMinutes) {
            this(name, sets, reps, restSeconds, note, distanceKm, steps, durationMinutes,
                    null, null, null, null, null, null, null);
        }

        /** Loại nghỉ đọc được: thiếu thì suy ra từ bài (có nghỉ > 0 là nghỉ hoàn toàn mặc định). */
        public String restTypeResolved() {
            if (restType != null && !restType.isBlank()) return restType;
            return FULL_REST;
        }

        /** Số liệu hiển thị ngắn gọn: "5.0 km · 30 phút · pace 6:30/km · 18 km/h". */
        public String metricLabel() {
            java.util.List<String> parts = new java.util.ArrayList<>();
            if (distanceKm != null && distanceKm > 0) parts.add(String.format(java.util.Locale.ROOT, "%.1f km", distanceKm));
            if (steps != null && steps > 0) parts.add(String.format(java.util.Locale.ROOT, "%,d bước", steps).replace(',', '.'));
            if (durationMinutes != null && durationMinutes > 0) parts.add(durationMinutes + " phút");
            if (paceMinPerKm != null && paceMinPerKm > 0) {
                int totalSeconds = (int) Math.round(paceMinPerKm * 60);
                parts.add(String.format(java.util.Locale.ROOT, "pace %d:%02d/km", totalSeconds / 60, totalSeconds % 60));
            }
            if (speedKmh != null && speedKmh > 0) parts.add(String.format(java.util.Locale.ROOT, "%.1f km/h", speedKmh));
            if (rounds != null && rounds > 1) parts.add(rounds + " chặng");
            return String.join(" · ", parts);
        }
    }

    /**
     * Một món gợi ý cho bữa ăn: tên món, vì sao phù hợp (trước/sau tập, chế độ ăn) và dinh dưỡng ước tính.
     * Các trường dinh dưỡng có thể thiếu (null) với dữ liệu cũ hoặc khi AI không trả.
     */
    public record MealOption(String name, String reason, Double caloriesKcal, Double proteinG, Double carbG, Double fatG) {
        /** Nhãn dinh dưỡng ngắn: "420 kcal · 25g đạm · 45g carb · 12g béo" (bỏ phần thiếu). */
        public String macroLabel() {
            java.util.List<String> parts = new java.util.ArrayList<>();
            if (caloriesKcal != null && caloriesKcal > 0) parts.add(Math.round(caloriesKcal) + " kcal");
            if (proteinG != null && proteinG > 0) parts.add(Math.round(proteinG) + "g đạm");
            if (carbG != null && carbG > 0) parts.add(Math.round(carbG) + "g carb");
            if (fatG != null && fatG > 0) parts.add(Math.round(fatG) + "g béo");
            return String.join(" · ", parts);
        }
    }
}
