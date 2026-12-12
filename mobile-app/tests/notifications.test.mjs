import assert from "node:assert/strict";
import {
  computeLocalReminderPlan,
  isClockInQuietHours,
  isValidHHMM,
  resolveNotificationDeepLink,
} from "../src/utils/notificationLogic.ts";

// 1. Quiet hours checks (including midnight wraparound & invalid strings)
assert.equal(isValidHHMM("22:00"), true);
assert.equal(isValidHHMM("07:00"), true);
assert.equal(isValidHHMM("25:99"), false);

assert.equal(isClockInQuietHours(23, 30, "22:00", "07:00"), true);
assert.equal(isClockInQuietHours(6, 59, "22:00", "07:00"), true);
assert.equal(isClockInQuietHours(7, 0, "22:00", "07:00"), false);
assert.equal(isClockInQuietHours(18, 0, "22:00", "07:00"), false);
assert.equal(isClockInQuietHours(14, 0, "13:00", "15:00"), true);

const basePrefs = {
  master_enabled: true,
  workout_reminders_enabled: true,
  pr_milestones_enabled: true,
  challenge_activity_enabled: false,
  weekly_recap_enabled: true,
  reward_alerts_enabled: true,
  lock_screen_private_details: false,
  reminder_hour: 18,
  reminder_minute: 0,
  quiet_hours_start: "22:00",
  quiet_hours_end: "07:00",
  timezone_name: "UTC",
  os_permission_status: "granted",
};

// 2. Permission granted + eligible + redacted lock-screen copy by default
const eligiblePlan = computeLocalReminderPlan({
  prefs: basePrefs,
  workedOutToday: false,
  isPlannedRestDay: false,
  streakDays: 9,
});
assert.equal(eligiblePlan.shouldSchedule, true);
assert.equal(eligiblePlan.reason, "eligible");
assert.equal(eligiblePlan.body.includes("9-day streak"), false);

// Explicit private lock-screen details opted-in includes streak info
const detailedPlan = computeLocalReminderPlan({
  prefs: { ...basePrefs, lock_screen_private_details: true },
  workedOutToday: false,
  isPlannedRestDay: false,
  streakDays: 9,
});
assert.equal(detailedPlan.shouldSchedule, true);
assert.equal(detailedPlan.body.includes("9-day streak"), true);

// 3. Opt-outs, permission denied/revoked, quiet hours, completed today, planned rest day
assert.equal(
  computeLocalReminderPlan({
    prefs: { ...basePrefs, master_enabled: false },
    workedOutToday: false,
    isPlannedRestDay: false,
    streakDays: 3,
  }).reason,
  "master_off"
);

assert.equal(
  computeLocalReminderPlan({
    prefs: { ...basePrefs, workout_reminders_enabled: false },
    workedOutToday: false,
    isPlannedRestDay: false,
    streakDays: 3,
  }).reason,
  "category_off"
);

assert.equal(
  computeLocalReminderPlan({
    prefs: { ...basePrefs, os_permission_status: "denied" },
    workedOutToday: false,
    isPlannedRestDay: false,
    streakDays: 3,
  }).reason,
  "permission_denied"
);

assert.equal(
  computeLocalReminderPlan({
    prefs: { ...basePrefs, os_permission_status: "revoked" },
    workedOutToday: false,
    isPlannedRestDay: false,
    streakDays: 3,
  }).reason,
  "permission_denied"
);

assert.equal(
  computeLocalReminderPlan({
    prefs: { ...basePrefs, reminder_hour: 23, reminder_minute: 15 },
    workedOutToday: false,
    isPlannedRestDay: false,
    streakDays: 3,
  }).reason,
  "quiet_hours"
);

assert.equal(
  computeLocalReminderPlan({
    prefs: basePrefs,
    workedOutToday: true,
    isPlannedRestDay: false,
    streakDays: 3,
  }).reason,
  "worked_out_today"
);

assert.equal(
  computeLocalReminderPlan({
    prefs: basePrefs,
    workedOutToday: false,
    isPlannedRestDay: true,
    streakDays: 3,
  }).reason,
  "planned_rest_day"
);

// 4. Deep-link auth guard & safe fallback
assert.deepEqual(resolveNotificationDeepLink(false, "profile"), { tab: "today", requiresAuth: true });
assert.deepEqual(resolveNotificationDeepLink(true, "profile"), { tab: "profile", requiresAuth: false });
assert.deepEqual(resolveNotificationDeepLink(true, "unknown_route"), { tab: "today", requiresAuth: false });

console.log("FitHub notification logic & safety tests passed!");
