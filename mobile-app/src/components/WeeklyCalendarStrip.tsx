import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS, RADII, SPACING, TYPOGRAPHY } from "../theme/tokens";
import {
  CalendarDayVisualState,
  PlannedSessionSummary,
  deriveWeeklyCalendarDayState,
} from "../utils/workoutRunner";

interface Props {
  sessions: PlannedSessionSummary[];
  nextSessionId?: string | null;
  selectedDayIdx?: number;
  streakDays: number;
  completedDays: number;
  plannedDays: number;
  onSelectDay?: (dayIndex: number) => void;
}

const STATE_LABEL: Record<CalendarDayVisualState, string> = {
  completed: "Completed",
  today_planned: "Today",
  future_planned: "Planned",
  rest: "Rest",
  missed: "Skipped",
};

export function WeeklyCalendarStrip({
  sessions,
  nextSessionId,
  selectedDayIdx,
  streakDays,
  completedDays,
  plannedDays,
  onSelectDay,
}: Props) {
  if (!sessions || sessions.length === 0) return null;

  const progressPct = Math.min(
    100,
    Math.round((completedDays / Math.max(1, plannedDays)) * 100)
  );
  const perfectAchieved = completedDays >= plannedDays && plannedDays > 0;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.leftMeta}>
          <Text style={TYPOGRAPHY.microLabel}>WEEKLY CONSISTENCY</Text>
          <View style={styles.streakRow}>
            <Text style={[styles.statVal, TYPOGRAPHY.numericStat]}>
              🔥 {streakDays}d streak
            </Text>
          </View>
        </View>

        <View style={styles.rightMeta}>
          <View style={[styles.perfectBadge, perfectAchieved && styles.perfectBadgeDone]}>
            <Text
              style={[
                styles.perfectLabel,
                perfectAchieved && { color: COLORS.emerald },
              ]}
            >
              PERFECT WEEK
            </Text>
          </View>
          <Text
            style={[
              styles.workoutCountVal,
              TYPOGRAPHY.numericStat,
              perfectAchieved && { color: COLORS.emerald },
            ]}
          >
            {completedDays} / {plannedDays} workouts
          </Text>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${progressPct}%`,
              backgroundColor: perfectAchieved ? COLORS.emerald : COLORS.primary,
            },
          ]}
        />
      </View>

      <View style={styles.daysRow}>
        {sessions.map((s) => {
          const state = deriveWeeklyCalendarDayState(s, nextSessionId);
          const isSelected = selectedDayIdx === s.day_index;
          const isToday = state === "today_planned";
          const isDone = state === "completed";
          const isRest = state === "rest";
          const isMissed = state === "missed";

          return (
            <TouchableOpacity
              key={s.id}
              activeOpacity={0.8}
              onPress={() => onSelectDay?.(s.day_index)}
              accessibilityRole="button"
              accessibilityLabel={`${s.day_label}, ${STATE_LABEL[state]}`}
              style={[
                styles.dayCol,
                isToday && styles.dayColToday,
                isSelected && !isToday && styles.dayColSelected,
              ]}
            >
              <Text
                style={[
                  styles.dayText,
                  isToday && { color: COLORS.primary, fontWeight: "800" },
                  isDone && { color: COLORS.emerald },
                ]}
              >
                {s.day_label.replace("Day ", "D")}
              </Text>

              <View
                style={[
                  styles.marker,
                  isDone && styles.markerCompleted,
                  isToday && styles.markerToday,
                  state === "future_planned" && styles.markerFuture,
                  isRest && styles.markerRest,
                  isMissed && styles.markerMissed,
                ]}
              >
                <Text
                  style={[
                    styles.markerGlyph,
                    isDone && { color: "#032219" },
                    isToday && { color: "#FFFFFF" },
                    isRest && { color: COLORS.muted },
                  ]}
                >
                  {isDone
                    ? "✓"
                    : isToday
                    ? "●"
                    : isMissed
                    ? "–"
                    : isRest
                    ? "·"
                    : ""}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.legendRow}>
        <Text style={styles.legendText}>
          ● Today · ✓ Done · ○ Planned · · Rest · – Skipped
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.glassSurface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    gap: SPACING.sm + 2,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  leftMeta: {
    gap: 3,
  },
  streakRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  rightMeta: {
    alignItems: "flex-end",
    gap: 3,
  },
  perfectBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  perfectBadgeDone: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  perfectLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  statVal: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  workoutCountVal: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
  },
  progressTrack: {
    height: 3.5,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(148, 163, 184, 0.14)",
    overflow: "hidden",
  },
  progressFill: {
    height: 3.5,
    borderRadius: RADII.pill,
  },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 4,
    marginTop: 2,
  },
  dayCol: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 6,
    minHeight: 54,
    borderRadius: RADII.sm + 2,
    gap: 5,
    justifyContent: "center",
  },
  dayColToday: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(10, 132, 255, 0.35)",
  },
  dayColSelected: {
    backgroundColor: "rgba(148, 163, 184, 0.10)",
  },
  dayText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  marker: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  markerCompleted: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
    borderRadius: 8,
  },
  markerToday: {
    backgroundColor: COLORS.primary,
    borderColor: "rgba(56, 189, 248, 0.7)",
  },
  markerFuture: {
    backgroundColor: "transparent",
    borderColor: COLORS.border,
  },
  markerRest: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderStyle: "dashed",
  },
  markerMissed: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderRadius: 8,
    opacity: 0.7,
  },
  markerGlyph: {
    fontSize: 12,
    fontWeight: "900",
    color: COLORS.muted,
  },
  legendRow: {
    borderTopWidth: 1,
    borderColor: COLORS.divider,
    paddingTop: 6,
    alignItems: "center",
  },
  legendText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
  },
});
