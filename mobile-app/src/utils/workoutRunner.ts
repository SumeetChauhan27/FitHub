export type CalendarDayVisualState =
  | "completed"
  | "today_planned"
  | "future_planned"
  | "rest"
  | "missed";

export interface PlannedSessionSummary {
  id: string;
  day_index: number;
  day_label: string;
  is_rest_day: boolean;
  status: string;
  focus_title?: string;
}

export function deriveWeeklyCalendarDayState(
  session: PlannedSessionSummary,
  nextSessionId?: string | null
): CalendarDayVisualState {
  if (session.status === "completed" || session.status === "partial") {
    return "completed";
  }
  if (session.status === "skipped" || session.status === "missed") {
    return "missed";
  }
  if (session.is_rest_day) {
    return "rest";
  }
  if (nextSessionId && session.id === nextSessionId) {
    return "today_planned";
  }
  return "future_planned";
}

/** Reduce working weight safely when user flags "Too heavy" mid-session (never auto-increases). */
export function computeReducedSetWeightKg(currentKg: number): number {
  if (!Number.isFinite(currentKg) || currentKg <= 0) return 0;
  const reduced = Math.max(2.5, currentKg * 0.85);
  return Math.round(reduced * 2) / 2;
}
