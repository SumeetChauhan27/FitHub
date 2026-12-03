import React from "react";
import { View, Text } from "react-native";
import Svg, { Circle, Rect, Text as SvgText } from "react-native-svg";
import { COLORS } from "../theme/tokens";

interface Props {
  recovery: Record<string, number>;
  gender: string;
}

export const MuscleRecoverySvg: React.FC<Props> = ({ recovery, gender }) => {
  const fillFor = (m: string) => {
    const pct = recovery[m] ?? 95;
    if (pct >= 85) return COLORS.emerald;
    if (pct >= 68) return COLORS.amber;
    return COLORS.rose;
  };
  const torsoW = gender === "male" ? 56 : gender === "female" ? 44 : 50;
  const hipW = gender === "female" ? 52 : 42;

  return (
    <View style={{ backgroundColor: COLORS.card, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: COLORS.border }}>
      <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 14, marginBottom: 6 }}>
        Fitbod Muscle Recovery Heatmap
      </Text>
      <Svg width="100%" height={190} viewBox="0 0 260 190">
        <SvgText x="65" y="16" fill={COLORS.muted} fontSize="10" textAnchor="middle">FRONT</SvgText>
        <SvgText x="195" y="16" fill={COLORS.muted} fontSize="10" textAnchor="middle">BACK</SvgText>
        <Circle cx="65" cy="34" r="10" fill="#334155" />
        <Rect x={65 - torsoW / 2} y={48} width={torsoW} height={24} rx={7} fill={fillFor("Chest")} />
        <Rect x={65 - torsoW / 2 - 11} y={48} width={10} height={42} rx={4} fill={fillFor("Arms")} />
        <Rect x={65 + torsoW / 2 + 1} y={48} width={10} height={42} rx={4} fill={fillFor("Arms")} />
        <Rect x={65 - (torsoW - 12) / 2} y={76} width={torsoW - 12} height={30} rx={6} fill={fillFor("Core")} />
        <Rect x={65 - hipW / 2} y={110} width={hipW / 2 - 2} height={50} rx={6} fill={fillFor("Quads")} />
        <Rect x={65 + 2} y={110} width={hipW / 2 - 2} height={50} rx={6} fill={fillFor("Quads")} />

        <Circle cx="195" cy="34" r="10" fill="#334155" />
        <Rect x={195 - torsoW / 2} y={48} width={torsoW} height={40} rx={7} fill={fillFor("Back")} />
        <Rect x={195 - hipW / 2} y={92} width={hipW} height={22} rx={8} fill={fillFor("Glutes")} />
        <Rect x={195 - hipW / 2} y={118} width={hipW / 2 - 2} height={44} rx={6} fill={fillFor("Hamstrings")} />
        <Rect x={195 + 2} y={118} width={hipW / 2 - 2} height={44} rx={6} fill={fillFor("Hamstrings")} />
      </Svg>
    </View>
  );
};
