import React, { useEffect, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "../theme/tokens";
import { ExerciseVisualSvg } from "./ExerciseVisualSvg";
import {
  DEFAULT_SESSION_DURATION_MIN,
  DEFAULT_WEIGHT_EQUIPMENT,
  DEFAULT_WORKOUT_DAYS_PER_WEEK,
  MOVEMENT_RESTRICTION_OPTIONS,
  SESSION_DURATION_OPTIONS,
  TRAINING_DAYS_OPTIONS,
  WEIGHT_TRAINING_EQUIPMENTS,
  deriveTrainingLocation,
  toggleMovementRestrictionList,
  toggleWeightEquipmentList,
} from "../data/weightTrainingSettings";

export interface WeightTrainingSettingsValues {
  available_equipment: string[];
  training_location: "gym" | "home";
  workout_days_per_week: number;
  preferred_duration_min: number;
  movement_restrictions: string[];
}

interface Props {
  visible: boolean;
  saving?: boolean;
  initialEquipment: string[];
  initialDaysPerWeek: number;
  initialDurationMin: number;
  initialRestrictions: string[];
  onClose: () => void;
  onSave: (values: WeightTrainingSettingsValues) => Promise<void>;
}

export function WeightTrainingSettingsModal({
  visible,
  saving = false,
  initialEquipment,
  initialDaysPerWeek,
  initialDurationMin,
  initialRestrictions,
  onClose,
  onSave,
}: Props) {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, 16) + 8;
  const bottomInset = Math.max(insets.bottom, 16) + 12;

  const [equipment, setEquipment] = useState<string[]>(
    initialEquipment.length > 0 ? initialEquipment : DEFAULT_WEIGHT_EQUIPMENT
  );
  const [daysPerWeek, setDaysPerWeek] = useState<number>(
    initialDaysPerWeek || DEFAULT_WORKOUT_DAYS_PER_WEEK
  );
  const [durationMin, setDurationMin] = useState<number>(
    initialDurationMin || DEFAULT_SESSION_DURATION_MIN
  );
  const [restrictions, setRestrictions] = useState<string[]>(initialRestrictions || []);
  const [errorText, setErrorText] = useState("");

  useEffect(() => {
    if (visible) {
      setEquipment(initialEquipment.length > 0 ? [...initialEquipment] : [...DEFAULT_WEIGHT_EQUIPMENT]);
      setDaysPerWeek(initialDaysPerWeek || DEFAULT_WORKOUT_DAYS_PER_WEEK);
      setDurationMin(initialDurationMin || DEFAULT_SESSION_DURATION_MIN);
      setRestrictions([...(initialRestrictions || [])]);
      setErrorText("");
    }
  }, [visible, initialEquipment, initialDaysPerWeek, initialDurationMin, initialRestrictions]);

  async function handleSavePress() {
    if (saving) return;
    setErrorText("");
    const safeEquipment = equipment.length > 0 ? equipment : [...DEFAULT_WEIGHT_EQUIPMENT];
    if (daysPerWeek < 1 || daysPerWeek > 7) {
      setErrorText("Choose a valid weekly training frequency.");
      return;
    }
    if (durationMin < 10 || durationMin > 120) {
      setErrorText("Choose a valid session duration.");
      return;
    }
    try {
      await onSave({
        available_equipment: safeEquipment,
        training_location: deriveTrainingLocation(safeEquipment),
        workout_days_per_week: daysPerWeek,
        preferred_duration_min: durationMin,
        movement_restrictions: restrictions,
      });
    } catch (e: any) {
      setErrorText(e?.message || "Could not save Weight Training settings.");
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: topInset }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={onClose}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel="Back to Weight Training"
            style={styles.backCircle}
          >
            <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "700" }}>‹</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.screenTitle}>Weight Training Settings</Text>
            <Text style={styles.subTitle}>Equipment, Schedule & Safety</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
          {!!errorText && (
            <View style={styles.errorBox}>
              <Text style={{ color: COLORS.rose, fontSize: 13, fontWeight: "700" }}>{errorText}</Text>
            </View>
          )}

          {/* Equipment Selection */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Available Equipment</Text>
            <Text style={styles.muted}>
              Select equipment you have access to. Future Weight Training plans and sessions prioritize this gear.
            </Text>
            {WEIGHT_TRAINING_EQUIPMENTS.map((eq) => {
              const active = equipment.includes(eq.id);
              return (
                <TouchableOpacity
                  key={eq.id}
                  disabled={saving}
                  onPress={() => setEquipment((prev) => toggleWeightEquipmentList(prev, eq.id))}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: active, disabled: saving }}
                  style={[styles.selectCard, { gap: 12 }, active && styles.selectCardActive]}
                >
                  <ExerciseVisualSvg
                    animationType={eq.id.includes("barbell") ? "squat" : eq.id.includes("machine") ? "row" : eq.id.includes("band") ? "hinge" : eq.id.includes("bodyweight") ? "plank" : "press"}
                    equipment={eq.title}
                    size="sm"
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectCardTitle}>{eq.title}</Text>
                    <Text style={styles.muted}>{eq.sub}</Text>
                  </View>
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: active ? COLORS.primary : COLORS.surface,
                      borderWidth: 1,
                      borderColor: active ? COLORS.primary : COLORS.glassBorder,
                    }}
                  >
                    <Text style={{ color: active ? "#FFFFFF" : COLORS.muted, fontWeight: "900", fontSize: 12 }}>
                      {active ? "✓" : "+"}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Weekly Training Schedule & Session Duration */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Weekly Training Schedule</Text>

            <Text style={styles.fieldLabel}>Training days / week</Text>
            <View style={styles.chipRow}>
              {TRAINING_DAYS_OPTIONS.map((d) => {
                const active = daysPerWeek === d;
                return (
                  <TouchableOpacity
                    key={d}
                    disabled={saving}
                    onPress={() => setDaysPerWeek(d)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.miniChip, active && styles.miniChipActive]}
                  >
                    <Text style={{ color: active ? "#FFFFFF" : COLORS.text, fontWeight: "700", fontSize: 12 }}>
                      {d} days
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.fieldLabel, { marginTop: 6 }]}>Session duration</Text>
            <View style={styles.chipRow}>
              {SESSION_DURATION_OPTIONS.map((m) => {
                const active = durationMin === m;
                return (
                  <TouchableOpacity
                    key={m}
                    disabled={saving}
                    onPress={() => setDurationMin(m)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.miniChip, active && styles.miniChipActive]}
                  >
                    <Text style={{ color: active ? "#FFFFFF" : COLORS.text, fontWeight: "700", fontSize: 12 }}>
                      {m} min
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Safety & Joint-Protection Preferences */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Safety & Joint Protection</Text>
            <Text style={styles.muted}>Optional joint / movement comfort constraints</Text>
            <View style={{ gap: 8, marginTop: 4 }}>
              {MOVEMENT_RESTRICTION_OPTIONS.map((mr) => {
                const active = restrictions.includes(mr.id);
                return (
                  <TouchableOpacity
                    key={mr.id}
                    disabled={saving}
                    onPress={() => setRestrictions((prev) => toggleMovementRestrictionList(prev, mr.id))}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: active, disabled: saving }}
                    style={[styles.miniChip, { alignSelf: "flex-start" }, active && styles.miniChipActive]}
                  >
                    <Text style={{ color: active ? "#FFFFFF" : COLORS.text, fontWeight: "700", fontSize: 12 }}>
                      {active ? "✓ " : "+ "}
                      {mr.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {/* Pinned Save Footer */}
        <View style={[styles.footer, { paddingBottom: bottomInset }]}>
          <TouchableOpacity
            style={[styles.outlineBtn, { opacity: saving ? 0.5 : 1 }]}
            disabled={saving}
            onPress={onClose}
          >
            <Text style={{ color: COLORS.muted, fontWeight: "700" }}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1, opacity: saving ? 0.65 : 1 }]}
            disabled={saving}
            onPress={handleSavePress}
          >
            <Text style={styles.primaryBtnText}>{saving ? "Saving settings..." : "Save Settings"}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderColor: COLORS.divider,
    backgroundColor: COLORS.surface,
  },
  backCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    backgroundColor: COLORS.glassSurface,
    alignItems: "center",
    justifyContent: "center",
  },
  screenTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
  },
  subTitle: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
  },
  scrollBody: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  errorBox: {
    backgroundColor: "rgba(244,63,94,0.12)",
    borderWidth: 1,
    borderColor: COLORS.rose,
    borderRadius: 12,
    padding: 12,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  fieldLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  muted: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  card: {
    backgroundColor: COLORS.glassSurface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  selectCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.glassSurface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderRadius: 14,
    padding: 14,
  },
  selectCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  selectCardTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  miniChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  miniChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
});
