import assert from "node:assert/strict";
import {
  COUNTRIES,
  formatCountryDisplay,
  getCountryByCode,
  searchCountries,
} from "../src/data/countries.ts";
import {
  HOUSEHOLD_PORTION_PRESETS,
  isSupportedLanguage,
  LANGUAGE_OPTIONS,
  translateText,
} from "../src/data/i18n.ts";
import {
  DIET_OPTIONS,
  buildDietStoredValue,
  extractCustomDietText,
  formatDietDisplay,
  getDietOptionById,
  searchDietOptions,
} from "../src/data/diets.ts";
import {
  TRAINING_CATEGORIES,
  derivePrimaryTrainingJourney,
  formatSelectedTrainingCount,
  mapLegacyJourneyToTrainingTypes,
  sanitizeTrainingCategorySelection,
  toggleTrainingCategorySelection,
} from "../src/data/trainingCategories.ts";
import {
  deduplicateSessionGuidance,
  findPersonalRecordLabel,
} from "../src/utils/exerciseGuidance.ts";
import {
  MOVEMENT_RESTRICTION_OPTIONS,
  SESSION_DURATION_OPTIONS,
  TRAINING_DAYS_OPTIONS,
  WEIGHT_TRAINING_EQUIPMENTS,
  deriveTrainingLocation,
  toggleMovementRestrictionList,
  toggleWeightEquipmentList,
} from "../src/data/weightTrainingSettings.ts";
import {
  computeReducedSetWeightKg,
  deriveWeeklyCalendarDayState,
} from "../src/utils/workoutRunner.ts";

// 1. Region / Full ISO 3166-1 Country Dataset
assert.equal(COUNTRIES.length, 250, "Expected full 250-entry ISO 3166-1 dataset");
assert.equal(new Set(COUNTRIES.map((c) => c.code)).size, COUNTRIES.length, "Country codes must be unique");
assert.equal(getCountryByCode("IN")?.name, "India");
assert.equal(searchCountries("Brazil")[0]?.code, "BR");
assert.ok(searchCountries("USA").some((c) => c.code === "US"), "Alias search must match USA -> US");
assert.ok(searchCountries("ind").some((c) => c.code === "IN"), "Partial search must match India");
assert.equal(searchCountries("zzznomatch123").length, 0, "Empty search state when no match");
assert.equal(formatCountryDisplay("LEGACY_MUMBAI"), "Legacy region: LEGACY_MUMBAI");

// 2. Diet Dropdown Catalogue & Custom Behavior
const expectedDietIds = [
  "non_veg",
  "veg",
  "eggetarian",
  "vegan",
  "pescatarian",
  "flexitarian",
  "plant_based",
  "high_protein",
  "mediterranean",
  "keto",
  "low_carb",
  "low_fat",
  "paleo",
  "dash",
  "halal",
  "kosher",
  "jain_vegetarian",
  "dairy_free",
  "gluten_free",
  "other",
  "prefer_not_to_say",
];
const actualDietIds = new Set(DIET_OPTIONS.map((d) => d.id));
for (const id of expectedDietIds) {
  assert.ok(actualDietIds.has(id), `Missing diet option: ${id}`);
}
assert.ok(searchDietOptions("keto").some((d) => d.id === "keto"));
assert.equal(buildDietStoredValue("other", "Low-FODMAP"), "other:Low-FODMAP");
assert.equal(extractCustomDietText("other:Low-FODMAP"), "Low-FODMAP");
assert.equal(formatDietDisplay("other:Low-FODMAP"), "Other: Low-FODMAP");
assert.equal(getDietOptionById("prefer_not_to_say")?.id, "prefer_not_to_say");

// 3. Six Unified Training Categories — Weight Training Only Enabled Policy
assert.deepEqual(
  TRAINING_CATEGORIES.map((c) => c.id),
  ["cardio", "weight_training", "isometric", "hiit", "flexibility_mobility", "bodyweight"]
);
assert.equal(TRAINING_CATEGORIES.find((c) => c.id === "weight_training")?.enabled, true);
for (const disabledId of ["cardio", "isometric", "hiit", "flexibility_mobility", "bodyweight"]) {
  assert.equal(
    TRAINING_CATEGORIES.find((c) => c.id === disabledId)?.enabled,
    false,
    `${disabledId} must remain disabled in Weight-Training-only mode`
  );
}

assert.equal(
  formatSelectedTrainingCount([]),
  "0 training types selected — choose Weight Training to continue"
);
assert.equal(
  formatSelectedTrainingCount(["weight_training"]),
  "1 training type selected (Weight Training)"
);

let sel = toggleTrainingCategorySelection([], "cardio");
assert.deepEqual(sel, [], "Disabled categories must not be selectable");
sel = toggleTrainingCategorySelection(sel, "weight_training");
assert.deepEqual(sel, ["weight_training"]);
sel = toggleTrainingCategorySelection(sel, "isometric");
assert.deepEqual(sel, ["weight_training"], "Selecting disabled isometric must keep only weight_training");
sel = toggleTrainingCategorySelection(sel, "weight_training"); // deselect
assert.deepEqual(sel, []);

// Sanitization strips disabled items without silently translating them to weight_training
assert.deepEqual(sanitizeTrainingCategorySelection(["cardio", "bodyweight"]), []);
assert.deepEqual(
  sanitizeTrainingCategorySelection(["cardio", "weight_training", "hiit"]),
  ["weight_training"]
);
assert.equal(derivePrimaryTrainingJourney(["weight_training"]), "ultimate_strength");
assert.deepEqual(mapLegacyJourneyToTrainingTypes(null, "yoga_mobility_reset"), []);
assert.deepEqual(mapLegacyJourneyToTrainingTypes(null, "ultimate_strength"), ["weight_training"]);

