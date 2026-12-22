import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { formatCountryDisplay } from "../data/countries";
import {
  DIET_SAFETY_DISCLAIMER,
  buildDietStoredValue,
  formatDietDisplay,
} from "../data/diets";
import { AppLanguage, HOUSEHOLD_PORTION_PRESETS, translateText } from "../data/i18n";
import { COLORS, RADII, SPACING, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { DietTypeCode } from "../types/fithub";
import { formatHeightImperial, roundTo } from "../utils/units";
import { CalorieMacroRingSvg } from "./CalorieMacroRingSvg";
import { GlassPanel, SectionHeader } from "./DesignSystem";
import { FoodDetailModal } from "./FoodDetailModal";
import { FadeSlideIn, PressableScale } from "./MotionPrimitives";

interface Props {
  appLanguage: AppLanguage;
  dash: any;
  busyAction: boolean;
  country: string;
  dietType: DietTypeCode;
  customDietNote: string;
  weightUnit: "kg" | "lb";
  weightInput: string;
  foodQuery: string;
  foodDietFilter: boolean;
  foodResults: any[];
  foodMultiplier: number;
  eatingOutData: any | null;
  eatingOutCat: string;
  dietPlan: any | null;
  snapInput: string;
  snapPreview: any | null;
  todayMeals: any[];
  onOpenCountryPicker: () => void;
  onOpenDietPicker: () => void;
  onChangeCustomDietNote: (text: string) => void;
  onChangeWeightInput: (text: string) => void;
  onToggleWeightUnit: (unit: "kg" | "lb") => void;
  onBuildCustomDiet: () => void;
  onChangeFoodQuery: (q: string) => void;
  onSearchFoods: (q?: string, dietFilter?: boolean) => void;
  onToggleFoodDietFilter: () => void;
  onSelectFoodMultiplier: (m: number) => void;
  onLogFoodItem: (item: any) => void;
  onSelectEatingOutCategory: (catId: string) => void;
  onLogPlannedMeal: (meal: any) => void;
  onChangeSnapInput: (text: string) => void;
  onAnalyzeSnapText: () => void;
  onAddWaterMl: (delta: number) => void;
}

export const DietTab: React.FC<Props> = ({
  appLanguage,
  dash,
  busyAction,
  country,
  dietType,
  customDietNote,
  weightUnit,
  weightInput,
  foodQuery,
  foodDietFilter,
  foodResults,
  foodMultiplier,
  eatingOutData,
  eatingOutCat,
  dietPlan,
  snapInput,
  snapPreview,
  todayMeals,
  onOpenCountryPicker,
  onOpenDietPicker,
  onChangeCustomDietNote,
  onChangeWeightInput,
  onToggleWeightUnit,
  onBuildCustomDiet,
  onChangeFoodQuery,
  onSearchFoods,
  onToggleFoodDietFilter,
  onSelectFoodMultiplier,
  onLogFoodItem,
  onSelectEatingOutCategory,
  onLogPlannedMeal,
  onChangeSnapInput,
  onAnalyzeSnapText,
  onAddWaterMl,
}) => {
  const [portionGuideOpen, setPortionGuideOpen] = useState(false);
  const [selectedFoodDetail, setSelectedFoodDetail] = useState<any | null>(null);

  const calBal = dash?.calorie_balance || {};
  const macros = calBal.macros || {};
  const waterMl = Number(dash?.habits?.water_ml || 0);
  const waterTargetMl = Number(dash?.habits?.water_target_ml || 2500);

  return (
    <View style={styles.container}>
      {/* DAILY NUTRITION & HYDRATION OVERVIEW */}
      <FadeSlideIn delayMs={0}>
        <GlassPanel ambientGlow highlighted>
          <SectionHeader
            kicker="DAILY NUTRITION"
            title="Calorie & Macro Overview"
            rightElement={
              <TouchableOpacity
                onPress={() => onAddWaterMl(250)}
                disabled={busyAction}
                style={styles.waterQuickPill}
              >
                <Text style={[styles.waterQuickText, TYPOGRAPHY.numericStat]}>
                  💧 {waterMl}/{waterTargetMl} ml (+250)
                </Text>
              </TouchableOpacity>
            }
          />
          <CalorieMacroRingSvg
            goal={calBal.goal_kcal ?? 2000}
            food={calBal.food_kcal ?? 0}
            exercise={calBal.exercise_kcal ?? 0}
            remaining={calBal.remaining_kcal ?? 2000}
            macros={macros}
          />
        </GlassPanel>
      </FadeSlideIn>

      {/* PERSONALIZED DIET PREFERENCE BUILDER */}
      <FadeSlideIn delayMs={35}>
        <GlassPanel>
          <SectionHeader
            kicker="NUTRITION ENGINE"
            title={translateText(appLanguage, "diet_builder_title")}
            subtitle={`Baseline: ${String(dash?.profile?.body_type || "").toUpperCase()} · ${roundTo(Number(dash?.profile?.height_cm || 170), 1)} cm (${formatHeightImperial(Number(dash?.profile?.height_cm || 170))})`}
          />

          <View style={styles.fieldGroup}>
            <Text style={TYPOGRAPHY.microLabel}>COUNTRY / REGION</Text>
            <TouchableOpacity
              onPress={onOpenCountryPicker}
              accessibilityRole="button"
              accessibilityLabel={`Region selector, selected ${formatCountryDisplay(country)}`}
              style={styles.selectorRow}
            >
              <Text style={styles.selectorVal} numberOfLines={1}>
                {formatCountryDisplay(country)}
              </Text>
              <Text style={styles.selectorAction}>Search ▾</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={TYPOGRAPHY.microLabel}>DIET PREFERENCE</Text>
            <TouchableOpacity
              onPress={onOpenDietPicker}
              accessibilityRole="button"
              accessibilityLabel={`Diet preference selector, selected ${formatDietDisplay(buildDietStoredValue(dietType, customDietNote))}`}
              style={styles.selectorRow}
            >
              <Text style={styles.selectorVal} numberOfLines={1}>
                {formatDietDisplay(buildDietStoredValue(dietType, customDietNote))}
              </Text>
              <Text style={styles.selectorAction}>Select ▾</Text>
            </TouchableOpacity>
            {dietType === "other" && (
              <TextInput
                value={customDietNote}
                onChangeText={onChangeCustomDietNote}
                placeholder="Enter custom dietary pattern"
                placeholderTextColor={COLORS.muted}
                maxLength={56}
                style={styles.textInput}
              />
            )}
            <Text style={TYPOGRAPHY.meta}>{DIET_SAFETY_DISCLAIMER}</Text>
          </View>

          <View style={styles.weightRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={TYPOGRAPHY.microLabel}>WEIGHT ({weightUnit.toUpperCase()})</Text>
              <TextInput
                value={weightInput}
                onChangeText={onChangeWeightInput}
                keyboardType="decimal-pad"
                accessibilityLabel={`Weight in ${weightUnit}`}
                placeholder={`Weight ${weightUnit}`}
                placeholderTextColor={COLORS.muted}
                style={[styles.textInput, TYPOGRAPHY.numericStat]}
              />
            </View>
            <View style={styles.unitSegmented}>
              {(["kg", "lb"] as const).map((unit) => {
                const active = weightUnit === unit;
                return (
                  <TouchableOpacity
                    key={unit}
                    hitSlop={TOUCH.a11yHitSlop}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Use ${unit.toUpperCase()} unit`}
                    onPress={() => onToggleWeightUnit(unit)}
                    style={[styles.unitPill, active && styles.unitPillActive]}
                  >
                    <Text style={[styles.unitLabel, active && { color: "#FFFFFF" }]}>
                      {unit.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <PressableScale
            style={[styles.primaryCta, busyAction && styles.disabledOpacity]}
            disabled={busyAction}
            onPress={onBuildCustomDiet}
          >
            <Text style={styles.primaryCtaText}>
              {translateText(appLanguage, "update_diet_plan")}
            </Text>
          </PressableScale>
        </GlassPanel>
      </FadeSlideIn>

      {/* INDIAN & GLOBAL FOOD SEARCH + HOUSEHOLD PORTIONS */}
      <FadeSlideIn delayMs={70}>
        <GlassPanel>
          <SectionHeader
            kicker="FOOD DATABASE"
            title={translateText(appLanguage, "food_search_title")}
            subtitle={translateText(appLanguage, "food_search_hint")}
          />

          <View style={styles.searchBarRow}>
            <TextInput
              value={foodQuery}
              onChangeText={onChangeFoodQuery}
              accessibilityLabel={translateText(appLanguage, "food_search_title")}
              placeholder="Search dosa, dal, roti, khichdi, paneer..."
              placeholderTextColor={COLORS.muted}
              style={[styles.textInput, { flex: 1 }]}
            />
            <TouchableOpacity
              style={styles.searchBtn}
              accessibilityRole="button"
              accessibilityLabel="Search foods"
              onPress={() => onSearchFoods()}
              disabled={busyAction}
            >
              <Text style={styles.searchBtnText}>Search</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.filtersRow}>
            <TouchableOpacity
              hitSlop={TOUCH.a11yHitSlop}
              accessibilityRole="button"
              accessibilityState={{ selected: foodDietFilter }}
              onPress={onToggleFoodDietFilter}
              style={[styles.filterChip, foodDietFilter && styles.filterChipActive]}
            >
              <Text style={[styles.filterChipText, foodDietFilter && { color: "#032219" }]}>
                {foodDietFilter
                  ? translateText(appLanguage, "my_diet_only")
                  : translateText(appLanguage, "all_diets")}
              </Text>
            </TouchableOpacity>

            <View style={styles.multiplierBar}>
              {HOUSEHOLD_PORTION_PRESETS.map((preset) => {
                const active = foodMultiplier === preset.multiplier;
                return (
                  <TouchableOpacity
                    key={preset.label}
                    hitSlop={TOUCH.a11yHitSlop}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Portion ${preset.label}`}
                    onPress={() => onSelectFoodMultiplier(preset.multiplier)}
                    style={[styles.multPill, active && styles.multPillActive]}
                  >
                    <Text
                      style={[
                        styles.multLabel,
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

          {foodResults.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={TYPOGRAPHY.meta}>
                No matching foods found. Try switching to All Foods or searching a staple.
              </Text>
            </View>
          ) : (
            <View>
              {foodResults.slice(0, 6).map((item: any, idx: number) => {
                const isLast = idx === Math.min(foodResults.length, 6) - 1;
                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.name}, ${Math.round(Number(item.calories_kcal || 0) * foodMultiplier)} calories`}
                    accessibilityHint="Opens nutrition breakdown and serving size controls"
                    onPress={() => setSelectedFoodDetail(item)}
                    style={[styles.listRow, !isLast && styles.listRowBorder]}
                  >
                    <View style={styles.kcalBadgeCol}>
                      <Text style={[styles.kcalBadgeNum, TYPOGRAPHY.numericStat]}>
                        {Math.round(Number(item.calories_kcal || 0) * foodMultiplier)}
                      </Text>
                      <Text style={styles.kcalBadgeUnit}>kcal</Text>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.rowTitle}>{item.name}</Text>
                      <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat]}>
                        {foodMultiplier}× {item.serving_label} · P {roundTo(Number(item.protein_g || 0) * foodMultiplier, 1)}g · C{" "}
                        {roundTo(Number(item.carbs_g || 0) * foodMultiplier, 1)}g
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.logItemBtn}
                      hitSlop={TOUCH.a11yHitSlop}
                      accessibilityRole="button"
                      accessibilityLabel={`Log ${item.name}`}
                      onPress={() => onLogFoodItem(item)}
                      disabled={busyAction}
                    >
                      <Text style={styles.logItemText}>+ Log</Text>
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </GlassPanel>
      </FadeSlideIn>

      {/* SMART EATING-OUT SWAPS */}
      {eatingOutData && (
        <FadeSlideIn delayMs={105}>
          <GlassPanel>
            <SectionHeader
              kicker="SMART SWAPS"
              title={translateText(appLanguage, "eating_out_title")}
              subtitle={translateText(appLanguage, "eating_out_hint")}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catScroll}
            >
              {(eatingOutData.categories || []).map((cat: any) => {
                const active = eatingOutCat === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => onSelectEatingOutCategory(cat.id)}
                    style={[styles.catChip, active && styles.catChipActive]}
                  >
                    <Text style={[styles.catChipText, active && { color: "#FFFFFF" }]}>
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={{ gap: SPACING.sm }}>
              {(eatingOutData.swaps || []).slice(0, 4).map((sw: any) => (
                <View key={sw.id} style={styles.swapRow}>
                  <Text style={styles.swapAvoid}>Skip: {sw.avoid_or_heavy}</Text>
                  <Text style={styles.swapChoose}>Choose: {sw.smart_swap}</Text>
                  <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat]}>
                    ~{sw.est_kcal} kcal · P {sw.est_protein_g}g · {sw.serving_note}
                  </Text>
                  <Text style={styles.swapReason}>{sw.why_better}</Text>
                </View>
              ))}
            </View>

            {(eatingOutData.household_portions || []).length > 0 && (
              <View style={styles.portionGuideWrap}>
                <TouchableOpacity
                  onPress={() => setPortionGuideOpen((v) => !v)}
                  style={styles.portionGuideHeader}
                >
                  <Text style={styles.portionGuideTitle}>Indian Household Portion Guide</Text>
                  <Text style={styles.selectorAction}>{portionGuideOpen ? "Hide" : "Show"}</Text>
                </TouchableOpacity>
                {portionGuideOpen && (
                  <View style={{ gap: 4, marginTop: 6 }}>
                    {(eatingOutData.household_portions || []).map((hp: any) => (
                      <Text key={hp.unit} style={TYPOGRAPHY.meta}>
                        • {hp.unit} = {hp.metric} ({hp.examples})
                      </Text>
                    ))}
                    <Text style={[TYPOGRAPHY.meta, { fontSize: 10, marginTop: 2 }]}>
                      {eatingOutData.disclaimer}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </GlassPanel>
        </FadeSlideIn>
      )}

      {/* GENERATED DAILY MEAL PLAN */}
      {dietPlan && (
        <FadeSlideIn delayMs={135}>
          <GlassPanel>
            <SectionHeader
              kicker={`${dietPlan.country_name?.toUpperCase()} · ${String(dietPlan.diet_type || "").toUpperCase()}`}
              title={`Target ${dietPlan.metabolic_profile?.daily_calorie_target ?? 2000} kcal/day`}
            />
            <View>
              {(dietPlan.meals || []).map((m: any, idx: number) => {
                const isLast = idx === (dietPlan.meals || []).length - 1;
                return (
                  <TouchableOpacity
                    key={m.meal_slot}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel={`${m.meal_slot}: ${m.food_name}, ${m.calories_kcal} calories`}
                    accessibilityHint="Opens macro details and portion multiplier"
                    onPress={() =>
                      setSelectedFoodDetail({
                        name: m.food_name,
                        meal_slot_hint: m.meal_slot,
                        serving_label: "1 planned serving",
                        calories_kcal: m.calories_kcal,
                        protein_g: m.protein_g,
                        carbs_g: m.carbs_g,
                        fat_g: m.fat_g,
                        meal_slot: m.meal_slot,
                      })
                    }
                    style={[styles.listRow, !isLast && styles.listRowBorder]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.mealSlotKicker}>
                        {String(m.meal_slot).toUpperCase()}
                      </Text>
                      <Text style={styles.rowTitle}>{m.food_name}</Text>
                      <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat]}>
                        {m.calories_kcal} kcal · P {m.protein_g}g · C {m.carbs_g}g · F{" "}
                        {m.fat_g}g
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.logItemBtn}
                      hitSlop={TOUCH.a11yHitSlop}
                      accessibilityRole="button"
                      accessibilityLabel={`Log ${m.food_name}`}
                      onPress={() => onLogPlannedMeal(m)}
                      disabled={busyAction}
                    >
                      <Text style={styles.logItemText}>+ Log</Text>
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </View>
          </GlassPanel>
        </FadeSlideIn>
      )}

      {/* QUICK PLATE MEAL ESTIMATOR */}
      <FadeSlideIn delayMs={160}>
        <GlassPanel>
          <SectionHeader
            kicker="PLATE ESTIMATOR"
            title={translateText(appLanguage, "quick_meal_estimator")}
            subtitle="Rule-based Indian & global plate breakdown (confirm before logging)."
          />
          <View style={styles.searchBarRow}>
            <TextInput
              value={snapInput}
              onChangeText={onChangeSnapInput}
              placeholder="e.g. 2 roti dal paneer"
              placeholderTextColor={COLORS.muted}
              style={[styles.textInput, { flex: 1 }]}
            />
            <TouchableOpacity style={styles.searchBtn} onPress={onAnalyzeSnapText}>
              <Text style={styles.searchBtnText}>Estimate</Text>
            </TouchableOpacity>
          </View>

          {snapPreview && (
            <View style={styles.snapResultBox}>
              <Text style={styles.rowTitle}>{snapPreview.summary_name}</Text>
              <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat]}>
                {snapPreview.calories_kcal} kcal · P {snapPreview.protein_g}g · C{" "}
                {snapPreview.carbs_g}g · F {snapPreview.fat_g}g
              </Text>
              <PressableScale
                style={styles.confirmLogBtn}
                onPress={() =>
                  onLogPlannedMeal({
                    meal_slot: snapPreview.meal_slot || "lunch",
                    food_name: snapPreview.summary_name,
                    calories_kcal: snapPreview.calories_kcal,
                    protein_g: snapPreview.protein_g,
                    carbs_g: snapPreview.carbs_g,
                    fat_g: snapPreview.fat_g,
                  })
                }
              >
                <Text style={styles.confirmLogText}>
                  {translateText(appLanguage, "confirm_log_meal")}
                </Text>
              </PressableScale>
            </View>
          )}

          {todayMeals.length > 0 && (
            <View style={styles.loggedTodayTimeline}>
              <Text style={TYPOGRAPHY.microLabel}>
                TODAY&apos;S LOGGED MEALS ({todayMeals.length})
              </Text>
              <View style={{ gap: 6, marginTop: 4 }}>
                {todayMeals.map((tm: any, idx: number) => (
                  <View key={tm.id || idx} style={styles.timelineRow}>
                    <View style={styles.timelineSlotBadge}>
                      <Text style={styles.timelineSlotText}>
                        {String(tm.meal_slot || "meal").toUpperCase()}
                      </Text>
                    </View>
                    <Text style={[styles.timelineFoodName, { flex: 1 }]} numberOfLines={1}>
                      {tm.food_name}
                    </Text>
                    <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat, { color: COLORS.emerald }]}>
                      {Math.round(Number(tm.calories_kcal || 0))} kcal
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </GlassPanel>
      </FadeSlideIn>

      <FoodDetailModal
        visible={Boolean(selectedFoodDetail)}
        food={selectedFoodDetail}
        initialMultiplier={selectedFoodDetail?.id ? foodMultiplier : 1}
        busy={busyAction}
        onLogFood={(item, mult) => {
          if (item.id) {
            onSelectFoodMultiplier(mult);
            onLogFoodItem({ ...item, _overrideMultiplier: mult });
          } else {
            onLogPlannedMeal({
              meal_slot: item.meal_slot || "lunch",
              food_name: item.name || item.food_name,
              calories_kcal: Math.round(Number(item.calories_kcal || 0) * mult),
              protein_g: roundTo(Number(item.protein_g || 0) * mult, 1),
              carbs_g: roundTo(Number(item.carbs_g || 0) * mult, 1),
              fat_g: roundTo(Number(item.fat_g || 0) * mult, 1),
            });
          }
        }}
        onClose={() => setSelectedFoodDetail(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md + 2,
  },
  waterQuickPill: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  waterQuickText: {
    color: COLORS.sky,
    fontSize: 11,
    fontWeight: "700",
  },
  fieldGroup: {
    gap: 5,
  },
  selectorRow: {
    minHeight: TOUCH.minHeight,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm + 2,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectorVal: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    flex: 1,
    paddingRight: 8,
  },
  selectorAction: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  textInput: {
    minHeight: TOUCH.minHeight,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm + 2,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    color: COLORS.text,
    fontSize: 13,
  },
  weightRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: SPACING.sm,
  },
  unitSegmented: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm + 2,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: 3,
    gap: 3,
  },
  unitPill: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RADII.sm - 1,
    alignItems: "center",
    justifyContent: "center",
  },
  unitPillActive: {
    backgroundColor: COLORS.primary,
  },
  unitLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "800",
  },
  primaryCta: {
    minHeight: TOUCH.buttonHeight,
    borderRadius: RADII.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.lg,
  },
  primaryCtaText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  searchBarRow: {
    flexDirection: "row",
    gap: SPACING.sm,
    alignItems: "center",
  },
  searchBtn: {
    minHeight: TOUCH.minHeight,
    backgroundColor: COLORS.emerald,
    borderRadius: RADII.sm + 2,
    paddingHorizontal: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnText: {
    color: "#032219",
    fontSize: 13,
    fontWeight: "800",
  },
  filtersRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: SPACING.sm,
  },
  filterChip: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    justifyContent: "center",
  },
  filterChipActive: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  filterChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  multiplierBar: {
    flexDirection: "row",
    gap: 4,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  multPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  multPillActive: {
    backgroundColor: COLORS.primary,
  },
  multLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
  },
  emptyBox: {
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
    paddingVertical: SPACING.md,
  },
  listRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  rowTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600",
  },
  logItemBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  logItemText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "800",
  },
  catScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  catChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    justifyContent: "center",
  },
  catChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  catChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  swapRow: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.md,
    gap: 3,
  },
  swapAvoid: {
    color: COLORS.amber,
    fontSize: 11,
    fontWeight: "700",
  },
  swapChoose: {
    color: COLORS.emerald,
    fontSize: 13,
    fontWeight: "700",
  },
  swapReason: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 1,
  },
  portionGuideWrap: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm + 2,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.md,
  },
  portionGuideHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  portionGuideTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  mealSlotKicker: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  snapResultBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.heroBorder,
    padding: SPACING.md,
    gap: 6,
  },
  confirmLogBtn: {
    minHeight: TOUCH.minHeight,
    borderRadius: RADII.sm + 2,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  confirmLogText: {
    color: "#032219",
    fontSize: 13,
    fontWeight: "800",
  },
  loggedTodayTimeline: {
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
    gap: 4,
  },
  timelineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  timelineSlotBadge: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADII.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  timelineSlotText: {
    color: COLORS.sky,
    fontSize: 9,
    fontWeight: "800",
  },
  timelineFoodName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "600",
  },
  kcalBadgeCol: {
    minWidth: 46,
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  kcalBadgeNum: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },
  kcalBadgeUnit: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "700",
  },
  disabledOpacity: {
    opacity: 0.58,
  },
});
