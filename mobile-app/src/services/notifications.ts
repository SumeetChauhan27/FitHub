import { Platform } from "react-native";
import {
  getPermissionsAsync,
  requestPermissionsAsync,
} from "expo-notifications/build/NotificationPermissions";
import { setNotificationHandler } from "expo-notifications/build/NotificationsHandler";
import { addNotificationResponseReceivedListener } from "expo-notifications/build/NotificationsEmitter";
import { setNotificationChannelAsync } from "expo-notifications/build/setNotificationChannelAsync";
import { scheduleNotificationAsync } from "expo-notifications/build/scheduleNotificationAsync";
import { cancelAllScheduledNotificationsAsync } from "expo-notifications/build/cancelAllScheduledNotificationsAsync";
import { AndroidImportance } from "expo-notifications/build/NotificationChannelManager.types";
import { SchedulableTriggerInputTypes } from "expo-notifications/build/Notifications.types";
import {
  computeLocalReminderPlan,
  NotificationPrefsState,
  NotificationTabId,
  resolveNotificationDeepLink,
} from "../utils/notificationLogic";

// Submodule imports avoid Expo Go's remote-push side-effect warning while keeping local reminders working.
setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export type OsPermissionState = "undetermined" | "granted" | "denied" | "revoked";

export async function getOsNotificationPermissionState(): Promise<OsPermissionState> {
  try {
    const perms = await getPermissionsAsync();
    if (perms.granted) return "granted";
    if (perms.status === "denied") return "denied";
    return "undetermined";
  } catch {
    return "undetermined";
  }
}

export async function requestOsNotificationPermission(): Promise<OsPermissionState> {
  try {
    if (Platform.OS === "android") {
      await setNotificationChannelAsync("fithub-reminders", {
        name: "FitHub Training & Milestones",
        importance: AndroidImportance.DEFAULT,
      });
    }
    const res = await requestPermissionsAsync();
    if (res.granted) return "granted";
    return "denied";
  } catch {
    return "denied";
  }
}

export async function syncLocalWorkoutReminderSchedule(args: {
  prefs: NotificationPrefsState;
  workedOutToday: boolean;
  isPlannedRestDay: boolean;
  streakDays: number;
}): Promise<{ scheduled: boolean; reason: string; deliveryState: "local_scheduled" | "not_scheduled" }> {
  const plan = computeLocalReminderPlan(args);
  try {
    await cancelAllScheduledNotificationsAsync();
    if (!plan.shouldSchedule) {
      return { scheduled: false, reason: plan.reason, deliveryState: "not_scheduled" };
    }
    await scheduleNotificationAsync({
      content: {
        title: plan.title,
        body: plan.body,
        data: { deep_link_tab: "train" },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DAILY,
        hour: plan.hour,
        minute: plan.minute,
      },
    });
    return { scheduled: true, reason: "eligible", deliveryState: "local_scheduled" };
  } catch {
    return { scheduled: false, reason: "scheduler_unavailable", deliveryState: "not_scheduled" };
  }
}

export function subscribeNotificationDeepLinks(
  isAuthenticated: () => boolean,
  onNavigateTab: (tab: NotificationTabId) => void
): () => void {
  const sub = addNotificationResponseReceivedListener((response) => {
    const requested = response?.notification?.request?.content?.data?.deep_link_tab as string | undefined;
    const resolved = resolveNotificationDeepLink(isAuthenticated(), requested);
    if (!resolved.requiresAuth) {
      onNavigateTab(resolved.tab);
    }
  });
  return () => sub.remove();
}
