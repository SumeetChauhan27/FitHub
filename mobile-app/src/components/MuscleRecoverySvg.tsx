import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import { COLORS, RADII, SPACING, TYPOGRAPHY } from "../theme/tokens";

interface Props {
  recovery: Record<string, number>;
  gender: string;
}

const TRACKED_MUSCLES: { key: string; label: string }[] = [
  { key: "Chest", label: "Chest" },
  { key: "Back", label: "Back" },
  { key: "Shoulders", label: "Shoulders" },
  { key: "Arms", label: "Arms" },
  { key: "Core", label: "Core" },
  { key: "Quads", label: "Quads" },
  { key: "Hamstrings", label: "Hams" },
  { key: "Glutes", label: "Glutes" },
];

export const MuscleRecoverySvg: React.FC<Props> = ({ recovery = {}, gender }) => {
  const pctOf = (m: string) => Math.max(0, Math.min(100, Math.round(Number(recovery?.[m] ?? 95))));

  const colorFor = (m: string) => {
    const pct = pctOf(m);
    if (pct >= 85) return COLORS.emerald;
    if (pct >= 68) return COLORS.amber;
    return COLORS.rose;
  };

  const torsoScale = gender === "male" ? 1.06 : gender === "female" ? 0.92 : 1.0;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={TYPOGRAPHY.microLabel}>NEUROMUSCULAR READINESS</Text>
          <Text style={TYPOGRAPHY.cardTitle}>Muscle Recovery Heatmap</Text>
        </View>
        <View style={styles.legendPills}>
          <View style={styles.legendDotRow}>
            <View style={[styles.dot, { backgroundColor: COLORS.emerald }]} />
            <Text style={styles.legendTxt}>85%+</Text>
          </View>
          <View style={styles.legendDotRow}>
            <View style={[styles.dot, { backgroundColor: COLORS.amber }]} />
            <Text style={styles.legendTxt}>68–84%</Text>
          </View>
          <View style={styles.legendDotRow}>
            <View style={[styles.dot, { backgroundColor: COLORS.rose }]} />
            <Text style={styles.legendTxt}>&lt;68%</Text>
          </View>
        </View>
      </View>

      <View style={styles.canvasWrap}>
        <Svg width="100%" height={212} viewBox="0 0 300 212">
          <Defs>
            <RadialGradient id="labGlow" cx="50%" cy="45%" r="55%">
              <Stop offset="0%" stopColor={COLORS.primary} stopOpacity="0.14" />
              <Stop offset="100%" stopColor={COLORS.surface} stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id="silhouetteStroke" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#64748B" stopOpacity="0.7" />
              <Stop offset="100%" stopColor="#334155" stopOpacity="0.4" />
            </LinearGradient>
          </Defs>

          {/* Subtle ambient radial studio glow */}
          <Circle cx="150" cy="106" r="130" fill="url(#labGlow)" />

          {/* ANTERIOR (FRONT) ANATOMY — Center X = 78 */}
          <SvgText x="78" y="15" fill={COLORS.muted} fontSize="10" fontWeight="700" textAnchor="middle">
            FRONT
          </SvgText>
          <Circle cx="78" cy="34" r="10.5" fill="#263445" stroke="url(#silhouetteStroke)" strokeWidth="1.2" />
          {/* Neck & Traps */}
          <Path d="M72 44 L84 44 L90 52 L66 52 Z" fill={colorFor("Shoulders")} fillOpacity="0.65" />
          {/* Sculpted Shoulders (Deltoids) */}
          <Path
            d={`M${78 - 25 * torsoScale} 53 Q${78 - 32 * torsoScale} 54 ${78 - 31 * torsoScale} 66 L${78 - 22 * torsoScale} 64 Z`}
            fill={colorFor("Shoulders")}
            fillOpacity="0.92"
          />
          <Path
            d={`M${78 + 25 * torsoScale} 53 Q${78 + 32 * torsoScale} 54 ${78 + 31 * torsoScale} 66 L${78 + 22 * torsoScale} 64 Z`}
            fill={colorFor("Shoulders")}
            fillOpacity="0.92"
          />
          {/* Pectorals (Chest) */}
          <Path
            d={`M${78 - 21 * torsoScale} 53 L76.5 53 L76.5 72 Q${78 - 14 * torsoScale} 74 ${78 - 21 * torsoScale} 66 Z`}
            fill={colorFor("Chest")}
            fillOpacity="0.92"
          />
          <Path
            d={`M${78 + 21 * torsoScale} 53 L79.5 53 L79.5 72 Q${78 + 14 * torsoScale} 74 ${78 + 21 * torsoScale} 66 Z`}
            fill={colorFor("Chest")}
            fillOpacity="0.92"
          />
          {/* Arms (Biceps & Forearms) */}
          <Path
            d={`M${78 - 31 * torsoScale} 67 L${78 - 23 * torsoScale} 66 L${78 - 24 * torsoScale} 94 L${78 - 33 * torsoScale} 94 Z`}
            fill={colorFor("Arms")}
            fillOpacity="0.88"
          />
          <Path
            d={`M${78 + 31 * torsoScale} 67 L${78 + 23 * torsoScale} 66 L${78 + 24 * torsoScale} 94 L${78 + 33 * torsoScale} 94 Z`}
            fill={colorFor("Arms")}
            fillOpacity="0.88"
          />
          <Path
            d={`M${78 - 33 * torsoScale} 96 L${78 - 25 * torsoScale} 96 L${78 - 28 * torsoScale} 118 L${78 - 35 * torsoScale} 116 Z`}
            fill={colorFor("Arms")}
            fillOpacity="0.72"
          />
          <Path
            d={`M${78 + 33 * torsoScale} 96 L${78 + 25 * torsoScale} 96 L${78 + 28 * torsoScale} 118 L${78 + 35 * torsoScale} 116 Z`}
            fill={colorFor("Arms")}
            fillOpacity="0.72"
          />
          {/* Core / Abdominals */}
          <Path
            d={`M${78 - 16 * torsoScale} 75 L${78 + 16 * torsoScale} 75 L${78 + 13 * torsoScale} 109 L${78 - 13 * torsoScale} 109 Z`}
            fill={colorFor("Core")}
            fillOpacity="0.9"
          />
          {/* Tapered Quads */}
          <Path
            d={`M${78 - 17 * torsoScale} 112 L76 112 L75 162 L${78 - 15 * torsoScale} 159 Z`}
            fill={colorFor("Quads")}
            fillOpacity="0.92"
          />
          <Path
            d={`M${78 + 17 * torsoScale} 112 L80 112 L81 162 L${78 + 15 * torsoScale} 159 Z`}
            fill={colorFor("Quads")}
            fillOpacity="0.92"
          />
          {/* Lower legs / Shins silhouette */}
          <Path d={`M${78 - 14 * torsoScale} 165 L75 165 L73 198 L${78 - 12 * torsoScale} 198 Z`} fill="#2A394A" />
          <Path d={`M${78 + 14 * torsoScale} 165 L81 165 L83 198 L${78 + 12 * torsoScale} 198 Z`} fill="#2A394A" />

          {/* POSTERIOR (BACK) ANATOMY — Center X = 222 */}
          <SvgText x="222" y="15" fill={COLORS.muted} fontSize="10" fontWeight="700" textAnchor="middle">
            BACK
          </SvgText>
          <Circle cx="222" cy="34" r="10.5" fill="#263445" stroke="url(#silhouetteStroke)" strokeWidth="1.2" />
          {/* Rear Deltoids */}
          <Path
            d={`M${222 - 25 * torsoScale} 53 Q${222 - 32 * torsoScale} 54 ${222 - 31 * torsoScale} 66 L${222 - 22 * torsoScale} 64 Z`}
            fill={colorFor("Shoulders")}
            fillOpacity="0.88"
          />
          <Path
            d={`M${222 + 25 * torsoScale} 53 Q${222 + 32 * torsoScale} 54 ${222 + 31 * torsoScale} 66 L${222 + 22 * torsoScale} 64 Z`}
            fill={colorFor("Shoulders")}
            fillOpacity="0.88"
          />
          {/* Dorsal Back & Lats */}
          <Path
            d={`M${222 - 22 * torsoScale} 52 L${222 + 22 * torsoScale} 52 L${222 + 15 * torsoScale} 94 L${222 - 15 * torsoScale} 94 Z`}
            fill={colorFor("Back")}
            fillOpacity="0.92"
          />
          {/* Triceps & Forearms */}
          <Path
            d={`M${222 - 31 * torsoScale} 67 L${222 - 23 * torsoScale} 66 L${222 - 24 * torsoScale} 94 L${222 - 33 * torsoScale} 94 Z`}
            fill={colorFor("Arms")}
            fillOpacity="0.85"
          />
          <Path
            d={`M${222 + 31 * torsoScale} 67 L${222 + 23 * torsoScale} 66 L${222 + 24 * torsoScale} 94 L${222 + 33 * torsoScale} 94 Z`}
            fill={colorFor("Arms")}
            fillOpacity="0.85"
          />
          <Path
            d={`M${222 - 33 * torsoScale} 96 L${222 - 25 * torsoScale} 96 L${222 - 28 * torsoScale} 118 L${222 - 35 * torsoScale} 116 Z`}
            fill={colorFor("Arms")}
            fillOpacity="0.68"
          />
          <Path
            d={`M${222 + 33 * torsoScale} 96 L${222 + 25 * torsoScale} 96 L${222 + 28 * torsoScale} 118 L${222 + 35 * torsoScale} 116 Z`}
            fill={colorFor("Arms")}
            fillOpacity="0.68"
          />
          {/* Glutes */}
          <Path
            d={`M${222 - 18 * torsoScale} 96 L220.5 96 L220.5 119 Q${222 - 11 * torsoScale} 122 ${222 - 19 * torsoScale} 115 Z`}
            fill={colorFor("Glutes")}
            fillOpacity="0.92"
          />
          <Path
            d={`M${222 + 18 * torsoScale} 96 L223.5 96 L223.5 119 Q${222 + 11 * torsoScale} 122 ${222 + 19 * torsoScale} 115 Z`}
            fill={colorFor("Glutes")}
            fillOpacity="0.92"
          />
          {/* Hamstrings */}
          <Path
            d={`M${222 - 18 * torsoScale} 121 L220 121 L219 162 L${222 - 14 * torsoScale} 159 Z`}
            fill={colorFor("Hamstrings")}
            fillOpacity="0.92"
          />
          <Path
            d={`M${222 + 18 * torsoScale} 121 L224 121 L225 162 L${222 + 14 * torsoScale} 159 Z`}
            fill={colorFor("Hamstrings")}
            fillOpacity="0.92"
          />
          {/* Calves silhouette */}
          <Path d={`M${222 - 14 * torsoScale} 165 L219 165 L217 198 L${222 - 12 * torsoScale} 198 Z`} fill="#2A394A" />
          <Path d={`M${222 + 14 * torsoScale} 165 L225 165 L227 198 L${222 + 12 * torsoScale} 198 Z`} fill="#2A394A" />
        </Svg>
      </View>

      {/* Live muscle recovery percentages grid */}
      <View style={styles.muscleGrid}>
        {TRACKED_MUSCLES.map((m) => {
          const pct = pctOf(m.key);
          const col = colorFor(m.key);
          return (
            <View key={m.key} style={styles.musclePill}>
              <View style={[styles.dot, { backgroundColor: col }]} />
              <Text style={styles.muscleName} numberOfLines={1}>
                {m.label}
              </Text>
              <Text style={[styles.musclePct, TYPOGRAPHY.numericStat, { color: col }]}>
                {pct}%
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: SPACING.sm,
  },
  legendPills: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  legendDotRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendTxt: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
  },
  canvasWrap: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingVertical: SPACING.xs,
  },
  muscleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  musclePill: {
    width: "23.3%",
    minWidth: 70,
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xs + 2,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: 7,
    paddingVertical: 6,
  },
  muscleName: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600",
    flex: 1,
  },
  musclePct: {
    fontSize: 11,
    fontWeight: "700",
  },
});
