export interface WeightEquipmentOption {
  id: string;
  title: string;
  sub: string;
  loc: "home" | "gym";
}

export interface MovementRestrictionOption {
  id: string;
  label: string;
}

export const WEIGHT_TRAINING_EQUIPMENTS: WeightEquipmentOption[] = [
  { id: "dumbbell", title: "Dumbbell(s)", sub: "Home or gym adjustable dumbbells", loc: "home" },
  { id: "barbell", title: "Barbell & Full Gym", sub: "Squat rack, plates & barbell stations", loc: "gym" },
  { id: "machine", title: "Machines & Cables", sub: "Pulldowns, leg press & cable rows", loc: "gym" },
  { id: "bench", title: "Adjustable Bench", sub: "Incline/flat pressing & chest-supported rows", loc: "home" },
  { id: "bands", title: "Resistance Bands", sub: "Compact home strength resistance", loc: "home" },
  { id: "bodyweight", title: "Bodyweight / Minimal", sub: "Zero gear fallback exercises", loc: "home" },
];

export const TRAINING_DAYS_OPTIONS: readonly number[] = [2, 3, 4, 5, 6];
export const SESSION_DURATION_OPTIONS: readonly number[] = [20, 35, 45, 60];

export const MOVEMENT_RESTRICTION_OPTIONS: MovementRestrictionOption[] = [
  { id: "knee", label: "Avoid heavy knee-bending strain" },
  { id: "lower_back", label: "Avoid heavy lower-back hinge load" },
  { id: "shoulder", label: "Avoid overhead / heavy shoulder pressing" },
];

export const DEFAULT_WEIGHT_EQUIPMENT: string[] = ["dumbbell", "bodyweight"];
export const DEFAULT_WORKOUT_DAYS_PER_WEEK = 4;
export const DEFAULT_SESSION_DURATION_MIN = 35;

export function toggleWeightEquipmentList(current: string[], id: string): string[] {
  const clean = current.filter(Boolean);
  if (clean.includes(id)) {
    return clean.length > 1 ? clean.filter((item) => item !== id) : clean;
  }
  return [...clean, id];
}

export function toggleMovementRestrictionList(current: string[], id: string): string[] {
  const clean = current.filter(Boolean);
  if (clean.includes(id)) {
    return clean.filter((item) => item !== id);
  }
  return [...clean, id];
}

export function deriveTrainingLocation(equipment: string[]): "gym" | "home" {
  return equipment.includes("barbell") ? "gym" : "home";
}

export function formatWeightEquipmentSummary(equipment: string[]): string {
  const active = WEIGHT_TRAINING_EQUIPMENTS.filter((item) => equipment.includes(item.id)).map((item) => item.title);
  return active.length > 0 ? active.join(", ") : "Bodyweight / Minimal";
}
