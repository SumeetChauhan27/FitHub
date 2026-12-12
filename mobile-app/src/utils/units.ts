export const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;
export const LB_PER_KG = 2.2046226218;

export const HEIGHT_CM_MIN = 100;
export const HEIGHT_CM_MAX = 240;
export const WEIGHT_KG_MIN = 30;
export const WEIGHT_KG_MAX = 280;
export const AGE_MIN = 13;
export const AGE_MAX = 100;

export interface FeetInches {
  feet: number;
  inches: number;
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function parseFiniteNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return null;
  return num;
}

export function cmToTotalInches(cm: number): number {
  return cm / CM_PER_INCH;
}

export function cmToFeetInchesExact(cm: number): FeetInches {
  if (!Number.isFinite(cm) || cm <= 0) return { feet: 0, inches: 0 };
  const totalInches = cmToTotalInches(cm);
  let feet = Math.floor(totalInches / INCHES_PER_FOOT);
  let inches = roundTo(totalInches - feet * INCHES_PER_FOOT, 2);
  if (inches >= INCHES_PER_FOOT) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function cmToFeetInchesDisplay(cm: number): FeetInches {
  if (!Number.isFinite(cm) || cm <= 0) return { feet: 0, inches: 0 };
  const totalInches = cmToTotalInches(cm);
  let feet = Math.floor(totalInches / INCHES_PER_FOOT);
  let inches = Math.round(totalInches - feet * INCHES_PER_FOOT);
  if (inches >= INCHES_PER_FOOT) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function formatHeightImperial(cm: number): string {
  const { feet, inches } = cmToFeetInchesDisplay(cm);
  return `${feet} ft ${inches} in`;
}

export function feetInchesToCm(feet: number, inches: number): number {
  const totalInches = feet * INCHES_PER_FOOT + inches;
  return roundTo(totalInches * CM_PER_INCH, 2);
}

export function kgToLb(kg: number, decimals = 2): number {
  return roundTo(kg * LB_PER_KG, decimals);
}

export function lbToKg(lb: number, decimals = 6): number {
  return roundTo(lb / LB_PER_KG, decimals);
}

export function validateHeightCm(cm: number | null): string | null {
  if (cm === null || !Number.isFinite(cm) || cm <= 0) {
    return "Enter a valid positive height.";
  }
  if (cm < HEIGHT_CM_MIN || cm > HEIGHT_CM_MAX) {
    return `Height must be between ${HEIGHT_CM_MIN} cm and ${HEIGHT_CM_MAX} cm.`;
  }
  return null;
}

export function validateWeightKg(kg: number | null): string | null {
  if (kg === null || !Number.isFinite(kg) || kg <= 0) {
    return "Enter a valid positive weight.";
  }
  if (kg < WEIGHT_KG_MIN || kg > WEIGHT_KG_MAX) {
    return `Weight must be between ${WEIGHT_KG_MIN} kg and ${WEIGHT_KG_MAX} kg.`;
  }
  return null;
}

export function validateAge(age: number | null): string | null {
  if (age === null || !Number.isFinite(age) || !Number.isInteger(age)) {
    return "Enter a valid whole-number age.";
  }
  if (age < AGE_MIN || age > AGE_MAX) {
    return `Age must be between ${AGE_MIN} and ${AGE_MAX}.`;
  }
  return null;
}
