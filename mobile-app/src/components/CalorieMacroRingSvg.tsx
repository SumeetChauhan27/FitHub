import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { COLORS, RADII, SPACING, TYPOGRAPHY } from "../theme/tokens";
import { AnimatedProgressBar } from "./DesignSystem";
import { useReducedMotion } from "./MotionPrimitives";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface MacroEntry {
  label: string;
  val: number;
  tgt: number;
  color: string;
}

interface Props {
  goal: number;
  food: number;
  exercise: number;
  remaining: number;
  macros?: {
    protein_g?: number;
    protein_target_g?: number;
    carbs_g?: number;
    carbs_target_g?: number;
    fat_g?: number;
    fat_target_g?: number;
  };
}

export const CalorieMacroRingSvg: React.FC<Props> = ({
  goal,
  food,
  exercise,
  remaining,
  macros,
}) => {
  const reducedMotion = useReducedMotion();
  const radius = 38;
  const circ = 2 * Math.PI * radius;
  const ratio = Math.min(1, Math.max(0, food / Math.max(1, goal)));
  const pct = Math.round(ratio * 100);

  const progressAnim = useRef(new Animated.Value(reducedMotion ? ratio : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      progressAnim.setValue(ratio);
      return;
    }
    const anim = Animated.timing(progressAnim, {
      toValue: ratio,
      duration: 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [ratio, progressAnim, reducedMotion]);

  const strokeDashoffset = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [circ, 0],
  });

  const isOver = remaining < 0;
  const macroList: MacroEntry[] = macros
    ? [
        {
          label: "Protein",
          val: Math.round(macros.protein_g || 0),
          tgt: Math.max(1, Math.round(macros.protein_target_g || 120)),
          color: COLORS.emerald,
        },
        {
          label: "Carbs",
          val: Math.round(macros.carbs_g || 0),
          tgt: Math.max(1, Math.round(macros.carbs_target_g || 200)),
          color: COLORS.primary,
        },
        {
          label: "Fat",
          val: Math.round(macros.fat_g || 0),
          tgt: Math.max(1, Math.round(macros.fat_target_g || 65)),
          color: COLORS.amber,
        },
      ]
    : [];

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.ringWrap}>
          <Svg width={94} height={94} viewBox="0 0 94 94">
            <Defs>
              <LinearGradient id="calRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={isOver ? COLORS.amber : COLORS.emerald} />
                <Stop offset="100%" stopColor={isOver ? COLORS.rose : COLORS.sky} />
              </LinearGradient>
            </Defs>
            <Circle
              cx="47"
              cy="47"
              r={radius}
              stroke="rgba(148, 163, 184, 0.14)"
              strokeWidth="8.5"
              fill="none"
            />
            <AnimatedCircle
              cx="47"
              cy="47"
              r={radius}
              stroke="url(#calRingGrad)"
              strokeWidth="8.5"
              strokeDasharray={`${circ} ${circ}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              transform="rotate(-90 47 47)"
              fill="none"
            />
          </Svg>
          <View style={styles.ringCenter} pointerEvents="none">
            <Text style={[styles.ringPct, TYPOGRAPHY.numericStat]}>{pct}%</Text>
            <Text style={styles.ringSub}>INTAKE</Text>
          </View>
        </View>

        <View style={styles.calSummary}>
          <Text style={TYPOGRAPHY.microLabel}>CALORIES REMAINING</Text>
          <Text
            style={[
              styles.remainingVal,
              TYPOGRAPHY.numericStat,
              isOver && { color: COLORS.amber },
            ]}
          >
            {remaining} <Text style={styles.kcalUnit}>kcal</Text>
          </Text>

          <View style={styles.eqGrid}>
            <View style={styles.eqCell}>
              <Text style={styles.eqLbl}>Goal</Text>
              <Text style={[styles.eqNum, TYPOGRAPHY.numericStat]}>{goal}</Text>
            </View>
            <View style={styles.eqCell}>
              <Text style={styles.eqLbl}>Food</Text>
              <Text style={[styles.eqNum, TYPOGRAPHY.numericStat]}>{food}</Text>
            </View>
            <View style={styles.eqCell}>
              <Text style={styles.eqLbl}>Burn</Text>
              <Text style={[styles.eqNum, TYPOGRAPHY.numericStat, { color: COLORS.emerald }]}>
                +{exercise}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {macroList.length > 0 && (
        <View style={styles.macrosRow}>
          {macroList.map((m) => {
            const fillPct = Math.min(100, Math.round((m.val / m.tgt) * 100));
            return (
              <View key={m.label} style={styles.macroCard}>
                <View style={styles.macroTopLine}>
                  <Text style={[styles.macroLabel, { color: m.color }]}>{m.label}</Text>
                  <Text style={[styles.macroPctText, TYPOGRAPHY.numericStat]}>{fillPct}%</Text>
                </View>
                <Text style={[styles.macroValue, TYPOGRAPHY.numericStat]}>
                  {m.val}
                  <Text style={styles.macroTarget}>/{m.tgt}g</Text>
                </Text>
                <AnimatedProgressBar
                  valuePct={fillPct}
                  color={m.color}
                  trackColor={COLORS.card}
                  height={5}
                  label={`${m.label} ${m.val} of ${m.tgt} grams`}
                />
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.lg,
  },
  ringWrap: {
    width: 94,
    height: 94,
    alignItems: "center",
    justifyContent: "center",
  },
  ringCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  ringPct: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  ringSub: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  calSummary: {
    flex: 1,
    gap: 4,
  },
  remainingVal: {
    color: COLORS.emerald,
    fontSize: 25,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  kcalUnit: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  eqGrid: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  eqCell: {
    flex: 1,
    gap: 1,
  },
  eqLbl: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
  },
  eqNum: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  macrosRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  macroCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm,
    padding: SPACING.sm + 2,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    gap: 4,
  },
  macroTopLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  macroLabel: {
    fontSize: 11,
    fontWeight: "700",
  },
  macroPctText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
  },
  macroValue: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },
  macroTarget: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "500",
  },
  macroBarTrack: {
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(148, 163, 184, 0.14)",
    overflow: "hidden",
    marginTop: 2,
  },
  macroBarFill: {
    height: 4,
    borderRadius: RADII.pill,
  },
});
