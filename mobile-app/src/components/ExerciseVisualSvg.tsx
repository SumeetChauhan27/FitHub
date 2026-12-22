import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { COLORS, RADII } from "../theme/tokens";

interface Props {
  animationType?: string;
  equipment?: string;
  primaryMuscle?: string;
  size?: "sm" | "lg";
}

function resolveKind(animationType?: string, equipment?: string): string {
  const anim = (animationType || "").toLowerCase();
  if (anim) return anim;
  const eq = (equipment || "").toLowerCase();
  if (eq.includes("barbell") || eq.includes("dumbbell")) return "press";
  if (eq.includes("machine")) return "row";
  if (eq.includes("band")) return "hinge";
  return "press";
}

export const ExerciseVisualSvg: React.FC<Props> = ({
  animationType,
  equipment,
  size = "sm",
}) => {
  const kind = resolveKind(animationType, equipment);
  const dim = size === "lg" ? 64 : 42;
  const iconSize = size === "lg" ? 36 : 22;
  const stroke = COLORS.sky;
  const accent = COLORS.primary;

  return (
    <View
      style={[
        styles.box,
        {
          width: dim,
          height: dim,
          borderRadius: size === "lg" ? RADII.lg : RADII.md - 2,
        },
      ]}
      accessible={false}
    >
      <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24">
        {kind === "squat" && (
          <>
            <Circle cx={12} cy={5} r={2.2} fill={stroke} />
            <Path
              d="M6 9.5h12M12 7.5v4.8l-4 3.2v4.5M12 12.3l4 3.2V20"
              stroke={accent}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </>
        )}
        {kind === "hinge" && (
          <>
            <Circle cx={16} cy={7} r={2.2} fill={stroke} />
            <Path
              d="M6 19l4-7.5 5 1M10 11.5v7.5M14 14l4 5"
              stroke={accent}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </>
        )}
        {kind === "row" && (
          <>
            <Rect x={3} y={10.5} width={18} height={3} rx={1.5} fill={accent} />
            <Path
              d="M7 6v12M17 6v12M10 8l2 4-2 4"
              stroke={stroke}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </>
        )}
        {kind === "plank" && (
          <>
            <Circle cx={18} cy={12} r={2} fill={stroke} />
            <Path
              d="M4 17l12-4.5M15 13l-1 4M5 17h14"
              stroke={accent}
              strokeWidth={2}
              strokeLinecap="round"
              fill="none"
            />
          </>
        )}
        {kind !== "squat" && kind !== "hinge" && kind !== "row" && kind !== "plank" && (
          <>
            <Rect x={3} y={7.5} width={3.2} height={9} rx={1.2} fill={accent} />
            <Rect x={17.8} y={7.5} width={3.2} height={9} rx={1.2} fill={accent} />
            <Rect x={6.4} y={10.8} width={11.2} height={2.4} rx={1} fill={stroke} />
            <Path d="M12 4.5v3M9.5 6.5L12 4l2.5 2.5" stroke={COLORS.emerald} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </>
        )}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.heroBorder,
    alignItems: "center",
    justifyContent: "center",
  },
});
