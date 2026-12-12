import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "../theme/tokens";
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

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.statBadge}>
          <Text style={styles.statLabel}>STREAK</Text>
          <Text style={styles.statVal}>{streakDays}d</Text>
        </View>
        <View style={[styles.statBadge, { alignItems: "flex-end" }]}>
          <Text style={styles.statLabel}>PERFECT WEEK</Text>
          <Text style={[styles.statVal, { color: completedDays >= plannedDays && plannedDays > 0 ? COLORS.emerald : COLORS.text }]}>
            {completedDays} / {plannedDays} workouts
          </Text>
        </View>
      </View>

      <View style={styles.daysRow}>
        {sessions.map((s) => {
          const state = deriveWeeklyCalendarDayState(s, nextSessionId);
          const isSelected = selectedDayIdx === s.day_index;
          const isCircle = state === "today_planned" || state === "future_planned" || state === "rest";
          return (
            <TouchableOpacity
              key={s.id}
              activeOpacity={0.8}
              onPress={() => onSelectDay?.(s.day_index)}
              accessibilityRole="button"
              accessibilityLabel={`${s.day_label}, ${STATE_LABEL[state]}`}
              style={[styles.dayCol, isSelected && styles.dayColSelected]}
            >
              <Text style={styles.dayText}>{s.day_label.replace("Day ", "D")}</Text>
              <View
                style={[
                  styles.marker,
                  isCircle ? styles.markerCircle : styles.markerSquare,
                  state === "completed" && styles.markerCompleted,
                  state === "today_planned" && styles.markerToday,
                  state === "future_planned" && styles.markerFuture,
                  state === "rest" && styles.markerRest,
                  state === "missed" && styles.markerMissed,
                ]}
              >
                <Text
                  style={[
                    styles.markerGlyph,
                    state === "completed" && { color: "#032219" },
                    state === "today_planned" && { color: "#FFFFFF" },
                    state === "rest" && { color: COLORS.muted },
                  ]}
                >
                  {state === "completed"
                    ? "✓"
                    : state === "today_planned"
                    ? "●"
                    : state === "missed"
                    ? "–"
                    : state === "rest"
                    ? "·"
                    : ""}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.legendRow}>
        <Text style={styles.legendText}>● Today   ■ Done   ○ Planned   · Rest   – Skipped</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statBadge: {
    gap: 1,
  },
  statLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  statVal: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 4,
  },
  dayCol: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 6,
    borderRadius: 10,
    gap: 5,
  },
  dayColSelected: {
    backgroundColor: "rgba(10, 132, 255, 0.14)",
  },
  dayText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  marker: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  markerCircle: {
    borderRadius: 14,
  },
  markerSquare: {
    borderRadius: 7,
  },
  markerCompleted: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  markerToday: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  markerFuture: {
    backgroundColor: "transparent",
    borderColor: COLORS.muted,
  },
  markerRest: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  markerMissed: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    opacity: 0.65,
  },
  markerGlyph: {
    fontSize: 12,
    fontWeight: "900",
    color: COLORS.muted,
  },
  legendRow: {
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingTop: 6,
    alignItems: "center",
  },
  legendText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
  },
});
