import React from "react";
import { View, Text } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { COLORS } from "../theme/tokens";

interface Props {
  goal: number;
  food: number;
  exercise: number;
  remaining: number;
}

export const CalorieMacroRingSvg: React.FC<Props> = ({ goal, food, exercise, remaining }) => {
  const radius = 42;
  const circ = 2 * Math.PI * radius;
  const ratio = Math.min(1, food / Math.max(1, goal));
  const strokeDashoffset = circ * (1 - ratio);

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <Svg width={104} height={104} viewBox="0 0 104 104">
        <Circle cx="52" cy="52" r={radius} stroke="#1E293B" strokeWidth="10" fill="none" />
        <Circle
          cx="52"
          cy="52"
          r={radius}
          stroke={remaining >= 0 ? COLORS.emerald : COLORS.coral}
          strokeWidth="10"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform="rotate(-90 52 52)"
          fill="none"
        />
      </Svg>
      <View style={{ flex: 1 }}>
        <Text style={{ color: COLORS.emerald, fontSize: 22, fontWeight: "800" }}>{remaining} kcal</Text>
        <Text style={{ color: COLORS.muted, fontSize: 12 }}>Remaining today</Text>
        <Text style={{ color: COLORS.text, fontSize: 12, marginTop: 4 }}>
          Goal {goal} - Food {food} + Burn {exercise}
        </Text>
      </View>
    </View>
  );
};
