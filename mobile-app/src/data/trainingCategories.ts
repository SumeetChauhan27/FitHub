export type TrainingCategoryId =
  | "cardio"
  | "weight_training"
  | "isometric"
  | "hiit"
  | "flexibility_mobility"
  | "bodyweight";

export interface TrainingCategoryMeta {
  id: TrainingCategoryId;
  name: string;
  focus: string;
  shortDescription: string;
  examples: string[];
  accentColor: string;
  enabled: boolean;
  availabilityLabel?: string;
}

export const ENABLED_TRAINING_CATEGORY_IDS: TrainingCategoryId[] = ["weight_training"];

export const TRAINING_CATEGORIES: TrainingCategoryMeta[] = [
  {
    id: "cardio",
    name: "Cardio",
    focus: "Endurance",
    shortDescription: "Improve cardiovascular fitness and stamina.",
    examples: ["Running", "Cycling", "Swimming", "Jump Rope"],
    accentColor: "#38BDF8",
    enabled: false,
    availabilityLabel: "Coming soon",
  },
  {
    id: "weight_training",
    name: "Weight Training",
    focus: "Strength & Hypertrophy",
    shortDescription: "Build strength and support muscle development.",
    examples: ["Dumbbell Exercises", "Barbell Exercises", "Machine Workouts"],
    accentColor: "#0A84FF",
    enabled: true,
    availabilityLabel: "Available",
  },
  {
    id: "isometric",
    name: "Isometric",
    focus: "Static Strength",
    shortDescription: "Build strength by holding controlled positions.",
    examples: ["Plank", "Wall Sit", "Static Lunges", "Glute Bridge Hold"],
    accentColor: "#F59E0B",
    enabled: false,
    availabilityLabel: "Coming soon",
  },
  {
    id: "hiit",
    name: "HIIT",
    focus: "High-Intensity Conditioning",
    shortDescription: "Alternate intense work intervals with recovery.",
    examples: ["Burpees", "Mountain Climbers", "Sprint Intervals"],
    accentColor: "#F43F5E",
    enabled: false,
    availabilityLabel: "Coming soon",
  },
  {
    id: "flexibility_mobility",
    name: "Flexibility & Mobility",
    focus: "Movement & Recovery",
    shortDescription: "Improve mobility, flexibility and movement quality.",
    examples: ["Yoga", "Dynamic Stretching", "Static Stretching"],
    accentColor: "#10B981",
    enabled: false,
    availabilityLabel: "Coming soon",
  },
  {
    id: "bodyweight",
    name: "Bodyweight",
    focus: "Functional Strength",
    shortDescription: "Build functional strength using bodyweight movements.",
    examples: ["Push-ups", "Pull-ups", "Squats", "Lunges", "Calisthenics"],
    accentColor: "#A855F7",
    enabled: false,
    availabilityLabel: "Coming soon",
  },
];

export const VALID_TRAINING_CATEGORY_IDS = new Set<TrainingCategoryId>(
  TRAINING_CATEGORIES.map((c) => c.id)
);

export const ENABLED_CATEGORY_SET = new Set<TrainingCategoryId>(ENABLED_TRAINING_CATEGORY_IDS);

export function isTrainingCategoryEnabled(id: string): boolean {
  return ENABLED_CATEGORY_SET.has(id as TrainingCategoryId);
}

/** Filters any saved/restored selection so disabled categories are never active or silently translated. */
export function sanitizeTrainingCategorySelection(raw?: unknown): TrainingCategoryId[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((x) => String(x || "").trim().toLowerCase())
        .filter((x): x is TrainingCategoryId => ENABLED_CATEGORY_SET.has(x as TrainingCategoryId))
    )
  );
}

export function toggleTrainingCategorySelection(
  current: TrainingCategoryId[],
  id: TrainingCategoryId
): TrainingCategoryId[] {
  if (!isTrainingCategoryEnabled(id)) {
    return sanitizeTrainingCategorySelection(current);
  }
  const unique = sanitizeTrainingCategorySelection(current);
  if (unique.includes(id)) {
    return unique.filter((item) => item !== id);
  }
  return [...unique, id];
}

export function formatSelectedTrainingCount(selected: TrainingCategoryId[]): string {
  const n = sanitizeTrainingCategorySelection(selected).length;
  if (n === 1) return "1 training type selected (Weight Training)";
  return "0 training types selected — choose Weight Training to continue";
}

export function derivePrimaryTrainingJourney(selected: TrainingCategoryId[], legacyFallback = "ultimate_strength"): string {
  const clean = sanitizeTrainingCategorySelection(selected);
  if (clean.includes("weight_training")) return "ultimate_strength";
  return legacyFallback;
}

export function mapLegacyJourneyToTrainingTypes(
  explicitTypes?: string[] | null,
  legacyJourney?: string | null
): TrainingCategoryId[] {
  if (Array.isArray(explicitTypes) && explicitTypes.length > 0) {
    // Only restore enabled Weight Training; never show disabled categories as selected and never translate cardio -> weight_training
    return sanitizeTrainingCategorySelection(explicitTypes);
  }
  if (legacyJourney === "ultimate_strength" || legacyJourney === "dumbbell_gain") {
    return ["weight_training"];
  }
  return [];
}
