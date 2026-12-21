import type { TrainingCategoryId } from "../data/trainingCategories";

export type GenderCode = "female" | "male" | "non_binary" | "prefer_not_to_say";
export type BodyTypeCode = "ectomorph" | "mesomorph" | "endomorph";
export type FitnessLevelCode = "beginner" | "intermediate" | "advanced";
export type DietTypeCode = string;
export type { TrainingCategoryId };

export interface OnboardingDraft {
  gender: GenderCode;
  body_type: BodyTypeCode;
  weight_kg: number;
  height_cm: number;
  birth_month: number;
  birth_year: number;
  age: number;
  secondary_goals: string[];
  primary_goal: string;
  focus_muscles: string[];
  fitness_level: FitnessLevelCode;
  available_equipment: string[];
  training_location: string;
  movement_restrictions: string[];
  workout_days_per_week: number;
  preferred_duration_min: number;
  fitness_relationship: string;
  country_code: string;
  diet_preference: DietTypeCode;
  training_journey: string;
  training_types: TrainingCategoryId[];
  reminders_enabled: boolean;
  consent_personalization: boolean;
  ml_training_consent: boolean;
}

export interface EmailSignupPayload {
  full_name: string;
  email: string;
  password: string;
  invite_code?: string;
  draft: OnboardingDraft;
}
