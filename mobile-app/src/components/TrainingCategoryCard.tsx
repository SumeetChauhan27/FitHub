import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { TrainingCategoryMeta } from "../data/trainingCategories";
import { COLORS } from "../theme/tokens";

interface Props {
  category: TrainingCategoryMeta;
  selected: boolean;
  cardWidth?: number | string;
  onToggle: (id: TrainingCategoryMeta["id"]) => void;
}

const CategoryGraphic: React.FC<{ id: TrainingCategoryMeta["id"]; color: string }> = ({ id, color }) => {
  return (
    <View style={[styles.iconBox, { borderColor: color }]} accessible={false}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        {id === "cardio" && (
          <Path
            d="M3 12h4l2.5-6 4 12 2.5-6H21"
            stroke={color}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        )}
        {id === "weight_training" && (
          <>
            <Rect x={3} y={7} width={3.5} height={10} rx={1.2} fill={color} />
            <Rect x={17.5} y={7} width={3.5} height={10} rx={1.2} fill={color} />
            <Rect x={6.5} y={10.8} width={11} height={2.4} rx={1} fill={color} />
          </>
        )}
        {id === "isometric" && (
          <>
            <Circle cx={12} cy={12} r={8} stroke={color} strokeWidth={2.2} fill="none" />
            <Path d="M12 7v5l3.5 2" stroke={color} strokeWidth={2.2} strokeLinecap="round" fill="none" />
          </>
        )}
        {id === "hiit" && (
          <Path
            d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
            fill={color}
          />
        )}
        {id === "flexibility_mobility" && (
          <Path
            d="M12 4c3 3 5 6 5 9a5 5 0 11-10 0c0-3 2-6 5-9z"
            stroke={color}
            strokeWidth={2.2}
            fill="none"
          />
        )}
        {id === "bodyweight" && (
          <>
            <Circle cx={12} cy={5.5} r={2.5} fill={color} />
            <Path
              d="M5 10.5h14M12 8.5v6.5m0 0l-3.5 5.5m3.5-5.5l3.5 5.5"
              stroke={color}
              strokeWidth={2.2}
              strokeLinecap="round"
              fill="none"
            />
          </>
        )}
      </Svg>
    </View>
  );
};

export const TrainingCategoryCard: React.FC<Props> = ({
  category,
  selected,
  cardWidth = "100%",
  onToggle,
}) => {
  const isDisabled = !category.enabled;
  const isSelected = category.enabled && selected;
  const mutedStroke = "#64748B";

  return (
    <TouchableOpacity
      disabled={isDisabled}
      activeOpacity={isDisabled ? 1 : 0.85}
      onPress={() => {
        if (!isDisabled) onToggle(category.id);
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ disabled: isDisabled, checked: isSelected }}
      accessibilityLabel={
        isDisabled
          ? `${category.name}, ${category.focus}. ${category.availabilityLabel || "Not available yet"}. Cannot be selected.`
          : `${category.name}, ${category.focus}. ${category.shortDescription} Examples: ${category.examples.join(", ")}`
      }
      style={[
        styles.card,
        { width: cardWidth as any },
        isDisabled && styles.cardDisabled,
        isSelected && {
          borderColor: COLORS.primary,
          backgroundColor: COLORS.primarySoft,
        },
      ]}
    >
      <View style={styles.topRow}>
        <CategoryGraphic
          id={category.id}
          color={isDisabled ? mutedStroke : isSelected ? COLORS.primary : category.accentColor}
        />
        <View
          style={[
            styles.checkPill,
            isSelected && styles.checkPillActive,
            isDisabled && styles.checkPillDisabled,
          ]}
        >
          <Text
            style={[
              styles.checkText,
              isSelected && { color: "#FFFFFF" },
              isDisabled && { color: "#94A3B8" },
            ]}
          >
            {isDisabled ? category.availabilityLabel || "Coming soon" : isSelected ? "✓ Selected" : "Select"}
          </Text>
        </View>
      </View>

      <Text style={[styles.title, isDisabled && { color: "#94A3B8" }]}>{category.name}</Text>
      <Text
        style={[
          styles.focus,
          { color: isDisabled ? "#94A3B8" : isSelected ? COLORS.primary : COLORS.emerald },
        ]}
      >
        Focus: {category.focus}
      </Text>
      <Text style={[styles.desc, isDisabled && { color: "#94A3B8" }]}>{category.shortDescription}</Text>

      <View style={styles.examplesRow}>
        {category.examples.map((ex) => (
          <View key={ex} style={[styles.exampleChip, isDisabled && { borderColor: "#273449" }]}>
            <Text style={[styles.exampleText, isDisabled && { color: "#94A3B8" }]}>{ex}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 2,
    borderColor: COLORS.border,
    gap: 6,
  },
  cardDisabled: {
    backgroundColor: "#111827",
    borderColor: "#1E293B",
    opacity: 0.65,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  checkPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  checkPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  checkPillDisabled: {
    backgroundColor: "#0F172A",
    borderColor: "#334155",
  },
  checkText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "800",
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  focus: {
    fontSize: 12,
    fontWeight: "700",
  },
  desc: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  examplesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  exampleChip: {
    backgroundColor: COLORS.surface,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  exampleText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "600",
  },
});
