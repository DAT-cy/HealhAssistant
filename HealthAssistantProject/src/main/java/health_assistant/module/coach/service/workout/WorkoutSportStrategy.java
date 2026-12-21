package health_assistant.module.coach.service.workout;

import health_assistant.module.coach.dto.RoadmapDayDetail;

import java.util.List;

/**
 * Chiến lược tính toán theo từng môn thể thao.
 *
 * Mỗi môn tự quyết định: tỷ lệ % thời gian của buổi, bộ thông số vận động bắt buộc
 * (hiệp/lần/quãng đường/tốc độ/chặng/nghỉ) và cách chuẩn hoá bài AI trả về cho khớp
 * khung giờ người dùng đăng ký. Nhờ vậy không có một công thức chung cho mọi môn và
 * không hard-code lịch tập theo số phút.
 */
public interface WorkoutSportStrategy {

    /** Mã môn của chiến lược (GYM, RUNNING, WALKING, SWIMMING, CYCLING, OTHER...). */
    String code();

    /** Chiến lược có xử lý loại hoạt động này không (đã chuẩn hoá chữ hoa). */
    boolean handles(String activityType);

    /** Tỷ lệ % thời gian khởi động/chính/nghỉ-thả lỏng cho khung giờ và cường độ mục tiêu. */
    WorkoutTimeAllocation allocation(int slotMinutes, String intensity);

    /** Bảng thông số bắt buộc của môn, chèn vào prompt chi tiết để AI ghi đúng trường. */
    String parameterGuide();

    /**
     * Chuẩn hoá bài AI trả về: điền thông số còn thiếu của môn, giữ tổng thời gian khớp khung giờ,
     * không cộng trùng thời gian nghỉ và bảo đảm quãng đường khớp tốc độ × thời gian vận động.
     */
    List<RoadmapDayDetail.ExerciseDetail> normalize(List<RoadmapDayDetail.ExerciseDetail> exercises, int slotMinutes);
}