// 4. Relocated Weight Training Settings (Equipment, Schedule & Safety)
assert.deepEqual(
  WEIGHT_TRAINING_EQUIPMENTS.map((e) => e.id),
  ["dumbbell", "barbell", "machine", "bench", "bands", "bodyweight"]
);
assert.deepEqual([...TRAINING_DAYS_OPTIONS], [2, 3, 4, 5, 6]);
assert.deepEqual([...SESSION_DURATION_OPTIONS], [20, 35, 45, 60]);
assert.deepEqual(
  MOVEMENT_RESTRICTION_OPTIONS.map((r) => r.id),
  ["knee", "lower_back", "shoulder"]
);
let eqSel = toggleWeightEquipmentList(["dumbbell"], "barbell");
assert.deepEqual(eqSel, ["dumbbell", "barbell"]);
assert.equal(deriveTrainingLocation(eqSel), "gym");
eqSel = toggleWeightEquipmentList(eqSel, "dumbbell");
assert.deepEqual(eqSel, ["barbell"]);
assert.deepEqual(toggleWeightEquipmentList(eqSel, "barbell"), ["barbell"], "Must retain at least 1 equipment selection");
assert.equal(deriveTrainingLocation(["dumbbell", "bands"]), "home");

let rSel = toggleMovementRestrictionList([], "knee");
assert.deepEqual(rSel, ["knee"]);
rSel = toggleMovementRestrictionList(rSel, "knee");
assert.deepEqual(rSel, []);

// 5. Stage 1 S1-02 Weekly Calendar Strip States & Safe Set Load Reduction
assert.equal(
  deriveWeeklyCalendarDayState({ id: "s1", day_index: 1, day_label: "Day 1", is_rest_day: false, status: "completed" }, "s2"),
  "completed"
);
assert.equal(
  deriveWeeklyCalendarDayState({ id: "s2", day_index: 2, day_label: "Day 2", is_rest_day: false, status: "pending" }, "s2"),
  "today_planned"
);
assert.equal(
  deriveWeeklyCalendarDayState({ id: "s4", day_index: 4, day_label: "Day 4", is_rest_day: false, status: "pending" }, "s2"),
  "future_planned"
);
assert.equal(
  deriveWeeklyCalendarDayState({ id: "s3", day_index: 3, day_label: "Day 3", is_rest_day: true, status: "pending" }, "s2"),
  "rest"
);
assert.equal(
  deriveWeeklyCalendarDayState({ id: "s5", day_index: 5, day_label: "Day 5", is_rest_day: false, status: "skipped" }, "s2"),
  "missed"
);
assert.equal(computeReducedSetWeightKg(40), 34);
assert.equal(computeReducedSetWeightKg(0), 0);

// 6. Stage 2 S2-03 & S2-04 Localization (EN/HI) & Household Portion Multipliers
assert.deepEqual(LANGUAGE_OPTIONS.map((l) => l.id), ["en", "hi"]);
assert.equal(isSupportedLanguage("hi"), true);
assert.equal(isSupportedLanguage("fr"), false);
assert.equal(translateText("en", "tab_diet"), "DIET");
assert.equal(translateText("hi", "tab_diet"), "आहार");
assert.equal(translateText("en", "athlete_score_title"), "FitHub Athlete Score (90d)");
assert.equal(translateText("hi", "weekly_digest_title"), "साप्ताहिक प्रशिक्षण सारांश");
assert.deepEqual(
  HOUSEHOLD_PORTION_PRESETS.map((p) => p.multiplier),
  [0.5, 1.0, 1.5, 2.0]
);

// 7. Training UI Guidance Deduplication & Personal Record Lookup
const sampleGuidance = deduplicateSessionGuidance([
  {
    exercise_id: "ex-1",
    name: "Barbell Bench Press",
    how_to_perform: ["Set feet flat", "Controlled 2s eccentric and brace core."],
    common_mistakes: [{ mistake: "Flaring elbows", fix: "Tuck 45 degrees" }],
  },
  {
    exercise_id: "ex-2",
    name: "Incline Dumbbell Press",
    how_to_perform: ["Sit at 30 deg", "Controlled 2s eccentric and brace core."],
    common_mistakes: [{ mistake: "Arching neck", fix: "Keep head on bench" }],
  },
]);
assert.equal(sampleGuidance.sharedCues.length, 1);
assert.equal(sampleGuidance.perExerciseCue["ex-1"], undefined);
assert.equal(sampleGuidance.perExerciseCue["ex-2"], undefined);
assert.ok(sampleGuidance.perExerciseCorrection["ex-1"]?.includes("Flaring elbows"));
assert.equal(
  findPersonalRecordLabel("Barbell Bench Press", [
    { exercise_name: "Barbell Bench Press", best_weight_kg: 80, best_reps: 6 },
  ], "kg"),
  "PR 80 kg × 6"
);
assert.equal(
  findPersonalRecordLabel("Lat Pulldown", [{ exercise_name: "Barbell Bench Press", best_weight_kg: 80, best_reps: 6 }], "kg"),
  null
);

console.log("FitHub country, diet, Weight-Training-only, settings & Stage 1-2 checks passed!");
