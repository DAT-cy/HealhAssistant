-- Xóa dữ liệu lộ trình test của user 2 (giữ tài khoản và hồ sơ người dùng).
START TRANSACTION;
DELETE FROM roadmap_evidences WHERE user_id = 2;
DELETE FROM roadmap_evaluations WHERE user_id = 2;
DELETE FROM activity_sessions WHERE user_id = 2;
DELETE s FROM roadmap_plan_slots s JOIN roadmaps r ON r.id = s.roadmap_id WHERE r.user_id = 2;
DELETE m FROM review_messages m JOIN doctor_review_requests q ON q.id = m.request_id WHERE q.user_id = 2;
DELETE d FROM doctor_reviews d JOIN doctor_review_requests q ON q.id = d.request_id WHERE q.user_id = 2;
DELETE FROM doctor_review_requests WHERE user_id = 2;
DELETE FROM roadmap_previews WHERE user_id = 2;
DELETE FROM daily_plans WHERE user_id = 2;
DELETE FROM roadmaps WHERE user_id = 2;
COMMIT;
