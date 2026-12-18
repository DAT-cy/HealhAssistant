import { router } from 'expo-router';

export type AppRoute =
  | 'Index'
  | 'Welcome'
  | 'Login'
  | 'Dashboard'
  | 'Home'
  | 'NotFound'
  | 'HealthRecord'
  | 'Profile'
  | 'PersonalSettings'
  | 'Subscription'
  | 'Scan'
  | 'Roadmap'
  | 'RoadmapOverview'
  | 'RoadmapDetail'
  | 'RoadmapDay'
  | 'RoadmapDayDetail'
  | 'RoadmapToday'
  | 'RunningEvidence'
  | 'RunningCardio'
  | 'DailyPlan'
  | 'DailyCheckin'
  | 'Workout'
  | 'WorkoutSession'
  | 'FitnessHome'
  | 'ActiveWorkout'
  | 'GymFreestyle'
  | 'Progress'
  | 'Nutrition'
  | 'NutritionProfile'
  | 'NutritionCreate'
  | 'NutritionRoadmaps'
  | 'NutritionCalendar'
  | 'NutritionDay'
  | 'NutritionToday'
  | 'NutritionEvaluation'
  | 'Beauty'
  | 'Coach'
  | 'AdminKnowledge'
  | 'AdminDashboard'
  | 'AdminDesignSystem'
  | 'AdminDiseases'
  | 'AdminExercises'
  | 'DoctorDashboard'
  | 'DoctorKnowledge'
  | 'DoctorExercises';

const routePaths: Record<AppRoute, string> = {
  Index: '/',
  Welcome: '/welcome',
  Login: '/login',
  Dashboard: '/(user)',
  Home: '/(user)/home',
  NotFound: '/not-found',
  HealthRecord: '/(user)/health-record',
  Profile: '/(user)/profile',
  PersonalSettings: '/(user)/personal-settings',
  Subscription: '/(user)/subscription',
  Scan: '/(user)/scan',
  Roadmap: '/(user)/roadmap',
  RoadmapOverview: '/(user)/roadmap-overview',
  RoadmapDetail: '/(user)/roadmap-detail',
  RoadmapDay: '/(user)/roadmap-day',
  RoadmapDayDetail: '/(user)/roadmap-day-detail',
  RoadmapToday: '/(user)/roadmap-today',
  RunningEvidence: '/(user)/running-evidence',
  RunningCardio: '/(user)/running-cardio',
  DailyPlan: '/(user)/daily-plan',
  DailyCheckin: '/(user)/daily-check-in',
  Workout: '/(user)/workout',
  WorkoutSession: '/(user)/workout-session',
  FitnessHome: '/(user)/fitness-home',
  ActiveWorkout: '/(user)/active-workout',
  GymFreestyle: '/(user)/gym-freestyle',
  Progress: '/(user)/progress',
  Nutrition: '/(user)/nutrition',
  NutritionProfile: '/(user)/nutrition-profile',
  NutritionCreate: '/(user)/nutrition-create',
  NutritionRoadmaps: '/(user)/nutrition-roadmaps',
  NutritionCalendar: '/(user)/nutrition-calendar',
  NutritionDay: '/(user)/nutrition-day',
  NutritionToday: '/(user)/nutrition-today',
  NutritionEvaluation: '/(user)/nutrition-evaluation',
  Beauty: '/(user)/beauty',
  Coach: '/(user)/coach',
  AdminKnowledge: '/admin/knowledge',
  AdminDashboard: '/admin',
  AdminDesignSystem: '/admin/design-system',
  AdminDiseases: '/admin/diseases',
  AdminExercises: '/admin/exercises',
  DoctorDashboard: '/doctor',
  DoctorKnowledge: '/doctor/knowledge',
  DoctorExercises: '/doctor/exercises',
};

/** Params truyền kèm khi điều hướng (ví dụ id lộ trình, id yêu cầu bác sĩ). */
export type RouteParams = Record<string, string | number>;

function navigate(name: AppRoute, params?: RouteParams) {
  router.push(params ? { pathname: routePaths[name], params } : routePaths[name]);
}

function replace(name: AppRoute, params?: RouteParams) {
  router.replace(params ? { pathname: routePaths[name], params } : routePaths[name]);
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export const navigationService = { navigate, replace, goBack };