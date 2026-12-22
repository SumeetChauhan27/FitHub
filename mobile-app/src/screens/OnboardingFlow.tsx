import React, { useEffect, useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import { COLORS, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { AppModalShell } from "../components/AppModalShell";
import { AnimatedProgressBar } from "../components/DesignSystem";
import { COUNTRIES, formatCountryDisplay } from "../data/countries";
import {
  DIET_OPTIONS,
  DIET_SAFETY_DISCLAIMER,
  buildDietStoredValue,
  extractCustomDietText,
  formatDietDisplay,
  isCustomDietValue,
} from "../data/diets";
import {
  DEFAULT_SESSION_DURATION_MIN,
  DEFAULT_WEIGHT_EQUIPMENT,
  DEFAULT_WORKOUT_DAYS_PER_WEEK,
  deriveTrainingLocation,
} from "../data/weightTrainingSettings";
import {
  TRAINING_CATEGORIES,
  derivePrimaryTrainingJourney,
  formatSelectedTrainingCount,
  mapLegacyJourneyToTrainingTypes,
  sanitizeTrainingCategorySelection,
  toggleTrainingCategorySelection,
} from "../data/trainingCategories";
import { SearchableSelectModal, SelectOptionItem } from "../components/SearchableSelectModal";
import { SocialAuthButtons, OAuthClientPayload } from "../components/SocialAuthButtons";
import { TrainingCategoryCard } from "../components/TrainingCategoryCard";
import {
  cmToFeetInchesExact,
  feetInchesToCm,
  formatHeightImperial,
  kgToLb,
  lbToKg,
  parseFiniteNumber,
  roundTo,
  validateHeightCm,
  validateWeightKg,
} from "../utils/units";
import {
  BodyTypeCode,
  DietTypeCode,
  EmailSignupPayload,
  FitnessLevelCode,
  GenderCode,
  OnboardingDraft,
  TrainingCategoryId,
} from "../types/fithub";

interface Props {
  mode: "new_user" | "existing_user_incomplete";
  initialDraft?: Partial<OnboardingDraft>;
  inviteRequired?: boolean;
  busy?: boolean;
  errorText?: string;
  onBackToLogin?: () => void;
  onCompleteNewUser: (payload: EmailSignupPayload) => Promise<void>;
  onCompleteExistingUser: (draft: OnboardingDraft) => Promise<void>;
  onOAuthNewUser?: (oauth: OAuthClientPayload, draft: OnboardingDraft, inviteCode?: string) => Promise<void>;
}

const WELCOME_SLIDES = [
  {
    badge: "AI + SPORTS SCIENCE",
    title: "AI tech + sports scientists, with you in mind",
    subtitle: "A personalized training and nutrition plan built around your body type, goals, and schedule.",
    accent: COLORS.primary,
  },
  {
    badge: "ADAPTIVE TRAINING",
    title: "Adapt your workout to your day",
    subtitle: "Only have 15 minutes today? Training quietly at home? Need fresh-muscle targeting? There's a workout for that.",
    accent: COLORS.emerald,
  },
  {
    badge: "ANYWHERE, ANY GEAR",
    title: "Use a full gym, home gear, or nothing at all",
    subtitle: "Strength, yoga, HIIT, and Indian & global nutrition tailored to where you train and what you eat.",
    accent: COLORS.sky,
  },
];

const BODY_TYPES: { id: BodyTypeCode; title: string; subtitle: string; detail: string }[] = [
  {
    id: "ectomorph",
    title: "Ectomorph",
    subtitle: "Lean build · Fast metabolism",
    detail: "Narrower shoulders/hips, tends to burn calories quickly; benefits from higher complex carbs & progressive strength.",
  },
  {
    id: "mesomorph",
    title: "Mesomorph",
    subtitle: "Medium / Athletic frame",
    detail: "Balanced muscle-to-bone proportions; responds steadily to balanced 30/40/30 macros and compound splits.",
  },
  {
    id: "endomorph",
    title: "Endomorph",
    subtitle: "Broader build · Stores energy easily",
    detail: "Wider torso/hip structure; thrives on higher protein, controlled glycemic carbs, and consistent conditioning.",
  },
];

const GOALS: { id: string; apiGoal: string; label: string; icon: string }[] = [
  { id: "improve_fitness", apiGoal: "general_fitness", label: "Improve fitness", icon: "⚡" },
  { id: "increase_endurance", apiGoal: "endurance", label: "Increase endurance", icon: "🏃" },
  { id: "relieve_stress", apiGoal: "flexibility", label: "Relieve stress & mobility", icon: "🧘" },
  { id: "eat_better", apiGoal: "recomposition", label: "Eat better & recomp", icon: "🥗" },
  { id: "build_muscle", apiGoal: "muscle_gain", label: "Build muscle", icon: "💪" },
  { id: "burn_fat", apiGoal: "fat_loss", label: "Burn fat", icon: "🔥" },
];

const MUSCLES = ["Arms", "Chest", "Glutes", "Core", "Back", "Quads", "Shoulders", "Hamstrings"];

const FITNESS_LEVELS: { level: FitnessLevelCode; caption: string; label: string }[] = [
  { level: "beginner", caption: "I'm just getting started or returning after a break", label: "Starter" },
  { level: "beginner", caption: "I take walks or move lightly once or twice a week", label: "Lightly active" },
  { level: "intermediate", caption: "I work out 2–4 times a week with steady energy", label: "Consistent" },
  { level: "advanced", caption: "I'm dedicated to fitness and train most days", label: "Really fit" },
];

const RELATIONSHIPS = [
  { id: "new", label: "I am new to fitness." },
  { id: "returning", label: "I need help getting back into a routine." },
  { id: "consistent", label: "I exercise often because it's good for me." },
  { id: "excellence", label: "I aim for excellence and advanced skills." },
];

const STORIES = [
  {
    title: "Built consistency from zero gear",
    quote: "Starting with 15-minute bodyweight sessions and simple home meals helped me stay consistent for 16 weeks.",
    author: "Rohith · 33 · Bengaluru",
  },
  {
    title: "Stronger & calmer every morning",
    quote: "Combining strength splits with 10-minute Surya flows fixed my desk stiffness and boosted my energy.",
    author: "Ananya · 29 · Pune",
  },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YEARS = Array.from({ length: 68 }, (_, i) => 2010 - i);

function computeAge(month: number, year: number): number {
  const now = new Date();
  let age = now.getFullYear() - year;
  if (now.getMonth() + 1 < month) age -= 1;
  return Math.max(13, Math.min(100, age));
}

export const OnboardingFlow: React.FC<Props> = ({
  mode,
  initialDraft,
  inviteRequired = false,
  busy = false,
  errorText = "",
  onBackToLogin,
  onCompleteNewUser,
  onCompleteExistingUser,
  onOAuthNewUser,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const topInset = Math.max(insets.top, 16) + 10;
  const bottomInset = Math.max(insets.bottom, 16) + 12;

  // Stage: welcome -> consent -> steps (1..11) -> designing -> journey -> reminders -> signup
  const [stage, setStage] = useState<
    "welcome" | "consent" | "steps" | "designing" | "journey" | "reminders" | "signup"
  >(mode === "existing_user_incomplete" ? "steps" : "welcome");
  const [slideIdx, setSlideIdx] = useState(0);
  const [step, setStep] = useState(1);
  const totalSteps = 11;

  const initialWeightKg = initialDraft?.weight_kg || 72;
  const initialHeightCm = initialDraft?.height_cm || 172;
  const initialImp = cmToFeetInchesExact(initialHeightCm);

  const [gender, setGender] = useState<GenderCode>(initialDraft?.gender || "male");
  const [bodyType, setBodyType] = useState<BodyTypeCode>(initialDraft?.body_type || "mesomorph");
  const [weightKg, setWeightKg] = useState<number>(initialWeightKg);
  const [weightUnit, setWeightUnit] = useState<"KG" | "LB">("KG");
  const [weightVal, setWeightVal] = useState(String(roundTo(initialWeightKg, 1)));
  const [heightCm, setHeightCm] = useState<number>(initialHeightCm);
  const [heightUnit, setHeightUnit] = useState<"CM" | "FT">("CM");
  const [heightCmInput, setHeightCmInput] = useState(String(roundTo(initialHeightCm, 1)));
  const [heightFtInput, setHeightFtInput] = useState(String(initialImp.feet));
  const [heightInInput, setHeightInInput] = useState(String(initialImp.inches));

  const [birthMonth, setBirthMonth] = useState<number>(initialDraft?.birth_month || 6);
  const [birthYear, setBirthYear] = useState<number>(initialDraft?.birth_year || 1998);
  const [dobPicker, setDobPicker] = useState<"month" | "year" | null>(null);

  const [selectedGoals, setSelectedGoals] = useState<string[]>(["build_muscle", "improve_fitness"]);
  const [focusMuscles, setFocusMuscles] = useState<string[]>(["Chest", "Arms", "Core"]);
  const [levelIdx, setLevelIdx] = useState<number>(1);
  const [equipment] = useState<string[]>(
    initialDraft?.available_equipment && initialDraft.available_equipment.length > 0
      ? initialDraft.available_equipment
      : DEFAULT_WEIGHT_EQUIPMENT
  );
  const [workoutDaysPerWeek] = useState<number>(
    initialDraft?.workout_days_per_week || DEFAULT_WORKOUT_DAYS_PER_WEEK
  );
  const [preferredDurationMin] = useState<number>(
    initialDraft?.preferred_duration_min || DEFAULT_SESSION_DURATION_MIN
  );
  const [movementRestrictions] = useState<string[]>(initialDraft?.movement_restrictions || []);
  const [relationship, setRelationship] = useState<string>("consistent");
  const [countryCode, setCountryCode] = useState<string>(initialDraft?.country_code || "IN");
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [dietPref, setDietPref] = useState<DietTypeCode>(
    isCustomDietValue(initialDraft?.diet_preference) ? "other" : initialDraft?.diet_preference || "veg"
  );
  const [customDietNote, setCustomDietNote] = useState<string>(extractCustomDietText(initialDraft?.diet_preference));
  const [dietPickerOpen, setDietPickerOpen] = useState(false);
  const [selectedTrainingTypes, setSelectedTrainingTypes] = useState<TrainingCategoryId[]>(
    initialDraft?.training_types && initialDraft.training_types.length > 0
      ? sanitizeTrainingCategorySelection(initialDraft.training_types)
      : initialDraft?.training_journey
      ? mapLegacyJourneyToTrainingTypes(null, initialDraft.training_journey)
      : []
  );
  const [consentPersonalization, setConsentPersonalization] = useState<boolean>(true);
  const [mlTrainingConsent, setMlTrainingConsent] = useState<boolean>(false);
  const [remindersEnabled, setRemindersEnabled] = useState<boolean>(false);

  const countryItems = useMemo<SelectOptionItem[]>(
    () =>
      COUNTRIES.map((c) => ({
        id: c.code,
        label: c.name,
        badge: c.code,
        searchText: `${c.code} ${c.alpha3} ${c.aliases.join(" ")}`,
      })),
    []
  );

  const dietItems = useMemo<SelectOptionItem[]>(
    () =>
      DIET_OPTIONS.map((d) => ({
        id: d.id,
        label: d.label,
        subtitle: d.description,
        groupLabel: d.groupLabel,
        searchText: (d.aliases || []).join(" "),
      })),
    []
  );

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (stage !== "designing") return;
    const timer = setTimeout(() => setStage("journey"), 1300);
    return () => clearTimeout(timer);
  }, [stage]);

  function parseCurrentWeightKg(): number | null {
    const parsed = parseFiniteNumber(weightVal);
    if (parsed === null) return null;
    const kg = weightUnit === "KG" ? parsed : lbToKg(parsed, 4);
    return roundTo(kg, 2);
  }

  function parseCurrentHeightCm(): number | null {
    if (heightUnit === "CM") {
      const parsed = parseFiniteNumber(heightCmInput);
      return parsed === null ? null : roundTo(parsed, 2);
    }
    const ft = parseFiniteNumber(heightFtInput);
    const inches = parseFiniteNumber(heightInInput);
    if (ft === null || inches === null || ft < 0 || inches < 0 || inches >= 12) {
      return null;
    }
    return feetInchesToCm(ft, inches);
  }

  function resolvedWeightKg(): number {
    return parseCurrentWeightKg() ?? weightKg;
  }

  function resolvedHeightCm(): number {
    return parseCurrentHeightCm() ?? heightCm;
  }

  function handleWeightTextChange(text: string) {
    setWeightVal(text);
    const parsed = parseFiniteNumber(text);
    if (parsed !== null && parsed > 0) {
      setWeightKg(weightUnit === "KG" ? roundTo(parsed, 4) : lbToKg(parsed, 6));
    }
  }

  function handleWeightUnitSwitch(nextUnit: "KG" | "LB") {
    if (nextUnit === weightUnit) return;
    const currentKg = parseCurrentWeightKg() ?? weightKg;
    setWeightKg(currentKg);
    setWeightVal(nextUnit === "LB" ? String(kgToLb(currentKg, 2)) : String(roundTo(currentKg, 1)));
    setWeightUnit(nextUnit);
  }

  function handleHeightCmChange(text: string) {
    setHeightCmInput(text);
    const parsed = parseFiniteNumber(text);
    if (parsed !== null && parsed > 0) {
      setHeightCm(roundTo(parsed, 2));
    }
  }

  function handleHeightImperialChange(nextFtText: string, nextInText: string) {
    setHeightFtInput(nextFtText);
    setHeightInInput(nextInText);
    const ft = parseFiniteNumber(nextFtText);
    const inches = parseFiniteNumber(nextInText);
    if (ft !== null && inches !== null && ft >= 0 && inches >= 0) {
      setHeightCm(feetInchesToCm(ft, inches));
    }
  }

  function handleHeightUnitSwitch(nextUnit: "CM" | "FT") {
    if (nextUnit === heightUnit) return;
    const currentCm = parseCurrentHeightCm() ?? heightCm;
    setHeightCm(currentCm);
    if (nextUnit === "FT") {
      const { feet, inches } = cmToFeetInchesExact(currentCm);
      setHeightFtInput(String(feet));
      setHeightInInput(String(inches));
    } else {
      setHeightCmInput(String(roundTo(currentCm, 1)));
    }
    setHeightUnit(nextUnit);
  }

  function buildDraft(remEnabled = remindersEnabled): OnboardingDraft {
    const primaryGoalObj = GOALS.find((g) => g.id === selectedGoals[0]) || GOALS[0];
    const eqList = equipment.length > 0 ? equipment : ["bodyweight"];
    const loc = deriveTrainingLocation(eqList);
    return {
      gender,
      body_type: bodyType,
      weight_kg: resolvedWeightKg(),
      height_cm: resolvedHeightCm(),
      birth_month: birthMonth,
      birth_year: birthYear,
      age: computeAge(birthMonth, birthYear),
      secondary_goals: selectedGoals,
      primary_goal: primaryGoalObj.apiGoal,
      focus_muscles: focusMuscles,
      fitness_level: FITNESS_LEVELS[levelIdx]?.level || "beginner",
      available_equipment: eqList,
      training_location: loc,
      movement_restrictions: movementRestrictions,
      workout_days_per_week: workoutDaysPerWeek,
      preferred_duration_min: preferredDurationMin,
      fitness_relationship: relationship,
      country_code: countryCode,
      diet_preference: buildDietStoredValue(dietPref, customDietNote),
      training_journey: derivePrimaryTrainingJourney(selectedTrainingTypes),
      training_types: sanitizeTrainingCategorySelection(selectedTrainingTypes),
      reminders_enabled: remEnabled,
      consent_personalization: consentPersonalization,
      ml_training_consent: mlTrainingConsent,
    };
  }

  function toggleGoal(id: string) {
    setSelectedGoals((prev) => {
      if (prev.includes(id)) return prev.length > 1 ? prev.filter((g) => g !== id) : prev;
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  function toggleMuscle(m: string) {
    setFocusMuscles((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  }

  function handleStepBack() {
    if (step > 1) {
      setStep((s) => s - 1);
      return;
    }
    if (mode === "new_user") setStage("consent");
  }

  function handleStepNext() {
    setLocalError("");
    if (step === 4) {
      const err = validateWeightKg(parseCurrentWeightKg());
      if (err) {
        setLocalError(err);
        return;
      }
    }
    if (step === 5) {
      if (heightUnit === "FT") {
        const ft = parseFiniteNumber(heightFtInput);
        const inches = parseFiniteNumber(heightInInput);
        if (ft === null || inches === null || ft < 0 || inches < 0 || inches >= 12) {
          setLocalError("Enter valid feet and inches (inches must be between 0 and 11.99).");
          return;
        }
      }
      const err = validateHeightCm(parseCurrentHeightCm());
      if (err) {
        setLocalError(err);
        return;
      }
    }
    if (step < totalSteps) {
      setStep((s) => s + 1);
    } else {
      setStage("designing");
    }
  }

  async function finishReminders(enable: boolean) {
    setRemindersEnabled(enable);
    const draft = buildDraft(enable);
    if (mode === "existing_user_incomplete") {
      await onCompleteExistingUser(draft);
    } else {
      setStage("signup");
    }
  }

  async function submitSignup() {
    setLocalError("");
    if (fullName.trim().length < 2) {
      setLocalError("Enter your name (at least 2 characters).");
      return;
    }
    if (email.trim().length < 3 || !email.includes("@")) {
      setLocalError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setLocalError("Password must be at least 6 characters.");
      return;
    }
    if (inviteRequired && !inviteCode.trim()) {
      setLocalError("Enter your private beta invitation code to create an account.");
      return;
    }
    await onCompleteNewUser({
      full_name: fullName.trim(),
      email: email.trim().toLowerCase(),
      password,
      invite_code: inviteCode.trim() ? inviteCode.trim().toUpperCase() : undefined,
      draft: buildDraft(),
    });
  }

  // -------------------------------------------------------------------------
  // 1. WELCOME CAROUSEL (3 SLIDES)
  // -------------------------------------------------------------------------
  if (stage === "welcome") {
    const slide = WELCOME_SLIDES[slideIdx];
    return (
      <View style={styles.root}>
        <View style={[styles.heroBox, { paddingTop: topInset }]}>
          <View style={styles.heroGraphic}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Svg width="100%" height={180} preserveAspectRatio="none" viewBox="0 0 360 180">
                <Defs>
                  <RadialGradient id="obWelcomeGlow" cx="76%" cy="22%" r="72%">
                    <Stop offset="0%" stopColor={slide.accent} stopOpacity="0.28" />
                    <Stop offset="100%" stopColor={COLORS.surface} stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="360" height="180" fill="url(#obWelcomeGlow)" />
              </Svg>
            </View>
            <Text style={styles.heroBrand}>FITHUB</Text>
            <Text style={styles.heroTag}>{slide.badge}</Text>
            <Svg width="100%" height={110} viewBox="0 0 360 110" preserveAspectRatio="none">
              <Polygon points="0,42 180,96 360,24 360,110 0,110" fill={COLORS.bg} />
              <Path d="M0 42 L180 96 L360 24" stroke={slide.accent} strokeWidth={5} fill="none" />
            </Svg>
          </View>
        </View>

        <View style={[styles.welcomeBody, { paddingBottom: bottomInset }]}>
          <View>
            <Text style={styles.heroTitle}>{slide.title}</Text>
            <Text style={styles.heroSub}>{slide.subtitle}</Text>
          </View>

          <View style={{ gap: 14 }}>
            <View style={styles.dotsRow}>
              {WELCOME_SLIDES.map((_, idx) => (
                <TouchableOpacity
                  key={idx}
                  onPress={() => setSlideIdx(idx)}
                  style={[styles.dot, idx === slideIdx && styles.dotActive]}
                />
              ))}
            </View>

            <TouchableOpacity
              style={styles.primaryPill}
              activeOpacity={0.85}
              onPress={() => {
                if (slideIdx < WELCOME_SLIDES.length - 1) setSlideIdx((i) => i + 1);
                else setStage("consent");
              }}
            >
              <Text style={styles.primaryPillText}>
                {slideIdx < WELCOME_SLIDES.length - 1 ? "Continue" : "Ready to start?"}
              </Text>
            </TouchableOpacity>

            {onBackToLogin && (
              <TouchableOpacity style={styles.outlinePill} activeOpacity={0.85} onPress={onBackToLogin}>
                <Text style={styles.outlinePillText}>I already have an account</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  }

  // -------------------------------------------------------------------------
  // 2. PRIVACY & PERSONALIZATION CONSENT
  // -------------------------------------------------------------------------
  if (stage === "consent") {
    return (
      <View style={[styles.root, { paddingTop: topInset, paddingBottom: bottomInset, paddingHorizontal: 20, justifyContent: "space-between" }]}>
        <View style={{ gap: 14, marginTop: 12 }}>
          <Text style={styles.stepTitle}>Help us personalize FitHub</Text>
          <View style={styles.card}>
            <Text style={styles.bodyCopy}>
              To calculate accurate calorie targets, muscle recovery, and workout adaptations, FitHub stores the fitness and nutrition profile you provide.
            </Text>
            <Text style={[styles.bodyCopy, { marginTop: 10 }]}>
              Gender and body type are set during onboarding and remain read-only afterward so baseline nutrition stays consistent. Body type does not lock or force your workouts.
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setMlTrainingConsent((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: mlTrainingConsent }}
            style={[styles.selectCard, mlTrainingConsent && styles.selectCardActive]}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 14 }}>
                Optional: Anonymized future research opt-in
              </Text>
              <Text style={styles.muted}>
                Off by default. Lets FitHub include de-identified workout completion trends when evaluating future recommendation upgrades.
              </Text>
            </View>
            <Text style={{ color: mlTrainingConsent ? COLORS.primary : COLORS.muted, fontWeight: "900" }}>
              {mlTrainingConsent ? "☑" : "☐"}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 12 }}>
          <TouchableOpacity
            style={styles.primaryPill}
            onPress={() => {
              setConsentPersonalization(true);
              setStage("steps");
              setStep(1);
            }}
          >
            <Text style={styles.primaryPillText}>Accept & Personalize</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.outlinePill}
            onPress={() => {
              setConsentPersonalization(false);
              setStage("steps");
              setStep(1);
            }}
          >
            <Text style={styles.outlinePillText}>Necessary Data Only</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // -------------------------------------------------------------------------
  // 3. AI PLAN DESIGNING ANIMATION
  // -------------------------------------------------------------------------
  if (stage === "designing") {
    return (
      <View style={[styles.root, { paddingTop: topInset + 16, paddingBottom: bottomInset, paddingHorizontal: 24, justifyContent: "space-between" }]}>
        <Text style={styles.stepTitle}>Your AI Coach is designing your plan...</Text>

        <View style={styles.card}>
          <Text style={[styles.muted, { marginBottom: 8 }]}>Projected consistency & fitness curve</Text>
          <Svg width="100%" height={180} viewBox="0 0 300 170">
            <Path d="M30 20 L30 140 L280 140" stroke={COLORS.border} strokeWidth={2} fill="none" />
            <Path d="M30 105 L280 105" stroke={COLORS.border} strokeWidth={1} />
            <Path d="M30 70 L280 70" stroke={COLORS.border} strokeWidth={1} />
            <Path d="M30 35 L280 35" stroke={COLORS.border} strokeWidth={1} />
            <Path
              d="M32 132 C85 124, 105 95, 140 112 C180 130, 220 98, 265 110"
              stroke={COLORS.border}
              strokeWidth={3}
              fill="none"
            />
            <Path
              d="M32 132 C78 118, 100 68, 155 62 C205 56, 228 36, 270 28"
              stroke={COLORS.primary}
              strokeWidth={4}
              fill="none"
            />
            <Circle cx="270" cy="28" r="5" fill={COLORS.emerald} />
          </Svg>
          <Text style={[styles.muted, { textAlign: "center" }]}>
            Calibrating {bodyType.toUpperCase()} macros · {resolvedWeightKg()} kg · {resolvedHeightCm()} cm
          </Text>
        </View>

        <TouchableOpacity style={styles.primaryPill} onPress={() => setStage("journey")}>
          <Text style={styles.primaryPillText}>View Recommended Journey →</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // -------------------------------------------------------------------------
  // 4. UNIFIED TRAINING TYPE SELECTION (6 CATEGORIES, MULTI-SELECT)
  // -------------------------------------------------------------------------
  if (stage === "journey") {
    const categoryCardWidth =
      windowWidth >= 960 ? "31.8%" : windowWidth >= 600 ? "48.2%" : "100%";

    return (
      <View style={[styles.root, { paddingTop: topInset, paddingBottom: bottomInset }]}>
        <View style={[styles.stepHeader, { paddingHorizontal: 20 }]}>
          <TouchableOpacity
            onPress={() => {
              setStep(totalSteps);
              setStage("steps");
            }}
            accessibilityRole="button"
            accessibilityLabel="Back to previous step"
            style={styles.backCircle}
          >
            <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "700" }}>‹</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>Choose Your Journey</Text>
            <Text style={styles.muted}>
              Weight Training is enabled in this release ({FITNESS_LEVELS[levelIdx]?.level} level); other modalities are coming soon.
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 18, gap: 12 }}>
          <View style={styles.infoBox}>
            <Text style={styles.infoText} accessibilityLiveRegion="polite">
              {formatSelectedTrainingCount(selectedTrainingTypes)} — builds a coherent day-by-day Weight Training split.
            </Text>
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "space-between" }}>
            {TRAINING_CATEGORIES.map((cat) => (
              <TrainingCategoryCard
                key={cat.id}
                category={cat}
                selected={selectedTrainingTypes.includes(cat.id)}
                cardWidth={categoryCardWidth}
                onToggle={(id) => setSelectedTrainingTypes((prev) => toggleTrainingCategorySelection(prev, id))}
              />
            ))}
          </View>
        </ScrollView>

        <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
          <TouchableOpacity
            style={[
              styles.primaryPill,
              selectedTrainingTypes.length === 0 && { opacity: 0.45 },
            ]}
            disabled={selectedTrainingTypes.length === 0}
            accessibilityState={{ disabled: selectedTrainingTypes.length === 0 }}
            onPress={() => setStage("reminders")}
          >
            <Text style={styles.primaryPillText}>Continue</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // -------------------------------------------------------------------------
  // 5. TRAINING REMINDERS OPT-IN
  // -------------------------------------------------------------------------
  if (stage === "reminders") {
    return (
      <View style={[styles.root, { paddingTop: topInset, paddingBottom: bottomInset, paddingHorizontal: 20, justifyContent: "space-between" }]}>
        <View style={{ gap: 14, marginTop: 8 }}>
          <TouchableOpacity
            onPress={() => setStage("journey")}
            accessibilityRole="button"
            accessibilityLabel="Back to training type selection"
            style={styles.backCircle}
          >
            <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "700" }}>‹</Text>
          </TouchableOpacity>
          <View style={[styles.card, { gap: 6 }]}>
            <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 15 }}>Own your workout!</Text>
            <Text style={styles.bodyCopy}>
              If you can't go 100% on a busy day, switch to 15-Min Express or Gentle Recovery inside the Train tab.
            </Text>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <Text style={{ color: COLORS.primary, fontWeight: "800", fontSize: 12, letterSpacing: 1 }}>STAY IN THE LOOP</Text>
          <Text style={styles.stepTitle}>Training reminders and habit nudges</Text>
          <Text style={styles.bodyCopy}>
            Opt in to daily workout and hydration reminders. You can turn this off anytime in your Profile.
          </Text>
        </View>

        <View style={{ gap: 12 }}>
          {!!errorText && <Text style={{ color: COLORS.rose, fontSize: 13 }}>{errorText}</Text>}
          <TouchableOpacity style={styles.outlinePill} disabled={busy} onPress={() => finishReminders(false)}>
            <Text style={styles.outlinePillText}>Not now</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryPill} disabled={busy} onPress={() => finishReminders(true)}>
            <Text style={styles.primaryPillText}>{busy ? "Saving..." : "Turn on reminders"}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // -------------------------------------------------------------------------
  // 6. ALMOST THERE — CREATE ACCOUNT
  // -------------------------------------------------------------------------
  if (stage === "signup") {
    return (
      <View style={styles.root}>
        <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingBottom: bottomInset + 20, paddingHorizontal: 20, gap: 14 }}>
          <Text style={[styles.stepTitle, { textAlign: "center" }]}>You're almost there, Athlete</Text>
          <Text style={[styles.muted, { textAlign: "center", fontSize: 14 }]}>
            Create an account to save your personalized plan and lock your baseline profile.
          </Text>

          <View style={styles.infoBox}>
            <Text style={{ color: COLORS.text, fontSize: 12 }}>
              Set during onboarding: {gender.toUpperCase()} · {bodyType.toUpperCase()}{"\n"}
              Editable later: Height ({roundTo(resolvedHeightCm(), 1)} cm / {formatHeightImperial(resolvedHeightCm())}), Age ({computeAge(birthMonth, birthYear)}), Weight ({roundTo(resolvedWeightKg(), 1)} kg)
            </Text>
          </View>

          {(!!localError || !!errorText) && (
            <Text style={{ color: COLORS.rose, fontSize: 13 }}>{localError || errorText}</Text>
          )}

          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="Full Name"
            placeholderTextColor={COLORS.muted}
            style={styles.textInput}
          />
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="Email address"
            placeholderTextColor={COLORS.muted}
            style={styles.textInput}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Password (min 6 characters)"
            placeholderTextColor={COLORS.muted}
            style={styles.textInput}
          />
          <TextInput
            value={inviteCode}
            onChangeText={setInviteCode}
            autoCapitalize="characters"
            placeholder={
              inviteRequired
                ? "Private Beta Invite Code (required, e.g. FH-XXXX-XXXX-XXXX)"
                : "Beta Invite Code (required if private testing is active)"
            }
            placeholderTextColor={COLORS.muted}
            style={styles.textInput}
          />

          <TouchableOpacity style={[styles.primaryPill, { opacity: busy ? 0.6 : 1 }]} disabled={busy} onPress={submitSignup}>
            <Text style={styles.primaryPillText}>{busy ? "Creating account..." : "Continue with email"}</Text>
          </TouchableOpacity>

          {onOAuthNewUser && (
            <SocialAuthButtons
              busy={busy}
              modeLabel="Continue"
              onStatusMessage={(msg) => setLocalError(msg)}
              onSubmitOAuth={async (oauthPayload) => {
                setLocalError("");
                if (inviteRequired && !inviteCode.trim()) {
                  setLocalError("Enter your private beta invitation code before continuing.");
                  return;
                }
                await onOAuthNewUser(
                  oauthPayload,
                  buildDraft(),
                  inviteCode.trim() ? inviteCode.trim().toUpperCase() : undefined
                );
              }}
            />
          )}

          {onBackToLogin && (
            <TouchableOpacity onPress={onBackToLogin} style={{ alignItems: "center", paddingVertical: 10 }}>
              <Text style={styles.muted}>
                Already have an account? <Text style={{ color: COLORS.primary, fontWeight: "800" }}>Log in</Text>
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
    );
  }

  // -------------------------------------------------------------------------
  // 7. GUIDED ONBOARDING STEPS (1/12 .. 12/12)
  // -------------------------------------------------------------------------
  const progressPct = Math.round((step / totalSteps) * 100);

  return (
    <View style={styles.root}>
      {/* Top Progress Header */}
      <View style={[styles.stepHeader, { paddingTop: topInset }]}>
        <TouchableOpacity
          onPress={handleStepBack}
          hitSlop={TOUCH.a11yHitSlop}
          accessibilityRole="button"
          accessibilityLabel="Previous step"
          disabled={step === 1 && mode === "existing_user_incomplete"}
          style={[styles.backCircle, step === 1 && mode === "existing_user_incomplete" && { opacity: 0.3 }]}
        >
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "800" }}>‹</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <AnimatedProgressBar
            valuePct={progressPct}
            color={COLORS.primary}
            trackColor={COLORS.surface}
            height={6}
            label={`Onboarding step ${step} of ${totalSteps}`}
          />
        </View>
        <Text style={[styles.stepCount, TYPOGRAPHY.numericStat]}>{step}/{totalSteps}</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 14 }}>
        {!!localError && (
          <Text accessibilityLiveRegion="polite" style={{ color: COLORS.rose, fontSize: 13 }}>
            {localError}
          </Text>
        )}

        {step === 1 && (
          <View style={{ gap: 16 }}>
            <Text style={styles.stepTitle}>Nice to meet you, Athlete!</Text>
            <Text style={styles.bodyCopy}>
              Help your AI Coach create the best training & nutrition plan by answering a few quick questions.
            </Text>
            <Text style={styles.muted}>⏱ ~3 mins</Text>
            <View style={{ gap: 16, marginTop: 8 }}>
              {[
                { num: "STEP 1", title: "Your permanent baseline & personal goals" },
                { num: "STEP 2", title: "Your training & Indian/global diet preferences" },
                { num: "STEP 3", title: "Your personalized FitHub plan" },
              ].map((item) => (
                <View key={item.num} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  <View style={styles.roadmapIcon}>
                    <Text style={{ color: COLORS.primary, fontWeight: "800", fontSize: 12 }}>{item.num.slice(-1)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: COLORS.muted, fontSize: 11, fontWeight: "700" }}>{item.num}</Text>
                    <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: "700" }}>{item.title}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {step === 2 && (
          <View style={{ gap: 12 }}>
            <Text style={styles.stepTitle}>Which describes you best?</Text>
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                Set during onboarding — calibrates BMR, calorie floors, and recovery guidance.
              </Text>
            </View>
            {(
              [
                ["female", "♀", "Female"],
                ["male", "♂", "Male"],
                ["non_binary", "⚧", "Non-binary"],
                ["prefer_not_to_say", "•", "Prefer not to say"],
              ] as [GenderCode, string, string][]
            ).map(([id, symbol, label]) => {
              const active = gender === id;
              return (
                <TouchableOpacity key={id} onPress={() => setGender(id)} style={[styles.selectCard, active && styles.selectCardActive]}>
                  <Text style={{ color: active ? COLORS.primary : COLORS.muted, fontSize: 22, width: 32, textAlign: "center" }}>{symbol}</Text>
                  <Text style={styles.selectCardText}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {step === 3 && (
          <View style={{ gap: 12 }}>
            <Text style={styles.stepTitle}>What is your body type?</Text>
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                Set during onboarding — calibrates your metabolic macro split (Ecto / Meso / Endo).
              </Text>
            </View>
            {BODY_TYPES.map((bt) => {
              const active = bodyType === bt.id;
              return (
                <TouchableOpacity key={bt.id} onPress={() => setBodyType(bt.id)} style={[styles.bodyTypeCard, active && styles.selectCardActive]}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <Svg width={38} height={44} viewBox="0 0 38 44">
                      <Circle cx="19" cy="7" r="5" fill={active ? COLORS.primary : COLORS.muted} />
                      {bt.id === "ectomorph" && <Rect x="13" y="14" width="12" height="24" rx="5" fill={active ? COLORS.primary : "#64748B"} />}
                      {bt.id === "mesomorph" && <Polygon points="8,14 30,14 25,38 13,38" fill={active ? COLORS.primary : "#64748B"} />}
                      {bt.id === "endomorph" && <Rect x="8" y="14" width="22" height="24" rx="10" fill={active ? COLORS.primary : "#64748B"} />}
                    </Svg>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: "800" }}>{bt.title}</Text>
                      <Text style={{ color: active ? COLORS.primary : COLORS.emerald, fontSize: 12, fontWeight: "700" }}>{bt.subtitle}</Text>
                    </View>
                  </View>
                  <Text style={[styles.muted, { marginTop: 8, lineHeight: 18 }]}>{bt.detail}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {step === 4 && (
          <View style={{ gap: 14 }}>
            <Text style={styles.muted}>You won't sweat it alone!</Text>
            <Text style={styles.stepTitle}>What is your current weight?</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12 }}>
              <TextInput
                value={weightVal}
                onChangeText={handleWeightTextChange}
                keyboardType="numeric"
                style={styles.numericHighlightInput}
              />
              <View style={styles.unitToggle}>
                {(["KG", "LB"] as const).map((u) => (
                  <TouchableOpacity
                    key={u}
                    onPress={() => handleWeightUnitSwitch(u)}
                    style={[styles.unitBtn, weightUnit === u && styles.unitBtnActive]}
                  >
                    <Text style={{ color: weightUnit === u ? "#FFF" : COLORS.muted, fontWeight: "800" }}>{u}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <Text style={styles.muted}>
              Equivalent: {roundTo(resolvedWeightKg(), 1)} kg · {kgToLb(resolvedWeightKg(), 2)} lb (editable anytime)
            </Text>
          </View>
        )}

        {step === 5 && (
          <View style={{ gap: 14 }}>
            <Text style={styles.muted}>Time to push your limits</Text>
            <Text style={styles.stepTitle}>What is your height?</Text>
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>Used for BMI & BMR estimates (can be corrected later in Profile with confirmation).</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 }}>
              {heightUnit === "CM" ? (
                <TextInput
                  value={heightCmInput}
                  onChangeText={handleHeightCmChange}
                  keyboardType="numeric"
                  style={styles.numericHighlightInput}
                />
              ) : (
                <View style={{ flex: 1, flexDirection: "row", gap: 8 }}>
                  <TextInput
                    value={heightFtInput}
                    onChangeText={(txt) => handleHeightImperialChange(txt, heightInInput)}
                    keyboardType="numeric"
                    placeholder="ft"
                    placeholderTextColor={COLORS.muted}
                    style={styles.numericHighlightInput}
                  />
                  <TextInput
                    value={heightInInput}
                    onChangeText={(txt) => handleHeightImperialChange(heightFtInput, txt)}
                    keyboardType="numeric"
                    placeholder="in"
                    placeholderTextColor={COLORS.muted}
                    style={styles.numericHighlightInput}
                  />
                </View>
              )}
              <View style={styles.unitToggle}>
                {(["CM", "FT"] as const).map((u) => (
                  <TouchableOpacity
                    key={u}
                    onPress={() => handleHeightUnitSwitch(u)}
                    style={[styles.unitBtn, heightUnit === u && styles.unitBtnActive]}
                  >
                    <Text style={{ color: heightUnit === u ? "#FFF" : COLORS.muted, fontWeight: "800" }}>{u}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <Text style={styles.muted}>
              Equivalent: {roundTo(resolvedHeightCm(), 1)} cm · {formatHeightImperial(resolvedHeightCm())}
            </Text>
          </View>
        )}

        {step === 6 && (
          <View style={{ gap: 14 }}>
            <Text style={styles.muted}>Your AI Coach has your back</Text>
            <Text style={styles.stepTitle}>What is your date of birth?</Text>
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                📅 Used to calibrate your age-based BMR and recovery. Age can be edited later in Profile if needed.
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 12, marginTop: 8 }}>
              <TouchableOpacity style={styles.pickerBtn} onPress={() => setDobPicker("month")}>
                <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 15 }}>{MONTHS[birthMonth - 1]}</Text>
                <Text style={styles.muted}>▾</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pickerBtn} onPress={() => setDobPicker("year")}>
                <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 15 }}>{birthYear}</Text>
                <Text style={styles.muted}>▾</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ color: COLORS.emerald, fontWeight: "700", fontSize: 13 }}>
              Calculated age: {computeAge(birthMonth, birthYear)} years
            </Text>
          </View>
        )}

        {step === 7 && (
          <View style={{ gap: 14 }}>
            <Text style={styles.stepTitle}>Stories from FitHub Athletes</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              {STORIES.map((s) => (
                <View key={s.author} style={styles.storyCard}>
                  <Text style={{ color: COLORS.text, fontSize: 17, fontWeight: "800" }}>{s.title}</Text>
                  <Text style={[styles.bodyCopy, { marginTop: 8 }]}>"{s.quote}"</Text>
                  <Text style={[styles.muted, { marginTop: 14 }]}>{s.author}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {step === 8 && (
          <View style={{ gap: 10 }}>
            <Text style={styles.stepTitle}>What are your main goals?</Text>
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>🚀 Select up to three options for the next 12 weeks.</Text>
            </View>
            {GOALS.map((g) => {
              const active = selectedGoals.includes(g.id);
              return (
                <TouchableOpacity key={g.id} onPress={() => toggleGoal(g.id)} style={[styles.selectCard, active && styles.selectCardActive]}>
                  <Text style={{ fontSize: 20, width: 32, textAlign: "center" }}>{g.icon}</Text>
                  <Text style={styles.selectCardText}>{g.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {step === 9 && (
          <View style={{ gap: 12 }}>
            <Text style={styles.muted}>Let's grow your gains!</Text>
            <Text style={styles.stepTitle}>What muscles do you want to focus on?</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {MUSCLES.map((m) => {
                const active = focusMuscles.includes(m);
                return (
                  <TouchableOpacity key={m} onPress={() => toggleMuscle(m)} style={[styles.muscleTile, active && styles.selectCardActive]}>
                    <Text style={{ color: active ? COLORS.primary : COLORS.text, fontWeight: "800", fontSize: 15 }}>{m}</Text>
                    <Text style={[styles.muted, { marginTop: 4 }]}>{active ? "Selected ✓" : "Tap to focus"}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {step === 10 && (
          <View style={{ gap: 16 }}>
            <Text style={styles.stepTitle}>What is your fitness level?</Text>
            <Text style={styles.muted}>Select the option that most closely matches you.</Text>
            <View style={[styles.card, { alignItems: "center", gap: 16, paddingVertical: 22 }]}>
              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: "700", textAlign: "center" }}>
                {FITNESS_LEVELS[levelIdx].caption}
              </Text>
              <View style={{ flexDirection: "row", gap: 8, width: "100%" }}>
                {FITNESS_LEVELS.map((fl, idx) => (
                  <TouchableOpacity
                    key={fl.label}
                    onPress={() => setLevelIdx(idx)}
                    style={[
                      styles.levelSegment,
                      idx <= levelIdx && { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
                    ]}
                  >
                    <Text style={{ color: idx <= levelIdx ? "#FFF" : COLORS.muted, fontSize: 11, fontWeight: "800" }}>
                      {fl.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", width: "100%" }}>
                <Text style={styles.muted}>Not fit at all</Text>
                <Text style={styles.muted}>Really fit</Text>
              </View>
            </View>
          </View>
        )}

        {step === 11 && (
          <View style={{ gap: 12 }}>
            <Text style={styles.stepTitle}>Your training style & nutrition</Text>
            {RELATIONSHIPS.map((r) => {
              const active = relationship === r.id;
              return (
                <TouchableOpacity key={r.id} onPress={() => setRelationship(r.id)} style={[styles.selectCard, active && styles.selectCardActive]}>
                  <Text style={styles.selectCardText}>{r.label}</Text>
                </TouchableOpacity>
              );
            })}

            <View style={{ gap: 6, marginTop: 6 }}>
              <Text style={styles.muted}>Country / Region</Text>
              <TouchableOpacity
                onPress={() => setCountryPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Region selector, selected ${formatCountryDisplay(countryCode)}`}
                style={styles.pickerBtn}
              >
                <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 14, flex: 1 }} numberOfLines={1}>
                  {formatCountryDisplay(countryCode)}
                </Text>
                <Text style={styles.muted}>Search ▾</Text>
              </TouchableOpacity>
            </View>

            <View style={{ gap: 6, marginTop: 4 }}>
              <Text style={styles.muted}>Diet Preference</Text>
              <TouchableOpacity
                onPress={() => setDietPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Diet preference selector, selected ${formatDietDisplay(buildDietStoredValue(dietPref, customDietNote))}`}
                style={styles.pickerBtn}
              >
                <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 14, flex: 1 }} numberOfLines={1}>
                  {formatDietDisplay(buildDietStoredValue(dietPref, customDietNote))}
                </Text>
                <Text style={styles.muted}>Select ▾</Text>
              </TouchableOpacity>

              {dietPref === "other" && (
                <View style={{ gap: 6, marginTop: 4 }}>
                  <TextInput
                    value={customDietNote}
                    onChangeText={setCustomDietNote}
                    placeholder="Enter your custom dietary pattern (optional)"
                    placeholderTextColor={COLORS.muted}
                    maxLength={56}
                    style={styles.textInput}
                  />
                  <Text style={styles.muted}>
                    Saved on your profile; custom meal filtering uses balanced base templates until recipe-level custom rules are added.
                  </Text>
                </View>
              )}

              <Text style={styles.muted}>{DIET_SAFETY_DISCLAIMER}</Text>
            </View>
          </View>
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: 20, paddingBottom: bottomInset, paddingTop: 8 }}>
        <TouchableOpacity style={styles.primaryPill} activeOpacity={0.85} onPress={handleStepNext}>
          <Text style={styles.primaryPillText}>{step === 1 ? "Start setup →" : "Next →"}</Text>
        </TouchableOpacity>
      </View>

      {/* Searchable ISO Country Modal (250 countries) */}
      <SearchableSelectModal
        visible={countryPickerOpen}
        title="Select Country / Region"
        searchPlaceholder="Search country name or ISO code (e.g. India, US, Japan)..."
        items={countryItems}
        selectedId={countryCode}
        emptyMessage="No matching country found. Try a country name or 2-letter ISO code."
        onSelect={(item) => {
          setCountryCode(item.id);
          setCountryPickerOpen(false);
        }}
        onClose={() => setCountryPickerOpen(false)}
      />

      {/* Searchable Organized Diet Dropdown Modal */}
      <SearchableSelectModal
        visible={dietPickerOpen}
        title="Select Diet Preference"
        searchPlaceholder="Search diet (e.g. Vegetarian, Keto, Halal, Custom)..."
        items={dietItems}
        selectedId={dietPref}
        helperBanner={DIET_SAFETY_DISCLAIMER}
        emptyMessage="No matching diet type. Choose Other / Custom to specify your own."
        onSelect={(item) => {
          setDietPref(item.id);
          if (item.id !== "other") {
            setCustomDietNote("");
          }
          setDietPickerOpen(false);
        }}
        onClose={() => setDietPickerOpen(false)}
      />

      {/* DOB Month / Year Modal */}
      <AppModalShell
        visible={dobPicker !== null}
        variant="sheet"
        kicker="DATE OF BIRTH"
        title={`Select Birth ${dobPicker === "month" ? "Month" : "Year"}`}
        subtitle="Used once to personalize baseline metabolic & recovery ranges."
        accentColor={COLORS.primary}
        maxHeightPct="70%"
        onClose={() => setDobPicker(null)}
      >
        <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
          {dobPicker === "month"
            ? MONTHS.map((mName, idx) => {
                const active = birthMonth === idx + 1;
                return (
                  <TouchableOpacity
                    key={mName}
                    onPress={() => {
                      setBirthMonth(idx + 1);
                      setDobPicker(null);
                    }}
                    style={[styles.pickerRow, active && styles.selectCardActive]}
                  >
                    <Text style={{ color: COLORS.text, fontWeight: "700", flex: 1 }}>{mName}</Text>
                    {active && <Text style={{ color: COLORS.primary, fontWeight: "800" }}>✓</Text>}
                  </TouchableOpacity>
                );
              })
            : YEARS.map((yr) => {
                const active = birthYear === yr;
                return (
                  <TouchableOpacity
                    key={yr}
                    onPress={() => {
                      setBirthYear(yr);
                      setDobPicker(null);
                    }}
                    style={[styles.pickerRow, active && styles.selectCardActive]}
                  >
                    <Text style={{ color: COLORS.text, fontWeight: "700", flex: 1 }}>{yr}</Text>
                    {active && <Text style={{ color: COLORS.primary, fontWeight: "800" }}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
        </ScrollView>
      </AppModalShell>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  heroBox: { backgroundColor: COLORS.surface },
  heroGraphic: { paddingHorizontal: 22, paddingTop: 18, justifyContent: "flex-end" },
  heroBrand: { color: COLORS.primary, fontSize: 15, fontWeight: "900", letterSpacing: 2 },
  heroTag: { color: COLORS.text, fontSize: 12, fontWeight: "700", opacity: 0.75, marginTop: 4, marginBottom: 18 },
  welcomeBody: { flex: 1, paddingHorizontal: 22, paddingTop: 22, justifyContent: "space-between" },
  heroTitle: { color: COLORS.text, fontSize: 28, fontWeight: "800", lineHeight: 34 },
  heroSub: { color: COLORS.muted, fontSize: 15, lineHeight: 22, marginTop: 12 },
  dotsRow: { flexDirection: "row", justifyContent: "center", gap: 8, marginBottom: 4 },
  dot: { width: 22, height: 4, borderRadius: 2, backgroundColor: COLORS.border },
  dotActive: { backgroundColor: COLORS.primary },
  primaryPill: { backgroundColor: COLORS.primary, borderRadius: 999, minHeight: 52, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  primaryPillText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  outlinePill: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 999, minHeight: 50, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  outlinePillText: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  disabledSocialBtn: { borderRadius: 999, minHeight: 48, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  stepHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingBottom: 10, gap: 12 },
  backCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: COLORS.border },
  progressTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.surface, overflow: "hidden" },
  progressFill: { height: 6, backgroundColor: COLORS.primary, borderRadius: 3 },
  stepCount: { color: COLORS.text, fontWeight: "700", fontSize: 13 },
  stepTitle: { color: COLORS.text, fontSize: 24, fontWeight: "800", lineHeight: 30 },
  bodyCopy: { color: COLORS.muted, fontSize: 14, lineHeight: 20 },
  muted: { color: COLORS.muted, fontSize: 12 },
  card: { backgroundColor: COLORS.glassSurface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.glassBorder },
  infoBox: { backgroundColor: COLORS.primarySoft, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: COLORS.heroBorder },
  infoText: { color: COLORS.text, fontSize: 13, lineHeight: 19 },
  roadmapIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: COLORS.glassSurface, borderWidth: 1, borderColor: COLORS.glassBorder, alignItems: "center", justifyContent: "center" },
  selectCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: COLORS.glassSurface, borderRadius: 14, padding: 16, minHeight: 62, borderWidth: 1.5, borderColor: COLORS.glassBorder },
  selectCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  selectCardText: { color: COLORS.text, fontSize: 16, fontWeight: "700", flex: 1 },
  bodyTypeCard: { backgroundColor: COLORS.glassSurface, borderRadius: 14, padding: 16, borderWidth: 1.5, borderColor: COLORS.glassBorder },
  numericHighlightInput: { flex: 1, minHeight: 56, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.primary, backgroundColor: COLORS.surface, color: COLORS.text, fontSize: 22, fontWeight: "800", textAlign: "center", paddingHorizontal: 14, fontVariant: ["tabular-nums"] },
  unitToggle: { flexDirection: "row", borderRadius: 10, overflow: "hidden", borderWidth: 1, borderColor: COLORS.border },
  unitBtn: { paddingHorizontal: 14, paddingVertical: 14, backgroundColor: COLORS.surface },
  unitBtnActive: { backgroundColor: COLORS.primary },
  pickerBtn: { flex: 1, minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: COLORS.glassSurface, borderWidth: 1, borderColor: COLORS.glassBorder, borderRadius: 14, paddingHorizontal: 16 },
  storyCard: { width: 280, backgroundColor: COLORS.glassSurface, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: COLORS.glassBorder },
  muscleTile: { width: "48%", backgroundColor: COLORS.glassSurface, borderRadius: 12, padding: 16, borderWidth: 1.5, borderColor: COLORS.glassBorder },
  levelSegment: { flex: 1, minHeight: 42, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  miniChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: COLORS.glassSurface, borderWidth: 1, borderColor: COLORS.glassBorder },
  miniChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  journeyCard: { width: 300, backgroundColor: COLORS.glassSurface, borderRadius: 18, padding: 18, borderWidth: 2, borderColor: COLORS.glassBorder },
  journeyCardActive: { borderColor: COLORS.primary },
  journeyBanner: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 14 },
  tagChip: { backgroundColor: COLORS.surface, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5, borderWidth: 1, borderColor: COLORS.border },
  showMoreBtn: { alignSelf: "center", marginTop: 14, borderRadius: 999, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 18, paddingVertical: 8 },
  textInput: { minHeight: 50, backgroundColor: COLORS.surface, borderRadius: 12, paddingHorizontal: 14, color: COLORS.text, borderWidth: 1, borderColor: COLORS.glassBorder, fontSize: 15 },
  pickerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, paddingHorizontal: 14, borderRadius: 12, marginBottom: 6, backgroundColor: COLORS.glassSurface, borderWidth: 1, borderColor: COLORS.glassBorder },
});
