export type NotificationTabId = "today" | "train" | "diet" | "coach" | "profile";

export interface NotificationPrefsState {
  master_enabled: boolean;
  workout_reminders_enabled: boolean;
  pr_milestones_enabled: boolean;
  challenge_activity_enabled: boolean;
  weekly_recap_enabled: boolean;
  reward_alerts_enabled: boolean;
  lock_screen_private_details: boolean;
  reminder_hour: number;
  reminder_minute: number;
  quiet_hours_start: string;
  quiet_hours_end: string;
  timezone_name: string;
  os_permission_status: "undetermined" | "granted" | "denied" | "revoked";
}

export interface LocalReminderPlan {
  shouldSchedule: boolean;
  reason:
    | "eligible"
    | "master_off"
    | "category_off"
    | "permission_denied"
    | "quiet_hours"
    | "worked_out_today"
    | "planned_rest_day";
  hour: number;
  minute: number;
  title: string;
  body: string;
}

export function isValidHHMM(val: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(val.trim());
}

export function isClockInQuietHours(hour: number, minute: number, startHHMM: string, endHHMM: string): boolean {
  if (!isValidHHMM(startHHMM) || !isValidHHMM(endHHMM)) return false;
  const [sh, sm] = startHHMM.split(":").map((x) => parseInt(x, 10));
  const [eh, em] = endHHMM.split(":").map((x) => parseInt(x, 10));
  const cur = hour * 60 + minute;
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (start === end) return false;
  if (start < end) return cur >= start && cur < end;
  return cur >= start || cur < end;
}

export function resolveNotificationDeepLink(
  isAuthenticated: boolean,
  requestedTab?: string | null
): { tab: NotificationTabId; requiresAuth: boolean } {
  if (!isAuthenticated) {
    return { tab: "today", requiresAuth: true };
  }
  const allowed: NotificationTabId[] = ["today", "train", "diet", "coach", "profile"];
  const normalized = (requestedTab || "").trim().toLowerCase() as NotificationTabId;
  if (allowed.includes(normalized)) {
    return { tab: normalized, requiresAuth: false };
  }
  return { tab: "today", requiresAuth: false };
}

export function computeLocalReminderPlan(args: {
  prefs: NotificationPrefsState;
  workedOutToday: boolean;
  isPlannedRestDay: boolean;
  streakDays: number;
}): LocalReminderPlan {
  const { prefs, workedOutToday, isPlannedRestDay, streakDays } = args;
  const hour = Math.max(0, Math.min(23, Math.floor(prefs.reminder_hour)));
  const minute = Math.max(0, Math.min(59, Math.floor(prefs.reminder_minute)));

  if (!prefs.master_enabled) {
    return { shouldSchedule: false, reason: "master_off", hour, minute, title: "", body: "" };
  }
  if (!prefs.workout_reminders_enabled) {
    return { shouldSchedule: false, reason: "category_off", hour, minute, title: "", body: "" };
  }
  if (prefs.os_permission_status !== "granted") {
    return { shouldSchedule: false, reason: "permission_denied", hour, minute, title: "", body: "" };
  }
  if (isClockInQuietHours(hour, minute, prefs.quiet_hours_start, prefs.quiet_hours_end)) {
    return { shouldSchedule: false, reason: "quiet_hours", hour, minute, title: "", body: "" };
  }
  if (workedOutToday) {
    return { shouldSchedule: false, reason: "worked_out_today", hour, minute, title: "", body: "" };
  }
  if (isPlannedRestDay) {
    return { shouldSchedule: false, reason: "planned_rest_day", hour, minute, title: "", body: "" };
  }

  const title = streakDays > 0 ? "FitHub · Keep your streak active" : "FitHub · Training reminder";
  const body = prefs.lock_screen_private_details
    ? streakDays > 0
      ? `You're on a ${streakDays}-day streak. Your planned workout is ready.`
      : "Your planned FitHub workout is ready when you are."
    : "Your planned FitHub session is waiting when you're ready.";

  return { shouldSchedule: true, reason: "eligible", hour, minute, title, body };
}
