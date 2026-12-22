import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS, RADII, SPACING, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { PersonalRecordItem } from "../utils/exerciseGuidance";
import { roundTo } from "../utils/units";
import { AppModalShell } from "./AppModalShell";
import { MetricTile } from "./DesignSystem";

export interface WorkoutHistoryEntry {
  id: string;
  routine_title: string;
  category: string;
  duration_min: number;
  calories_burned: number;
  total_volume_kg: number;
  is_pr_achieved?: boolean;
  logged_at: string;
}

interface Props {
  visible: boolean;
  history: WorkoutHistoryEntry[];
  personalRecords: PersonalRecordItem[];
  weightUnit: "kg" | "lb";
  onClose: () => void;
}

export const WorkoutHistoryModal: React.FC<Props> = ({
  visible,
  history,
  personalRecords,
  weightUnit,
  onClose,
}) => {
  const totalVolKg = history.reduce(
    (acc, w) => acc + Number(w.total_volume_kg || 0),
    0
  );
  const dispTotalVol =
    weightUnit === "kg"
      ? `${Math.round(totalVolKg)} kg`
      : `${Math.round(totalVolKg * 2.2046226218)} lb`;

  return (
    <AppModalShell
      visible={visible}
      variant="sheet"
      kicker="TRAINING TELEMETRY"
      title="Workout History & PRs"
      subtitle="Recorded Weight Training sessions and personal strength milestones."
      onClose={onClose}
      footer={
        <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
          <Text style={styles.closeBtnText}>Close</Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.statsRow}>
        <MetricTile
          label="Sessions"
          value={String(history.length)}
          accentColor={COLORS.sky}
        />
        <MetricTile
          label="Total Volume"
          value={dispTotalVol}
          accentColor={COLORS.emerald}
        />
        <MetricTile
          label="Tracked PRs"
          value={String(personalRecords.length)}
          accentColor={COLORS.amber}
        />
      </View>

      {personalRecords.length > 0 && (
        <View style={styles.section}>
          <Text style={TYPOGRAPHY.microLabel}>TOP PERSONAL RECORDS</Text>
          <View style={styles.prGrid}>
            {personalRecords.slice(0, 6).map((pr) => {
              const weightDisp =
                weightUnit === "kg"
                  ? `${roundTo(pr.best_weight_kg, 1)} kg`
                  : `${roundTo(pr.best_weight_kg * 2.2046226218, 1)} lb`;
              return (
                <View key={pr.exercise_name} style={styles.prPill}>
                  <Text style={styles.prTitle} numberOfLines={1}>
                    {pr.exercise_name}
                  </Text>
                  <Text style={[styles.prVal, TYPOGRAPHY.numericStat]}>
                    {weightDisp} × {pr.best_reps}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={TYPOGRAPHY.microLabel}>RECENT SESSIONS</Text>
        {history.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={TYPOGRAPHY.body}>
              No completed workouts logged yet. Start a guided session or tap Log Workout & Feedback to record your first lift.
            </Text>
          </View>
        ) : (
          <View style={styles.listBox}>
            {history.slice(0, 12).map((item, idx) => {
              const volDisp =
                weightUnit === "kg"
                  ? `${Math.round(item.total_volume_kg || 0)} kg`
                  : `${Math.round((item.total_volume_kg || 0) * 2.2046226218)} lb`;
              const isLast = idx === Math.min(history.length, 12) - 1;
              return (
                <View
                  key={item.id}
                  style={[styles.historyRow, !isLast && styles.rowBorder]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.rowTop}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {item.routine_title}
                      </Text>
                      {item.is_pr_achieved && (
                        <View style={styles.prStarBadge}>
                          <Text style={styles.prStarText}>PR ★</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat]}>
                      {String(item.logged_at || "").slice(0, 10)} ·{" "}
                      {item.duration_min} min · {item.calories_burned} kcal · Vol{" "}
                      {volDisp}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </AppModalShell>
  );
};

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  section: {
    gap: SPACING.sm,
  },
  prGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  prPill: {
    width: "48%",
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.sm + 2,
    gap: 2,
  },
  prTitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600",
  },
  prVal: {
    color: COLORS.amber,
    fontSize: 14,
    fontWeight: "800",
  },
  emptyBox: {
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.lg,
  },
  listBox: {
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: SPACING.md,
  },
  historyRow: {
    paddingVertical: SPACING.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    flex: 1,
  },
  prStarBadge: {
    backgroundColor: COLORS.amberSoft,
    borderRadius: RADII.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  prStarText: {
    color: COLORS.amber,
    fontSize: 10,
    fontWeight: "800",
  },
  closeBtn: {
    minHeight: TOUCH.buttonHeight,
    borderRadius: RADII.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
});
