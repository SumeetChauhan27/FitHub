import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS, RADII, SPACING, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import {
  PersonalRecordItem,
  findPersonalRecordLabel,
} from "../utils/exerciseGuidance";
import { AppModalShell } from "./AppModalShell";
import { MetricTile } from "./DesignSystem";
import { ExerciseVisualSvg } from "./ExerciseVisualSvg";
import { PressableScale } from "./MotionPrimitives";

interface Props {
  visible: boolean;
  exercise: any | null;
  weightUnit: "kg" | "lb";
  canSwap?: boolean;
  onSwapExercise?: () => void;
  onClose: () => void;
  personalRecords: PersonalRecordItem[];
}

export const ExerciseDetailModal: React.FC<Props> = ({
  visible,
  exercise,
  weightUnit,
  canSwap = false,
  onSwapExercise,
  onClose,
  personalRecords,
}) => {
  if (!exercise) return null;

  const prLabel = findPersonalRecordLabel(
    exercise.name,
    personalRecords,
    weightUnit
  );

  const steps: string[] = Array.from(
    new Set<string>(
      [
        ...(exercise.how_to_perform || []),
        ...(exercise.form_cues || []),
      ]
        .map((s) => String(s || "").trim())
        .filter(Boolean)
    )
  );

  const mistakes: { mistake?: string; fix?: string }[] = Array.isArray(
    exercise.common_mistakes
  )
    ? exercise.common_mistakes
    : [];

  const secondaryMuscles: string[] = Array.isArray(exercise.secondary_muscles)
    ? exercise.secondary_muscles
    : [];

  return (
    <AppModalShell
      visible={visible}
      variant="sheet"
      kicker={`${String(exercise.primary_muscle || "STRENGTH").toUpperCase()} · ${String(exercise.equipment || "WEIGHT").toUpperCase()}`}
      title={exercise.name || "Exercise Details"}
      onClose={onClose}
      footer={
        <View style={styles.footerRow}>
          {canSwap && onSwapExercise ? (
            <TouchableOpacity
              style={styles.swapBtn}
              onPress={() => {
                onSwapExercise();
                onClose();
              }}
            >
              <Text style={styles.swapBtnText}>Swap / Dislike</Text>
            </TouchableOpacity>
          ) : null}
          <PressableScale
            style={[styles.closeCta, canSwap && onSwapExercise ? { flex: 1 } : { width: "100%" }]}
            onPress={onClose}
          >
            <Text style={styles.closeCtaText}>Done</Text>
          </PressableScale>
        </View>
      }
    >
      {/* Visual Hero & Muscle Breakdown */}
      <View style={styles.heroBox}>
        <ExerciseVisualSvg
          animationType={exercise.animation_type}
          equipment={exercise.equipment}
          primaryMuscle={exercise.primary_muscle}
          size="lg"
        />
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.tagsWrap}>
            {!!exercise.primary_muscle && (
              <View style={styles.primaryMuscleTag}>
                <Text style={styles.primaryMuscleText}>
                  Primary: {exercise.primary_muscle}
                </Text>
              </View>
            )}
            {!!exercise.equipment && (
              <View style={styles.equipTag}>
                <Text style={styles.equipTagText}>{exercise.equipment}</Text>
              </View>
            )}
          </View>
          {secondaryMuscles.length > 0 && (
            <Text style={TYPOGRAPHY.meta} numberOfLines={2}>
              Secondary: {secondaryMuscles.join(", ")}
            </Text>
          )}
        </View>
      </View>

      {/* Telemetry Boxes */}
      <View style={styles.metricsRow}>
        <MetricTile
          label="Volume"
          value={`${exercise.sets ?? 3} sets`}
          accentColor={COLORS.sky}
        />
        <MetricTile
          label="Target Reps"
          value={String(exercise.rep_range || exercise.reps || 10)}
          accentColor={COLORS.emerald}
        />
        <MetricTile
          label="Rest"
          value={`${exercise.rest_seconds ?? 75}s`}
          accentColor={COLORS.text}
        />
      </View>

      {/* Personal Record / Load Guidance */}
      {(!!prLabel || !!exercise.load_guidance || !!exercise.recommended_for_user) && (
        <View style={styles.perfBox}>
          {!!prLabel && (
            <View style={styles.prRow}>
              <Text style={styles.prBadge}>★ {prLabel}</Text>
              <Text style={TYPOGRAPHY.meta}>Personal Record</Text>
            </View>
          )}
          {!!(exercise.load_guidance || exercise.recommended_for_user) && (
            <Text style={styles.loadText}>
              {exercise.load_guidance || exercise.recommended_for_user}
            </Text>
          )}
        </View>
      )}

      {/* Technique Instructions */}
      {steps.length > 0 && (
        <View style={styles.sectionBlock}>
          <Text style={TYPOGRAPHY.microLabel}>TECHNIQUE & EXECUTION</Text>
          <View style={styles.stepsList}>
            {steps.map((step, i) => (
              <View key={i} style={styles.stepRow}>
                <View style={styles.stepIndexCircle}>
                  <Text style={[styles.stepIndexText, TYPOGRAPHY.numericStat]}>
                    {i + 1}
                  </Text>
                </View>
                <Text style={[TYPOGRAPHY.body, { flex: 1 }]}>{step}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Common Mistakes (Restrained Amber) */}
      {mistakes.length > 0 && (
        <View style={styles.sectionBlock}>
          <Text style={TYPOGRAPHY.microLabel}>FORM CHECKS TO WATCH</Text>
          <View style={{ gap: SPACING.sm }}>
            {mistakes.slice(0, 3).map((m, i) => (
              <View key={i} style={styles.mistakeCallout}>
                {!!m.mistake && (
                  <Text style={styles.mistakeTitle}>{m.mistake}</Text>
                )}
                {!!m.fix && <Text style={styles.mistakeFix}>Fix: {m.fix}</Text>}
              </View>
            ))}
          </View>
        </View>
      )}
    </AppModalShell>
  );
};

const styles = StyleSheet.create({
  heroBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.md,
  },
  tagsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  primaryMuscleTag: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  primaryMuscleText: {
    color: COLORS.emerald,
    fontSize: 11,
    fontWeight: "700",
  },
  equipTag: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  equipTagText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  metricsRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  perfBox: {
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.heroBorder,
    padding: SPACING.md,
    gap: 6,
  },
  prRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  prBadge: {
    color: COLORS.amber,
    fontSize: 13,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  loadText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  sectionBlock: {
    gap: SPACING.sm,
  },
  stepsList: {
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.md,
    gap: SPACING.sm + 2,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm + 2,
  },
  stepIndexCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.heroBorder,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepIndexText: {
    color: COLORS.sky,
    fontSize: 11,
    fontWeight: "800",
  },
  mistakeCallout: {
    borderLeftWidth: 2.5,
    borderLeftColor: COLORS.amber,
    backgroundColor: COLORS.amberSoft,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: 2,
  },
  mistakeTitle: {
    color: COLORS.amber,
    fontSize: 12,
    fontWeight: "700",
  },
  mistakeFix: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  footerRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  swapBtn: {
    flex: 1,
    minHeight: TOUCH.buttonHeight,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    backgroundColor: COLORS.glassSurface,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.md,
  },
  swapBtnText: {
    color: COLORS.sky,
    fontSize: 13,
    fontWeight: "700",
  },
  closeCta: {
    minHeight: TOUCH.buttonHeight,
    borderRadius: RADII.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.lg,
  },
  closeCtaText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
});
