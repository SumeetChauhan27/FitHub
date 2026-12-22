import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { HOUSEHOLD_PORTION_PRESETS } from "../data/i18n";
import { COLORS, RADII, SPACING, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { roundTo } from "../utils/units";
import { AppModalShell } from "./AppModalShell";
import { MetricTile } from "./DesignSystem";
import { PressableScale } from "./MotionPrimitives";

interface Props {
  visible: boolean;
  food: any | null;
  initialMultiplier?: number;
  busy?: boolean;
  onLogFood: (item: any, multiplier: number) => void;
  onClose: () => void;
}

export const FoodDetailModal: React.FC<Props> = ({
  visible,
  food,
  initialMultiplier = 1,
  busy = false,
  onLogFood,
  onClose,
}) => {
  const [multiplier, setMultiplier] = useState(initialMultiplier || 1);

  useEffect(() => {
    if (visible) setMultiplier(initialMultiplier || 1);
  }, [visible, initialMultiplier, food?.id]);

  if (!food) return null;

  const baseKcal = Number(food.calories_kcal || 0);
  const baseP = Number(food.protein_g || 0);
  const baseC = Number(food.carbs_g || 0);
  const baseF = Number(food.fat_g || 0);

  const kcal = Math.round(baseKcal * multiplier);
  const prot = roundTo(baseP * multiplier, 1);
  const carbs = roundTo(baseC * multiplier, 1);
  const fat = roundTo(baseF * multiplier, 1);

  const pCal = Math.max(0, prot * 4);
  const cCal = Math.max(0, carbs * 4);
  const fCal = Math.max(0, fat * 9);
  const totalMacroCal = Math.max(1, pCal + cCal + fCal);

  const pShare = Math.round((pCal / totalMacroCal) * 100);
  const cShare = Math.round((cCal / totalMacroCal) * 100);
  const fShare = Math.max(0, 100 - pShare - cShare);

  const dietTags: string[] = Array.isArray(food.diet_tags) ? food.diet_tags : [];

  return (
    <AppModalShell
      visible={visible}
      variant="sheet"
      kicker={`${String(food.cuisine_region || food.meal_slot_hint || "NUTRITION").toUpperCase()}`}
      title={food.name || food.food_name || "Food Details"}
      subtitle={
        food.serving_label
          ? `Base serving: ${food.serving_label}`
          : "Adjust quantity before logging"
      }
      accentColor={COLORS.emerald}
      onClose={onClose}
      footer={
        <PressableScale
          style={[styles.logCta, busy && { opacity: 0.6 }]}
          disabled={busy}
          onPress={() => {
            onLogFood(food, multiplier);
            onClose();
          }}
        >
          <Text style={styles.logCtaText}>
            + Log {roundTo(multiplier, 2)}× Serving ({kcal} kcal)
          </Text>
        </PressableScale>
      }
    >
      {dietTags.length > 0 && (
        <View style={styles.tagsRow}>
          {dietTags.slice(0, 5).map((tag) => (
            <View key={tag} style={styles.dietTag}>
              <Text style={styles.dietTagText}>{tag.replace(/_/g, " ")}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Serving Quantity Controls */}
      <View style={styles.servingBox}>
        <View style={styles.servingHeader}>
          <Text style={TYPOGRAPHY.microLabel}>SERVING MULTIPLIER</Text>
          <View style={styles.stepperGroup}>
            <TouchableOpacity
              onPress={() => setMultiplier((m) => Math.max(0.25, roundTo(m - 0.25, 2)))}
              hitSlop={TOUCH.a11yHitSlop}
              accessibilityRole="button"
              accessibilityLabel="Decrease serving multiplier"
              style={styles.stepBtn}
            >
              <Text style={styles.stepGlyph}>−</Text>
            </TouchableOpacity>
            <Text style={[styles.multValue, TYPOGRAPHY.numericStat]}>
              {roundTo(multiplier, 2)}×
            </Text>
            <TouchableOpacity
              onPress={() => setMultiplier((m) => Math.min(8, roundTo(m + 0.25, 2)))}
              hitSlop={TOUCH.a11yHitSlop}
              accessibilityRole="button"
              accessibilityLabel="Increase serving multiplier"
              style={styles.stepBtn}
            >
              <Text style={styles.stepGlyph}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.presetsRow}>
          {HOUSEHOLD_PORTION_PRESETS.map((preset) => {
            const active = Math.abs(multiplier - preset.multiplier) < 0.01;
            return (
              <TouchableOpacity
                key={preset.label}
                onPress={() => setMultiplier(preset.multiplier)}
                hitSlop={TOUCH.a11yHitSlop}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Set portion to ${preset.label}`}
                style={[styles.presetPill, active && styles.presetPillActive]}
              >
                <Text
                  style={[
                    styles.presetLabel,
                    TYPOGRAPHY.numericStat,
                    active && { color: "#FFFFFF" },
                  ]}
                >
                  {preset.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Scaled Calories & Macro Tiles */}
      <View style={styles.metricsRow}>
        <MetricTile label="Calories" value={`${kcal}`} accentColor={COLORS.text} />
        <MetricTile label="Protein" value={`${prot}g`} accentColor={COLORS.emerald} />
        <MetricTile label="Carbs" value={`${carbs}g`} accentColor={COLORS.sky} />
        <MetricTile label="Fat" value={`${fat}g`} accentColor={COLORS.amber} />
      </View>

      {/* Calorie Energy Split Stacked Bar */}
      <View style={styles.splitCard}>
        <Text style={TYPOGRAPHY.microLabel}>CALORIE MACRO BREAKDOWN</Text>
        <View style={styles.stackedTrack}>
          <View style={{ flex: Math.max(1, pShare), backgroundColor: COLORS.emerald }} />
          <View style={{ flex: Math.max(1, cShare), backgroundColor: COLORS.primary }} />
          <View style={{ flex: Math.max(1, fShare), backgroundColor: COLORS.amber }} />
        </View>
        <View style={styles.splitLegendRow}>
          <Text style={[styles.splitLegendTxt, { color: COLORS.emerald }]}>
            Protein {pShare}%
          </Text>
          <Text style={[styles.splitLegendTxt, { color: COLORS.sky }]}>
            Carbs {cShare}%
          </Text>
          <Text style={[styles.splitLegendTxt, { color: COLORS.amber }]}>
            Fat {fShare}%
          </Text>
        </View>
      </View>
    </AppModalShell>
  );
};

const styles = StyleSheet.create({
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  dietTag: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  dietTagText: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  servingBox: {
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.md,
    gap: SPACING.sm + 2,
  },
  servingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  stepperGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  stepGlyph: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  multValue: {
    color: COLORS.sky,
    fontSize: 16,
    fontWeight: "800",
    minWidth: 44,
    textAlign: "center",
  },
  presetsRow: {
    flexDirection: "row",
    gap: 6,
  },
  presetPill: {
    flex: 1,
    minHeight: 34,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  presetPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  presetLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  metricsRow: {
    flexDirection: "row",
    gap: SPACING.xs + 2,
  },
  splitCard: {
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  stackedTrack: {
    flexDirection: "row",
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    gap: 2,
  },
  splitLegendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  splitLegendTxt: {
    fontSize: 11,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  logCta: {
    minHeight: TOUCH.buttonHeight,
    borderRadius: RADII.md,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  logCtaText: {
    color: "#032219",
    fontSize: 14,
    fontWeight: "800",
  },
});
