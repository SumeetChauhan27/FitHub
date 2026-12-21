import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "../theme/tokens";
import { ApiError, apiRequest, getStoredToken, setStoredToken } from "../services/api";
import {
  AppLanguage,
  APP_LANGUAGE_STORAGE_KEY,
  HOUSEHOLD_PORTION_PRESETS,
  isSupportedLanguage,
  LANGUAGE_OPTIONS,
  translateText,
} from "../data/i18n";
import { MuscleRecoverySvg } from "../components/MuscleRecoverySvg";
import { CalorieMacroRingSvg } from "../components/CalorieMacroRingSvg";
import { SearchableSelectModal, SelectOptionItem } from "../components/SearchableSelectModal";
import { SocialAuthButtons, OAuthClientPayload } from "../components/SocialAuthButtons";
import { TrainingCategoryCard } from "../components/TrainingCategoryCard";
import {
  WeightTrainingSettingsModal,
  WeightTrainingSettingsValues,
} from "../components/WeightTrainingSettingsModal";
import { WeeklyCalendarStrip } from "../components/WeeklyCalendarStrip";
import { ActiveWorkoutModal } from "../components/ActiveWorkoutModal";
import { AthleteScoreCard } from "../components/AthleteScoreCard";
import { OnboardingFlow } from "./OnboardingFlow";
import {
  DEFAULT_SESSION_DURATION_MIN,
  DEFAULT_WEIGHT_EQUIPMENT,
  formatWeightEquipmentSummary,
} from "../data/weightTrainingSettings";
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
  TRAINING_CATEGORIES,
  derivePrimaryTrainingJourney,
  formatSelectedTrainingCount,
  mapLegacyJourneyToTrainingTypes,
  sanitizeTrainingCategorySelection,
  toggleTrainingCategorySelection,
} from "../data/trainingCategories";
import {
  DietTypeCode,
  EmailSignupPayload,
  FitnessLevelCode,
  OnboardingDraft,
  TrainingCategoryId,
} from "../types/fithub";
import {
  cmToFeetInchesDisplay,
  feetInchesToCm,
  formatHeightImperial,
  kgToLb,
  lbToKg,
  parseFiniteNumber,
  roundTo,
  validateAge,
  validateHeightCm,
  validateWeightKg,
} from "../utils/units";
import {
  isValidHHMM,
  NotificationPrefsState,
  resolveNotificationDeepLink,
} from "../utils/notificationLogic";
import {
  getOsNotificationPermissionState,
  requestOsNotificationPermission,
  subscribeNotificationDeepLinks,
  syncLocalWorkoutReminderSchedule,
} from "../services/notifications";

type TabId = "today" | "train" | "diet" | "coach" | "profile";
type TrainSec = "heavy_weight" | "yoga" | "cardio_hiit" | "bodyweight_mobility";
type AdaptMode = "standard" | "express_15m" | "no_equipment" | "low_energy";
type AuthState = "loading" | "unauthenticated" | "onboarding" | "authenticated";
type UnauthView = "onboarding" | "login";

export const FitHubApp: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const topInset = Math.max(insets.top, 16) + 10;
  const bottomInset = Math.max(insets.bottom, 16) + 10;

  const [authState, setAuthState] = useState<AuthState>("loading");
  const [unauthView, setUnauthView] = useState<UnauthView>("onboarding");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [inviteOnlyMode, setInviteOnlyMode] = useState(false);
  const [paymentsEnabled, setPaymentsEnabled] = useState(false);
  const [devDemoProfiles, setDevDemoProfiles] = useState<any[]>([]);
  const [loadError, setLoadError] = useState("");

  const [tab, setTab] = useState<TabId>("today");
  const [trainSec, setTrainSec] = useState<TrainSec>("heavy_weight");
  const [adaptMode, setAdaptMode] = useState<AdaptMode>("standard");
  const [dash, setDash] = useState<any>(null);
  const [plan, setPlan] = useState<any>(null);
  const [dietPlan, setDietPlan] = useState<any>(null);
  const [todayMeals, setTodayMeals] = useState<any[]>([]);
  const [snapInput, setSnapInput] = useState("");
  const [snapPreview, setSnapPreview] = useState<any>(null);

  // Editable post-onboarding fields (Permanent onboarding fields: gender, body_type)
  const [country, setCountry] = useState("IN");
  const [dietType, setDietType] = useState<DietTypeCode>("veg");
  const [customDietNote, setCustomDietNote] = useState("");
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [dietPickerOpen, setDietPickerOpen] = useState(false);
  const [selectedTrainingTypes, setSelectedTrainingTypes] = useState<TrainingCategoryId[]>(["weight_training"]);
  const [trainingPickerOpen, setTrainingPickerOpen] = useState(false);
  const [weightUnit, setWeightUnit] = useState<"kg" | "lb">("kg");
  const [canonicalWeightKg, setCanonicalWeightKg] = useState(70);
  const [canonicalTargetKg, setCanonicalTargetKg] = useState(68);
  const [weightInput, setWeightInput] = useState("70");
  const [targetWeightInput, setTargetWeightInput] = useState("68");
  const [ageInput, setAgeInput] = useState("28");
  const [primaryGoal, setPrimaryGoal] = useState("recomposition");
  const [fitnessLevel, setFitnessLevel] = useState<FitnessLevelCode>("beginner");
  const [daysPerWeek, setDaysPerWeek] = useState(4);
  const [availableEquipment, setAvailableEquipment] = useState<string[]>(DEFAULT_WEIGHT_EQUIPMENT);
  const [preferredDurationMin, setPreferredDurationMin] = useState<number>(DEFAULT_SESSION_DURATION_MIN);
  const [movementRestrictions, setMovementRestrictions] = useState<string[]>([]);
  const [weightSettingsOpen, setWeightSettingsOpen] = useState(false);
  const [weightSettingsSaving, setWeightSettingsSaving] = useState(false);
  const [remindersEnabled, setRemindersEnabled] = useState(false);

  // Explicit Edit Height flow state (with confirmation dialog)
  const [heightModalVisible, setHeightModalVisible] = useState(false);
  const [heightEditUnit, setHeightEditUnit] = useState<"cm" | "ft">("cm");
  const [canonicalHeightCm, setCanonicalHeightCm] = useState(170);
  const [heightCmInput, setHeightCmInput] = useState("170");
  const [heightFtInput, setHeightFtInput] = useState("5");
  const [heightInInput, setHeightInInput] = useState("7");
  const [heightConfirmStep, setHeightConfirmStep] = useState(false);
  const [heightEditError, setHeightEditError] = useState("");

  const [messages, setMessages] = useState<any[]>([]);
  const [coachQuota, setCoachQuota] = useState<any>(null);
  const [coachInput, setCoachInput] = useState("");

  const [paywallVisible, setPaywallVisible] = useState(false);
  const [plans, setPlans] = useState<any[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState("plan-pro-annual");
  const [payMethod, setPayMethod] = useState<"upi_autopay" | "card" | "netbanking">("upi_autopay");
  const [payerHandle, setPayerHandle] = useState("athlete@okaxis");
  const [autoDebitConsent, setAutoDebitConsent] = useState(true);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const [gymCodeInput, setGymCodeInput] = useState("");
  const [gymSponsorship, setGymSponsorship] = useState<any>(null);
  const [notice, setNotice] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  // Phases 3-5: Badges, 90-Day Consistency Challenge & Notification Controls/Inbox
  const [badgesPayload, setBadgesPayload] = useState<any>(null);
  const [badgeCatFilter, setBadgeCatFilter] = useState<string>("all");
  const [selectedBadge, setSelectedBadge] = useState<any>(null);
  const [challenge90, setChallenge90] = useState<any>(null);
  const [notifData, setNotifData] = useState<any>(null);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefsState>({
    master_enabled: false,
    workout_reminders_enabled: true,
    pr_milestones_enabled: true,
    challenge_activity_enabled: false,
    weekly_recap_enabled: true,
    reward_alerts_enabled: true,
    lock_screen_private_details: false,
    reminder_hour: 18,
    reminder_minute: 0,
    quiet_hours_start: "22:00",
    quiet_hours_end: "07:00",
    timezone_name: "UTC",
    os_permission_status: "undetermined",
  });
  const [reminderHourInput, setReminderHourInput] = useState("18");
  const [reminderMinInput, setReminderMinInput] = useState("00");
  const [quietStartInput, setQuietStartInput] = useState("22:00");
  const [quietEndInput, setQuietEndInput] = useState("07:00");
  const [notifInboxVisible, setNotifInboxVisible] = useState(false);
  const [scheduleStateText, setScheduleStateText] = useState("Local reminder not scheduled");

  // Personalized Weight Training Weekly Plan, Feedback & ML Readiness State
  const [activeWeightPlan, setActiveWeightPlan] = useState<any>(null);
  const [selectedPlanDayIdx, setSelectedPlanDayIdx] = useState<number>(1);
  const [mlReadiness, setMlReadiness] = useState<any>(null);
  const [personalizationConsent, setPersonalizationConsent] = useState<boolean>(true);
  const [mlTrainingConsent, setMlTrainingConsent] = useState<boolean>(false);
  const [feedbackModalVisible, setFeedbackModalVisible] = useState(false);
  const [activeWorkoutVisible, setActiveWorkoutVisible] = useState(false);
  const [activeWorkoutSession, setActiveWorkoutSession] = useState<any | null>(null);
  const [fbCompletionStatus, setFbCompletionStatus] = useState<"completed" | "partial">("completed");
  const [fbDifficulty, setFbDifficulty] = useState<"too_easy" | "appropriate" | "too_difficult">("appropriate");
  const [fbPainFlag, setFbPainFlag] = useState(false);
  const [fbPainExerciseId, setFbPainExerciseId] = useState<string | null>(null);
  const [fbWeightInput, setFbWeightInput] = useState("");
  const [fbNotes, setFbNotes] = useState("");
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

  // Stage 2 (S2-03 & S2-04): Food Catalog Search + Eating Out Swaps + DPDP Export + EN/HI Localization
  const [appLanguage, setAppLanguage] = useState<AppLanguage>("en");
  const [foodQuery, setFoodQuery] = useState("");
  const [foodDietFilter, setFoodDietFilter] = useState(true);
  const [foodResults, setFoodResults] = useState<any[]>([]);
  const [foodMultiplier, setFoodMultiplier] = useState<number>(1.0);
  const [eatingOutData, setEatingOutData] = useState<any>(null);
  const [eatingOutCat, setEatingOutCat] = useState<string>("all");
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exportJsonText, setExportJsonText] = useState("");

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

  async function loadServerCapabilities() {
    try {
      const h = await apiRequest("/api/v1/health");
      setInviteOnlyMode(Boolean(h?.private_invite_only));
      setPaymentsEnabled(Boolean(h?.payments_enabled));
    } catch {
      // Non-fatal: backend still enforces invite-only & payment rules authoritatively
    }
  }

  async function loadDevDemoProfilesIfEnabled() {
    if (typeof __DEV__ === "undefined" || !__DEV__) {
      setDevDemoProfiles([]);
      return;
    }
    try {
      const dp = await apiRequest("/api/v1/auth/demo-profiles");
      setDevDemoProfiles(dp?.profiles || []);
    } catch {
      setDevDemoProfiles([]);
    }
  }

  function hydrateEditableProfile(d: any) {
    const p = d?.profile || {};
    const wKg = roundTo(Number(p.weight_kg || 70), 1);
    const tKg = roundTo(Number(p.target_weight_kg || wKg), 1);
    setCountry(p.country_code || "IN");
    const rawDiet = String(p.diet_preference || "veg");
    setDietType(isCustomDietValue(rawDiet) ? "other" : rawDiet);
    setCustomDietNote(extractCustomDietText(rawDiet));
    setSelectedTrainingTypes(mapLegacyJourneyToTrainingTypes(p.training_types, p.training_journey));
    setPersonalizationConsent(Boolean(p.personalization_consent ?? true));
    setMlTrainingConsent(Boolean(p.ml_training_consent ?? false));
    setCanonicalWeightKg(wKg);
    setCanonicalTargetKg(tKg);
    setWeightInput(weightUnit === "kg" ? String(wKg) : String(roundTo(kgToLb(wKg), 1)));
    setTargetWeightInput(weightUnit === "kg" ? String(tKg) : String(roundTo(kgToLb(tKg), 1)));
    setAgeInput(String(p.age || 28));
    setPrimaryGoal(p.primary_goal || "recomposition");
    setFitnessLevel((p.fitness_level || "beginner") as FitnessLevelCode);
    setDaysPerWeek(p.workout_days_per_week || 4);
    setAvailableEquipment(
      Array.isArray(p.available_equipment) && p.available_equipment.length > 0
        ? p.available_equipment
        : DEFAULT_WEIGHT_EQUIPMENT
    );
    setPreferredDurationMin(Number(p.preferred_duration_min || DEFAULT_SESSION_DURATION_MIN));
    setMovementRestrictions(Array.isArray(p.movement_restrictions) ? p.movement_restrictions : []);
    setRemindersEnabled(Boolean(p.reminders_enabled));
  }

  function handleWeightInputChange(text: string) {
    setWeightInput(text);
    const parsed = parseFiniteNumber(text);
    if (parsed !== null && parsed > 0) {
      setCanonicalWeightKg(weightUnit === "kg" ? parsed : lbToKg(parsed));
    }
  }

  function handleTargetWeightInputChange(text: string) {
    setTargetWeightInput(text);
    const parsed = parseFiniteNumber(text);
    if (parsed !== null && parsed > 0) {
      setCanonicalTargetKg(weightUnit === "kg" ? parsed : lbToKg(parsed));
    }
  }

  function toggleWeightUnit(nextUnit: "kg" | "lb") {
    if (nextUnit === weightUnit) return;
    setWeightUnit(nextUnit);
    setWeightInput(
      nextUnit === "kg"
        ? String(roundTo(canonicalWeightKg, 1))
        : String(roundTo(kgToLb(canonicalWeightKg), 1))
    );
    setTargetWeightInput(
      nextUnit === "kg"
        ? String(roundTo(canonicalTargetKg, 1))
        : String(roundTo(kgToLb(canonicalTargetKg), 1))
    );
  }

  function resolveValidatedWeightKg(rawText: string, label: string): { ok: true; value: number } | { ok: false; error: string } {
    const parsed = parseFiniteNumber(rawText);
    if (parsed === null) {
      return { ok: false, error: `${label} must be a valid number.` };
    }
    const rawKg = roundTo(weightUnit === "kg" ? parsed : lbToKg(parsed), 1);
    const err = validateWeightKg(rawKg);
    if (err) {
      return { ok: false, error: `${label}: ${err}` };
    }
    return { ok: true, value: rawKg };
  }

  function openEditHeightModal() {
    const currentCm = roundTo(Number(dash?.profile?.height_cm || 170), 1);
    const imp = cmToFeetInchesDisplay(currentCm);
    setCanonicalHeightCm(currentCm);
    setHeightCmInput(String(currentCm));
    setHeightFtInput(String(imp.feet));
    setHeightInInput(String(imp.inches));
    setHeightEditError("");
    setHeightConfirmStep(false);
    setHeightModalVisible(true);
  }

  function switchHeightEditUnit(nextUnit: "cm" | "ft") {
    if (nextUnit === heightEditUnit) return;
    setHeightEditError("");
    if (nextUnit === "ft") {
      const imp = cmToFeetInchesDisplay(canonicalHeightCm);
      setHeightFtInput(String(imp.feet));
      setHeightInInput(String(imp.inches));
    } else {
      setHeightCmInput(String(roundTo(canonicalHeightCm, 1)));
    }
    setHeightEditUnit(nextUnit);
  }

  function handleHeightCmInputChange(text: string) {
    setHeightCmInput(text);
    setHeightEditError("");
    const parsed = parseFiniteNumber(text);
    if (parsed !== null && parsed > 0) {
      setCanonicalHeightCm(parsed);
    }
  }

  function handleHeightImperialInputChange(nextFtText: string, nextInText: string) {
    setHeightFtInput(nextFtText);
    setHeightInInput(nextInText);
    setHeightEditError("");
    const ft = parseFiniteNumber(nextFtText);
    const inches = parseFiniteNumber(nextInText || "0");
    if (ft !== null && inches !== null && ft >= 0 && inches >= 0) {
      setCanonicalHeightCm(feetInchesToCm(ft, inches));
    }
  }

  function prepareHeightConfirmation() {
    let candidateCm: number | null = null;
    if (heightEditUnit === "cm") {
      candidateCm = parseFiniteNumber(heightCmInput);
    } else {
      const ft = parseFiniteNumber(heightFtInput);
      const inches = parseFiniteNumber(heightInInput.trim() === "" ? "0" : heightInInput);
      if (ft !== null && inches !== null && Number.isInteger(ft) && inches >= 0 && inches < 12) {
        candidateCm = feetInchesToCm(ft, inches);
      } else {
        setHeightEditError("Enter valid whole feet and inches between 0 and 11.9.");
        return;
      }
    }
    const err = validateHeightCm(candidateCm);
    if (err || candidateCm === null) {
      setHeightEditError(err || "Height must be between 100 and 240 cm.");
      return;
    }
    setCanonicalHeightCm(roundTo(candidateCm, 1));
    setHeightEditError("");
    setHeightConfirmStep(true);
  }

  async function confirmSaveHeight() {
    try {
      setBusyAction(true);
      await apiRequest("/api/v1/profile", {
        method: "PATCH",
        body: JSON.stringify({ height_cm: canonicalHeightCm }),
      });
      setHeightModalVisible(false);
      setHeightConfirmStep(false);
      await refreshAll();
      setNotice(`Height updated to ${canonicalHeightCm} cm (${formatHeightImperial(canonicalHeightCm)}). BMR, BMI & calorie targets recalculated.`);
    } catch (e: any) {
      setHeightEditError(e?.message || "Could not update height.");
    } finally {
      setBusyAction(false);
    }
  }

  async function refreshAll(secOverride?: TrainSec, adaptOverride?: AdaptMode) {
    const activeSec = secOverride || trainSec;
    const activeAdapt = adaptOverride || adaptMode;
    const [d, dp, c, p, gs, tm, bdg, c90, ntf, wp, mlr, eout, fds] = await Promise.all([
      apiRequest("/api/v1/dashboard"),
      apiRequest("/api/v1/diet/plan"),
      apiRequest("/api/v1/coach/history"),
      apiRequest("/api/v1/workouts/generate", {
        method: "POST",
        body: JSON.stringify({ section: activeSec === "heavy_weight" ? "heavy_weight" : "heavy_weight", mood_or_adapt: activeAdapt }),
      }),
      apiRequest("/api/v1/gym/member/status").catch(() => ({ has_gym_access: false, sponsorship: null })),
      apiRequest("/api/v1/meals/today").catch(() => ({ meals: [] })),
      apiRequest("/api/v1/badges").catch(() => null),
      apiRequest("/api/v1/challenges/consistency-90").catch(() => null),
      apiRequest("/api/v1/notifications").catch(() => null),
      apiRequest("/api/v1/plans/weight-training/active").catch(() => null),
      apiRequest("/api/v1/ml/readiness").catch(() => null),
      apiRequest("/api/v1/diet/eating-out").catch(() => null),
      apiRequest("/api/v1/foods").catch(() => ({ foods: [] })),
    ]);
    setDash(d);
    setDietPlan(dp);
    setGymSponsorship(gs?.sponsorship || null);
    setTodayMeals(tm?.meals || []);
    setBadgesPayload(bdg);
    setChallenge90(c90 || d?.consistency_challenge || null);
    setNotifData(ntf);
    setEatingOutData(eout);
    if (Array.isArray(fds?.foods)) setFoodResults(fds.foods.slice(0, 10));
    const resolvedPlan = wp || d?.active_weight_plan || null;
    setActiveWeightPlan(resolvedPlan);
    if (resolvedPlan?.sessions?.length) {
      const nextSess = resolvedPlan.sessions.find((s: any) => !s.is_rest_day && s.status === "pending") || resolvedPlan.sessions[0];
      if (nextSess) setSelectedPlanDayIdx(nextSess.day_index);
    }
    setMlReadiness(mlr);
    if (ntf?.preferences) {
      const osPerm = await getOsNotificationPermissionState();
      const mergedPrefs: NotificationPrefsState = {
        ...ntf.preferences,
        os_permission_status: osPerm !== "undetermined" ? osPerm : ntf.preferences.os_permission_status,
      };
      setNotifPrefs(mergedPrefs);
      setReminderHourInput(String(mergedPrefs.reminder_hour ?? 18));
      setReminderMinInput(String(mergedPrefs.reminder_minute ?? 0).padStart(2, "0"));
      setQuietStartInput(mergedPrefs.quiet_hours_start || "22:00");
      setQuietEndInput(mergedPrefs.quiet_hours_end || "07:00");
      const sched = await syncLocalWorkoutReminderSchedule({
        prefs: mergedPrefs,
        workedOutToday: Number(d?.calorie_balance?.exercise_kcal || 0) > 0,
        isPlannedRestDay: false,
        streakDays: Number(d?.user?.current_streak_days || 0),
      });
      setScheduleStateText(
        sched.scheduled
          ? `Local reminder scheduled (${String(mergedPrefs.reminder_hour).padStart(2, "0")}:${String(mergedPrefs.reminder_minute).padStart(2, "0")})`
          : `Not scheduled (${sched.reason.replace(/_/g, " ")})`
      );
    }
    hydrateEditableProfile(d);
    setMessages(c.messages || []);
    setCoachQuota(c.quota || d.ai_quota || null);
    setPlan(p);
    return d;
  }

  async function bootstrap() {
    setAuthState("loading");
    setLoadError("");
    await loadServerCapabilities();
    const tok = await getStoredToken();
    if (!tok) {
      setDash(null);
      setAuthState("unauthenticated");
      await loadDevDemoProfilesIfEnabled();
      return;
    }
    try {
      const d = await refreshAll();
      setAuthState(d?.profile?.onboarding_completed ? "authenticated" : "onboarding");
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 401) {
        await setStoredToken("");
        setDash(null);
        setAuthError("Session expired. Please sign in again.");
        setUnauthView("login");
        setAuthState("unauthenticated");
        await loadDevDemoProfilesIfEnabled();
      } else {
        setLoadError(e?.message || "Could not connect to FitHub server.");
        setAuthState("authenticated");
      }
    }
  }

  useEffect(() => {
    AsyncStorage.getItem(APP_LANGUAGE_STORAGE_KEY)
      .then((saved) => {
        if (isSupportedLanguage(saved)) setAppLanguage(saved);
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    bootstrap();
    const unsub = subscribeNotificationDeepLinks(
      () => authState === "authenticated",
      (nextTab) => setTab(nextTab)
    );
    return unsub;
  }, [authState === "authenticated"]);

  async function handleLogin() {
    setAuthError("");
    const emailTrim = loginEmail.trim().toLowerCase();
    if (emailTrim.length < 3) {
      setAuthError("Enter a valid email address.");
      return;
    }
    if (loginPassword.length < 6) {
      setAuthError("Password must be at least 6 characters.");
      return;
    }
    try {
      setAuthBusy(true);
      const res = await apiRequest("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: emailTrim, password: loginPassword }),
      });
      await setStoredToken(res.access_token);
      setLoginPassword("");
      const d = await refreshAll();
      setAuthState(d?.profile?.onboarding_completed ? "authenticated" : "onboarding");
    } catch (e: any) {
      setAuthError(e?.message || "Invalid email or password.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleOAuthAuth(oauthPayload: OAuthClientPayload, draft?: OnboardingDraft, inviteCode?: string) {
    setAuthError("");
    try {
      setAuthBusy(true);
      const profileBody = draft
        ? {
            country_code: draft.country_code,
            gender: draft.gender,
            body_type: draft.body_type,
            diet_preference: draft.diet_preference,
            fitness_level: draft.fitness_level,
            primary_goal: draft.primary_goal,
            age: draft.age,
            birth_month: draft.birth_month,
            birth_year: draft.birth_year,
            height_cm: draft.height_cm,
            weight_kg: draft.weight_kg,
            training_location: draft.training_location,
            available_equipment: draft.available_equipment,
            secondary_goals: draft.secondary_goals,
            focus_muscles: draft.focus_muscles,
            fitness_relationship: draft.fitness_relationship,
            training_journey: draft.training_journey,
            training_types: draft.training_types,
            workout_days_per_week: draft.workout_days_per_week,
            preferred_duration_min: draft.preferred_duration_min,
            movement_restrictions: draft.movement_restrictions,
            personalization_consent: draft.consent_personalization,
            ml_training_consent: draft.ml_training_consent,
            reminders_enabled: draft.reminders_enabled,
            onboarding_completed: true,
          }
        : undefined;
      const res = await apiRequest("/api/v1/auth/oauth/login", {
        method: "POST",
        body: JSON.stringify({
          ...oauthPayload,
          invite_code: inviteCode || undefined,
          profile: profileBody,
        }),
      });
      await setStoredToken(res.access_token);
      const d = await refreshAll();
      setAuthState(d?.profile?.onboarding_completed ? "authenticated" : "onboarding");
      if (d?.profile?.onboarding_completed) {
        setNotice(`Signed in with ${oauthPayload.provider.toUpperCase()}!`);
      }
    } catch (e: any) {
      setAuthError(e?.message || `Could not sign in with ${oauthPayload.provider}.`);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleCompleteNewUserOnboarding(payload: EmailSignupPayload) {
    setAuthError("");
    try {
      setAuthBusy(true);
      const res = await apiRequest("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email: payload.email,
          password: payload.password,
          full_name: payload.full_name,
          invite_code: payload.invite_code || undefined,
          country_code: payload.draft.country_code,
          gender: payload.draft.gender,
          body_type: payload.draft.body_type,
          diet_preference: payload.draft.diet_preference,
          fitness_level: payload.draft.fitness_level,
          primary_goal: payload.draft.primary_goal,
          age: payload.draft.age,
          birth_month: payload.draft.birth_month,
          birth_year: payload.draft.birth_year,
          height_cm: payload.draft.height_cm,
          weight_kg: payload.draft.weight_kg,
          training_location: payload.draft.training_location,
          available_equipment: payload.draft.available_equipment,
          secondary_goals: payload.draft.secondary_goals,
          focus_muscles: payload.draft.focus_muscles,
          fitness_relationship: payload.draft.fitness_relationship,
          training_journey: payload.draft.training_journey,
          training_types: payload.draft.training_types,
          workout_days_per_week: payload.draft.workout_days_per_week,
          preferred_duration_min: payload.draft.preferred_duration_min,
          movement_restrictions: payload.draft.movement_restrictions,
          personalization_consent: payload.draft.consent_personalization,
          ml_training_consent: payload.draft.ml_training_consent,
          reminders_enabled: payload.draft.reminders_enabled,
          onboarding_completed: true,
        }),
      });
      await setStoredToken(res.access_token);
      await refreshAll();
      setAuthState("authenticated");
      setNotice("Welcome to FitHub! Your personalized plan is ready.");
    } catch (e: any) {
      setAuthError(e?.message || "Could not create account.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleCompleteExistingUserOnboarding(draft: OnboardingDraft) {
    setAuthError("");
    try {
      setAuthBusy(true);
      await apiRequest("/api/v1/profile", {
        method: "PATCH",
        body: JSON.stringify({
          country_code: draft.country_code,
          gender: draft.gender,
          body_type: draft.body_type,
          height_cm: draft.height_cm,
          weight_kg: draft.weight_kg,
          age: draft.age,
          birth_month: draft.birth_month,
          birth_year: draft.birth_year,
          primary_goal: draft.primary_goal,
          secondary_goals: draft.secondary_goals,
          focus_muscles: draft.focus_muscles,
          fitness_level: draft.fitness_level,
          available_equipment: draft.available_equipment,
          training_location: draft.training_location,
          fitness_relationship: draft.fitness_relationship,
          diet_preference: draft.diet_preference,
          training_journey: draft.training_journey,
          training_types: draft.training_types,
          workout_days_per_week: draft.workout_days_per_week,
          preferred_duration_min: draft.preferred_duration_min,
          movement_restrictions: draft.movement_restrictions,
          personalization_consent: draft.consent_personalization,
          ml_training_consent: draft.ml_training_consent,
          reminders_enabled: draft.reminders_enabled,
          complete_onboarding: true,
        }),
      });
      await refreshAll();
      setAuthState("authenticated");
      setNotice("Onboarding complete! Your personalized profile is ready.");
    } catch (e: any) {
      setAuthError(e?.message || "Could not save onboarding profile.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signInDevDemo(userId: string) {
    if (typeof __DEV__ === "undefined" || !__DEV__) return;
    try {
      setAuthBusy(true);
      setAuthError("");
      const res = await apiRequest(`/api/v1/auth/demo-login/${encodeURIComponent(userId)}`, { method: "POST" });
      await setStoredToken(res.access_token);
      const d = await refreshAll();
      setAuthState(d?.profile?.onboarding_completed ? "authenticated" : "onboarding");
    } catch (e: any) {
      setAuthError(e?.message || "Dev demo sign-in failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    await apiRequest("/api/v1/notifications/devices/invalidate", {
      method: "POST",
      body: JSON.stringify({ reason: "signed_out" }),
    }).catch(() => null);
    await setStoredToken("");
    setDash(null);
    setPlan(null);
    setDietPlan(null);
    setMessages([]);
    setBadgesPayload(null);
    setChallenge90(null);
    setNotifData(null);
    setGymSponsorship(null);
    setNotice("");
    setLoadError("");
    setAuthError("");
    setUnauthView("login");
    setAuthState("unauthenticated");
    await loadDevDemoProfilesIfEnabled();
  }

  async function updateNotificationPreferencePatch(patch: Partial<NotificationPrefsState>) {
    try {
      setBusyAction(true);
      const updated = await apiRequest("/api/v1/notifications/preferences", {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setNotifPrefs(updated);
      await refreshAll();
      setNotice("Notification preferences updated.");
    } catch (e: any) {
      setNotice(e?.message || "Could not update notification preferences.");
    } finally {
      setBusyAction(false);
    }
  }

  async function saveNotificationScheduleSettings() {
    const hh = parseInt(reminderHourInput, 10);
    const mm = parseInt(reminderMinInput, 10);
    if (!Number.isInteger(hh) || hh < 0 || hh > 23 || !Number.isInteger(mm) || mm < 0 || mm > 59) {
      setNotice("Reminder hour must be 0–23 and minute must be 0–59.");
      return;
    }
    if (!isValidHHMM(quietStartInput) || !isValidHHMM(quietEndInput)) {
      setNotice("Quiet hours must use 24h HH:MM format (e.g. 22:00 and 07:00).");
      return;
    }
    await updateNotificationPreferencePatch({
      reminder_hour: hh,
      reminder_minute: mm,
      quiet_hours_start: quietStartInput.trim(),
      quiet_hours_end: quietEndInput.trim(),
    });
  }

  async function handleEnableLocalNotificationPermission() {
    const status = await requestOsNotificationPermission();
    await updateNotificationPreferencePatch({
      os_permission_status: status,
      master_enabled: status === "granted" ? true : notifPrefs.master_enabled,
    });
    if (status === "denied") {
      setNotice("Notification permission denied by OS. FitHub continues normally without local alerts.");
    }
  }

  async function startOrRestartConsistency90(restart = false) {
    try {
      setBusyAction(true);
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const res = await apiRequest("/api/v1/challenges/consistency-90/start", {
        method: "POST",
        body: JSON.stringify({ timezone_name: tz, restart }),
      });
      setChallenge90(res);
      await refreshAll();
      setNotice(restart ? "90-Day Consistency Challenge restarted from Day 1." : "90-Day Consistency Challenge started!");
    } catch (e: any) {
      setNotice(e?.message || "Could not start 90-day challenge.");
    } finally {
      setBusyAction(false);
    }
  }

  async function claimConsistency90Reward() {
    try {
      setBusyAction(true);
      await apiRequest("/api/v1/challenges/consistency-90/claim-reward", { method: "POST" });
      await refreshAll();
      setNotice("30-day FitHub Pro reward claimed and activated!");
    } catch (e: any) {
      setNotice(e?.message || "Could not claim reward.");
    } finally {
      setBusyAction(false);
    }
  }

  async function openNotificationEvent(ev: any) {
    if (!ev.read_at) {
      await apiRequest(`/api/v1/notifications/${encodeURIComponent(ev.id)}/read`, { method: "POST" }).catch(() => null);
    }
    const route = resolveNotificationDeepLink(authState === "authenticated", ev.deep_link_tab);
    setNotifInboxVisible(false);
    if (!route.requiresAuth) {
      setTab(route.tab);
    }
    await refreshAll();
  }

  async function addHabitDelta(payload: { water_delta_ml?: number; steps_delta?: number; mindful_minutes_delta?: number }) {
    try {
      setBusyAction(true);
      await apiRequest("/api/v1/habits", { method: "POST", body: JSON.stringify(payload) });
      await refreshAll();
      setNotice("Daily habit updated.");
    } catch (e: any) {
      setNotice(e?.message || "Could not update habit.");
    } finally {
      setBusyAction(false);
    }
  }

  async function buildCustomDiet() {
    const weightCheck = resolveValidatedWeightKg(weightInput, "Current weight");
    if (!weightCheck.ok) {
      setNotice(weightCheck.error);
      return;
    }
    const storedDiet = buildDietStoredValue(dietType, customDietNote);
    try {
      setBusyAction(true);
      const res = await apiRequest("/api/v1/diet/plan", {
        method: "POST",
        body: JSON.stringify({
          country_code: country,
          diet_type: storedDiet,
          weight_kg: weightCheck.value,
          primary_goal: primaryGoal,
          save_to_profile: true,
        }),
      });
      setDietPlan(res);
      await refreshAll();
      setNotice(res.diet_filter_note || "Diet plan updated using your baseline & new preferences.");
    } catch (e: any) {
      setNotice(e?.message || "Could not update diet plan.");
    } finally {
      setBusyAction(false);
    }
  }

  async function logPlannedMeal(m: any) {
    try {
      setBusyAction(true);
      await apiRequest("/api/v1/meals/log", {
        method: "POST",
        body: JSON.stringify({
          meal_slot: m.meal_slot,
          food_name: m.food_name,
          servings: 1.0,
          calories_kcal: m.calories_kcal,
          protein_g: m.protein_g,
          carbs_g: m.carbs_g,
          fat_g: m.fat_g,
          source_method: "diet_plan",
        }),
      });
      await refreshAll();
      setNotice(`Logged ${m.food_name} (+${m.calories_kcal} kcal).`);
    } catch (e: any) {
      setNotice(e?.message || "Could not log meal.");
    } finally {
      setBusyAction(false);
    }
  }

  async function analyzeSnapText() {
    if (snapInput.trim().length < 2) return;
    try {
      setBusyAction(true);
      const res = await apiRequest("/api/v1/meals/snap-analyze", {
        method: "POST",
        body: JSON.stringify({ plate_description: snapInput.trim(), meal_slot: "lunch" }),
      });
      setSnapPreview(res);
    } catch (e: any) {
      setNotice(e?.message || "Could not estimate plate.");
    } finally {
      setBusyAction(false);
    }
  }

  async function searchFoodsCatalog(queryOverride?: string, dietOnlyOverride?: boolean) {
    const q = (queryOverride ?? foodQuery).trim();
    const useDietFilter = dietOnlyOverride ?? foodDietFilter;
    const params: string[] = [];
    if (q) params.push(`q=${encodeURIComponent(q)}`);
    if (useDietFilter && dietType && dietType !== "other") {
      params.push(`diet_type=${encodeURIComponent(dietType)}`);
    }
    try {
      setBusyAction(true);
      const res = await apiRequest(`/api/v1/foods${params.length > 0 ? `?${params.join("&")}` : ""}`);
      setFoodResults(Array.isArray(res?.foods) ? res.foods.slice(0, 12) : []);
    } catch (e: any) {
      setNotice(e?.message || "Could not search foods.");
    } finally {
      setBusyAction(false);
    }
  }

  async function logFoodCatalogItem(item: any) {
    try {
      setBusyAction(true);
      await apiRequest("/api/v1/meals/log", {
        method: "POST",
        body: JSON.stringify({
          meal_slot: item.meal_slot_hint || "lunch",
          food_name: `${item.name} (${item.serving_label})`,
          servings: foodMultiplier,
          calories_kcal: Number(item.calories_kcal || 0),
          protein_g: Number(item.protein_g || 0),
          carbs_g: Number(item.carbs_g || 0),
          fat_g: Number(item.fat_g || 0),
          source_method: "search",
        }),
      });
      await refreshAll();
      setNotice(`Logged ${foodMultiplier}× ${item.name}.`);
    } catch (e: any) {
      setNotice(e?.message || "Could not log food.");
    } finally {
      setBusyAction(false);
    }
  }

  async function selectEatingOutCategory(catId: string) {
    setEatingOutCat(catId);
    try {
      const qs = catId && catId !== "all" ? `?category=${encodeURIComponent(catId)}` : "";
      const res = await apiRequest(`/api/v1/diet/eating-out${qs}`);
      setEatingOutData(res);
    } catch (e: any) {
      setNotice(e?.message || "Could not filter eating-out swaps.");
    }
  }

  async function changeAppLanguage(nextLang: AppLanguage) {
    setAppLanguage(nextLang);
    await AsyncStorage.setItem(APP_LANGUAGE_STORAGE_KEY, nextLang).catch(() => null);
    setNotice(nextLang === "hi" ? "ऐप भाषा हिन्दी में सेट हो गई।" : "App language set to English.");
  }

  async function handleExportOwnData() {
    try {
      setBusyAction(true);
      const data = await apiRequest("/api/v1/account/export");
      setExportJsonText(JSON.stringify(data, null, 2));
      setExportModalVisible(true);
    } catch (e: any) {
      setNotice(e?.message || "Could not export your data.");
    } finally {
      setBusyAction(false);
    }
  }

  async function switchTraining(_sec: TrainSec, adapt: AdaptMode, typesOverride?: TrainingCategoryId[]) {
    setTrainSec("heavy_weight");
    setAdaptMode(adapt);
    try {
      setBusyAction(true);
      const validTypes = sanitizeTrainingCategorySelection(typesOverride || selectedTrainingTypes);
      const payload: any = {
        section: "heavy_weight",
        training_types: validTypes.length > 0 ? validTypes : ["weight_training"],
        mood_or_adapt: adapt,
      };
      const p = await apiRequest("/api/v1/workouts/generate", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setPlan(p);
    } catch (e: any) {
      setNotice(e?.message || "Could not load Weight Training workout.");
    } finally {
      setBusyAction(false);
    }
  }

  async function submitWorkoutWithFeedback() {
    const activeSessions = activeWeightPlan?.sessions || [];
    const currentSess = activeSessions.find((s: any) => s.day_index === selectedPlanDayIdx && !s.is_rest_day);
    const rxList = currentSess?.prescribed_exercises || plan?.exercises || [];
    const overrideKg = parseFiniteNumber(fbWeightInput);
    const setsPayload = rxList.map((ex: any) => ({
      exercise_name: ex.name,
      muscle_group: ex.primary_muscle || "Chest",
      weight_kg: overrideKg !== null && overrideKg > 0 ? overrideKg : Number(ex.suggested_weight_kg || 0),
      reps: Number(ex.reps || 10),
      rpe: fbDifficulty === "too_easy" ? 6 : fbDifficulty === "too_difficult" ? 9.5 : 8,
    }));

    try {
      setBusyAction(true);
      const done = await apiRequest("/api/v1/workouts/complete", {
        method: "POST",
        body: JSON.stringify({
          routine_title: currentSess?.focus_title || plan?.title || "Weight Training Session",
          category: "strength",
          duration_min: Number(activeWeightPlan?.session_duration_min || plan?.duration_min || 35),
          sets: setsPayload,
          share_to_feed: true,
          client_event_id: `wk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          planned_session_id: currentSess?.id || undefined,
          completion_status: fbCompletionStatus,
          difficulty_rating: fbDifficulty,
          pain_flagged: fbPainFlag,
          flagged_exercise_id: fbPainFlag ? fbPainExerciseId || rxList[0]?.exercise_id : undefined,
          feedback_notes: fbNotes.trim(),
        }),
      });
      setFeedbackModalVisible(false);
      setFbPainFlag(false);
      setFbPainExerciseId(null);
      setFbNotes("");
      await refreshAll();
      if (done.plan_adapted && done.adaptation_reason) {
        setNotice(`Plan adapted: ${done.adaptation_reason}`);
      } else {
        setNotice(`Workout saved! +${done.calories_burned} kcal · +${done.grow_coins_earned} GrowCoins`);
      }
    } catch (e: any) {
      setNotice(e?.message || "Could not submit workout log.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSkipPlanSession(sessionId: string) {
    try {
      setBusyAction(true);
      const updated = await apiRequest(`/api/v1/plans/weight-training/sessions/${encodeURIComponent(sessionId)}/skip`, {
        method: "POST",
      });
      setActiveWeightPlan(updated);
      setNotice("Day marked skipped. Next pending training day stays single-session without stacking.");
    } catch (e: any) {
      setNotice(e?.message || "Could not skip session.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSwapPlanExercise(sessionId: string, exerciseId: string) {
    try {
      setBusyAction(true);
      const updated = await apiRequest("/api/v1/plans/weight-training/swap-exercise", {
        method: "POST",
        body: JSON.stringify({ session_id: sessionId, exercise_id: exerciseId, mark_disliked: true, reason: "user_preference" }),
      });
      setActiveWeightPlan(updated);
      setNotice("Swapped exercise and saved preference for future sessions.");
    } catch (e: any) {
      setNotice(e?.message || "Could not swap exercise.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleRestorePreviousPlan() {
    try {
      setBusyAction(true);
      const restored = await apiRequest("/api/v1/plans/weight-training/restore", { method: "POST" });
      setActiveWeightPlan(restored);
      setNotice(`Restored plan version v${restored.version}.`);
    } catch (e: any) {
      setNotice(e?.message || "Could not restore previous plan.");
    } finally {
      setBusyAction(false);
    }
  }

  async function saveWeightTrainingSettings(values: WeightTrainingSettingsValues) {
    setWeightSettingsSaving(true);
    try {
      await apiRequest("/api/v1/profile", {
        method: "PATCH",
        body: JSON.stringify({
          available_equipment: values.available_equipment,
          training_location: values.training_location,
          workout_days_per_week: values.workout_days_per_week,
          preferred_duration_min: values.preferred_duration_min,
          movement_restrictions: values.movement_restrictions,
        }),
      });
      await refreshAll();
      setWeightSettingsOpen(false);
      setNotice("Weight Training settings saved and applied to your plan.");
    } finally {
      setWeightSettingsSaving(false);
    }
  }

  function openGuidedWorkout(sessObj?: any) {
    const target =
      sessObj ||
      (activeWeightPlan?.sessions || []).find(
        (s: any) => s.id === activeWeightPlan?.next_session_id || (!s.is_rest_day && s.status === "pending")
      ) ||
      (activeWeightPlan?.sessions || []).find((s: any) => !s.is_rest_day);
    if (!target) {
      setTab("train");
      return;
    }
    setActiveWorkoutSession(target);
    setActiveWorkoutVisible(true);
  }

  async function handleAdaptPlanSession(
    sessionId: string,
    mode: "standard" | "no_equipment" | "express_15m" | "lower_intensity",
    excludedMuscles: string[]
  ) {
    return apiRequest(`/api/v1/plans/weight-training/sessions/${encodeURIComponent(sessionId)}/adapt`, {
      method: "POST",
      body: JSON.stringify({ mode, excluded_muscles: excludedMuscles }),
    });
  }

  async function handleGuidedWorkoutComplete(payload: {
    routine_title: string;
    duration_min: number;
    sets: { exercise_name: string; muscle_group: string; weight_kg: number; reps: number; rpe: number }[];
    client_event_id: string;
    planned_session_id: string;
    completion_status: "completed" | "partial";
    difficulty_rating: "too_easy" | "appropriate" | "too_difficult";
    pain_flagged: boolean;
    flagged_exercise_id?: string;
    feedback_notes: string;
  }) {
    setBusyAction(true);
    try {
      const done = await apiRequest("/api/v1/workouts/complete", {
        method: "POST",
        body: JSON.stringify({
          ...payload,
          category: "strength",
          share_to_feed: true,
        }),
      });
      setActiveWorkoutVisible(false);
      setActiveWorkoutSession(null);
      await refreshAll();
      if (done.plan_adapted && done.adaptation_reason) {
        setNotice(`Plan adapted: ${done.adaptation_reason}`);
      } else {
        setNotice(`Workout logged! +${done.calories_burned} kcal · +${done.grow_coins_earned} GrowCoins`);
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDeleteOwnAccount() {
    try {
      setBusyAction(true);
      await apiRequest("/api/v1/account?confirm=DELETE", { method: "DELETE" });
      setDeleteConfirmVisible(false);
      await signOut();
    } catch (e: any) {
      setNotice(e?.message || "Could not delete account.");
    } finally {
      setBusyAction(false);
    }
  }

  async function saveEditableProfile() {
    const parsedAge = parseFiniteNumber(ageInput);
    const ageErr = validateAge(parsedAge);
    if (ageErr || parsedAge === null) {
      setNotice(ageErr || "Age must be a whole number between 13 and 100.");
      return;
    }
    const weightCheck = resolveValidatedWeightKg(weightInput, "Current weight");
    if (!weightCheck.ok) {
      setNotice(weightCheck.error);
      return;
    }
    const targetCheck = resolveValidatedWeightKg(targetWeightInput, "Target weight");
    if (!targetCheck.ok) {
      setNotice(targetCheck.error);
      return;
    }
    try {
      setBusyAction(true);
      await apiRequest("/api/v1/profile", {
        method: "PATCH",
        body: JSON.stringify({
          age: parsedAge,
          weight_kg: weightCheck.value,
          target_weight_kg: targetCheck.value,
          primary_goal: primaryGoal,
          fitness_level: fitnessLevel,
          diet_preference: buildDietStoredValue(dietType, customDietNote),
          country_code: country,
          training_types: selectedTrainingTypes,
          training_journey: derivePrimaryTrainingJourney(selectedTrainingTypes),
          workout_days_per_week: daysPerWeek,
          reminders_enabled: remindersEnabled,
        }),
      });
      await refreshAll();
      setNotice("Profile & calorie targets updated.");
    } catch (e: any) {
      setNotice(e?.message || "Could not update profile.");
    } finally {
      setBusyAction(false);
    }
  }

  async function openUpgrade(featureHint?: string) {
    setPayError(featureHint ? `Pro Feature: ${featureHint}` : "");
    try {
      const data = await apiRequest("/api/v1/subscriptions/plans");
      setPlans(data.plans || []);
    } catch {
      setPlans([
        { id: "plan-free", name: "FitHub Free", price_inr: 0, price_usd: 0, billing_cycle: "forever", tier_code: "free" },
        { id: "plan-pro-monthly", name: "FitHub Pro Monthly", price_inr: 99, price_usd: 1.99, billing_cycle: "monthly", tier_code: "pro" },
        { id: "plan-pro-annual", name: "FitHub Pro Annual", price_inr: 1099, price_usd: 13.99, billing_cycle: "annual", tier_code: "pro" },
      ]);
    }
    setPaywallVisible(true);
  }

  async function completeAutoDebitCheckout() {
    setPayError("");
    if (selectedPlanId === "plan-free") {
      try {
        setPaying(true);
        await apiRequest("/api/v1/subscriptions/switch", { method: "POST", body: JSON.stringify({ plan_id: "plan-free" }) });
        await refreshAll();
        setPaywallVisible(false);
      } catch (e: any) {
        setPayError(e.message || "Could not switch plan");
      } finally {
        setPaying(false);
      }
      return;
    }
    if (!paymentsEnabled) {
      setPayError("Paid upgrades are disabled during private testing. Use the Free plan or redeem an authorized Gym Member Pass below.");
      return;
    }
    if (!autoDebitConsent) {
      setPayError("Confirm auto-debit authorization to continue.");
      return;
    }
    setPayError("Live payment gateway handoff is required before Pro activation.");
  }

  async function redeemGymCode(closeModalAfter = false) {
    const code = gymCodeInput.trim().toUpperCase();
    if (!code) {
      setPayError("Enter a Gym Member Code first.");
      return;
    }
    try {
      setPaying(true);
      setPayError("");
      const res = await apiRequest("/api/v1/gym/member/redeem", {
        method: "POST",
        body: JSON.stringify({ pass_code: code }),
      });
      setGymCodeInput("");
      await refreshAll();
      setNotice(`Sponsored Pro Free via ${res.gym_name}`);
      if (closeModalAfter) setPaywallVisible(false);
    } catch (e: any) {
      setPayError(e.message || "Could not redeem Gym Code");
    } finally {
      setPaying(false);
    }
  }

  async function sendCoachMessage(overrideMsg?: string) {
    const msg = (overrideMsg ?? coachInput).trim();
    if (!msg) return;
    if (!overrideMsg) setCoachInput("");
    try {
      const res = await apiRequest("/api/v1/coach/chat", { method: "POST", body: JSON.stringify({ message: msg }) });
      setMessages((prev) => [...prev, { sender: "user", message: msg }, { sender: "coach", message: res.reply }]);
      if (res.quota) setCoachQuota(res.quota);
    } catch (e: any) {
      setMessages((prev) => [...prev, { sender: "coach", message: e.message }]);
      if (e.message.toLowerCase().includes("upgrade")) openUpgrade("Unlimited AI Personal Coach");
    }
  }

  // ---------------------------------------------------------------------------
  // AUTH / ONBOARDING STATES
  // ---------------------------------------------------------------------------
  if (authState === "loading") {
    return (
      <View style={[styles.root, { justifyContent: "center", alignItems: "center", padding: 24, paddingTop: topInset, paddingBottom: bottomInset }]}>
        <Text style={styles.brand}>FitHub</Text>
        <Text style={[styles.muted, { marginTop: 8 }]}>Checking your session...</Text>
      </View>
    );
  }

  if (authState === "unauthenticated") {
    if (unauthView === "onboarding") {
      return (
        <OnboardingFlow
          mode="new_user"
          inviteRequired={inviteOnlyMode}
          busy={authBusy}
          errorText={authError}
          onBackToLogin={() => {
            setAuthError("");
            setUnauthView("login");
          }}
          onCompleteNewUser={handleCompleteNewUserOnboarding}
          onCompleteExistingUser={handleCompleteExistingUserOnboarding}
          onOAuthNewUser={handleOAuthAuth}
        />
      );
    }

    return (
      <View style={styles.root}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: topInset + 12, paddingBottom: bottomInset + 16 }]}>
          <Text style={[styles.brand, { fontSize: 28 }]}>FitHub</Text>
          <Text style={styles.muted}>Welcome back. Sign in to continue your training plan.</Text>

          <View style={[styles.card, { gap: 12, marginTop: 8 }]}>
            <Text style={styles.title}>Sign In</Text>
            {!!authError && <Text style={{ color: COLORS.rose, fontSize: 13 }}>{authError}</Text>}
            <TextInput
              value={loginEmail}
              onChangeText={setLoginEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Email address"
              placeholderTextColor={COLORS.muted}
              style={[styles.input, { flex: 0 }]}
            />
            <TextInput
              value={loginPassword}
              onChangeText={setLoginPassword}
              secureTextEntry
              placeholder="Password"
              placeholderTextColor={COLORS.muted}
              style={[styles.input, { flex: 0 }]}
            />
            <TouchableOpacity style={[styles.primaryBtn, { opacity: authBusy ? 0.6 : 1 }]} disabled={authBusy} onPress={handleLogin}>
              <Text style={styles.primaryBtnText}>{authBusy ? "Signing in..." : "Sign In"}</Text>
            </TouchableOpacity>
            <SocialAuthButtons
              busy={authBusy}
              modeLabel="Sign In"
              onStatusMessage={(msg) => setAuthError(msg)}
              onSubmitOAuth={(oauthPayload) => handleOAuthAuth(oauthPayload)}
            />
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => {
                setAuthError("");
                setUnauthView("onboarding");
              }}
            >
              <Text style={{ color: COLORS.text, fontWeight: "700" }}>New to FitHub? Start Guided Setup</Text>
            </TouchableOpacity>
          </View>

          {typeof __DEV__ !== "undefined" && __DEV__ && devDemoProfiles.length > 0 && (
            <View style={[styles.card, { gap: 8 }]}>
              <Text style={styles.title}>Dev Only: Demo Accounts</Text>
              <Text style={styles.muted}>Visible only in local development when FITHUB_ALLOW_DEMO_PROFILES=true.</Text>
              {devDemoProfiles.slice(0, 3).map((dp) => (
                <TouchableOpacity key={dp.id} style={[styles.chip, { paddingVertical: 10 }]} disabled={authBusy} onPress={() => signInDevDemo(dp.id)}>
                  <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 12 }}>{dp.full_name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  if (authState === "onboarding") {
    return (
      <OnboardingFlow
        mode="existing_user_incomplete"
        initialDraft={dash?.profile}
        busy={authBusy}
        errorText={authError}
        onCompleteNewUser={handleCompleteNewUserOnboarding}
        onCompleteExistingUser={handleCompleteExistingUserOnboarding}
      />
    );
  }

  if (!dash) {
    return (
      <View style={[styles.root, { justifyContent: "center", alignItems: "center", padding: 24, paddingTop: topInset, paddingBottom: bottomInset, gap: 12 }]}>
        <Text style={styles.brand}>FitHub</Text>
        <Text style={{ color: COLORS.rose, textAlign: "center" }}>{loadError || "Unable to load your FitHub profile."}</Text>
        <TouchableOpacity style={styles.btn} onPress={bootstrap}>
          <Text style={{ color: "#032219", fontWeight: "800" }}>Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.chip} onPress={signOut}>
          <Text style={{ color: COLORS.text, fontWeight: "700" }}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // MAIN AUTHENTICATED 5-TAB SHELL
  // ---------------------------------------------------------------------------
  const macros = dash.calorie_balance?.macros || {};
  const firstName = String(dash.user?.full_name || "Athlete").split(" ")[0];
  const isLocked = Boolean(dash.profile?.onboarding_completed);

  return (
    <View style={styles.root}>
      {/* Top Safe Header */}
      <View style={[styles.header, { paddingTop: topInset }]}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={styles.brand}>FitHub</Text>
          <Text style={styles.muted} numberOfLines={1}>
            {dash.user.full_name} · {dash.profile.body_type?.toUpperCase()}
          </Text>
        </View>
        <TouchableOpacity style={styles.proPill} onPress={() => openUpgrade()} activeOpacity={0.85}>
          <Text style={{ color: "#FFF", fontWeight: "800", fontSize: 12 }}>
            {dash.user.subscription_tier === "free" ? "PRO ₹99/mo" : `${dash.user.subscription_tier.toUpperCase()} ✓`}
          </Text>
        </TouchableOpacity>
      </View>

      {!!notice && (
        <TouchableOpacity onPress={() => setNotice("")} style={styles.noticeBanner}>
          <Text style={{ color: COLORS.text, fontSize: 12, flex: 1 }}>{notice}</Text>
          <Text style={{ color: COLORS.muted, fontWeight: "800" }}>✕</Text>
        </TouchableOpacity>
      )}

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: 20 }]}>
        {/* TODAY TAB */}
        {tab === "today" && (
          <>
            <View style={[styles.card, { borderColor: "rgba(10, 132, 255, 0.35)" }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.primary, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>
                    {translateText(appLanguage, "ready_to_train")} · {String(dash.profile.training_journey || "balanced_strength").replace(/_/g, " ").toUpperCase()}
                  </Text>
                  <Text style={{ color: COLORS.text, fontSize: 19, fontWeight: "800", marginTop: 4 }}>
                    Hey {firstName}, {dash.overall_readiness_score ?? 90}% Ready
                  </Text>
                  <Text style={styles.muted}>
                    🔥 {dash.user.current_streak_days}d streak · 🪙 {dash.user.grow_coins} GrowCoins
                  </Text>
                </View>
                <TouchableOpacity style={styles.primaryBtnSmall} onPress={() => openGuidedWorkout()}>
                  <Text style={{ color: "#FFF", fontWeight: "800", fontSize: 12 }}>
                    {activeWeightPlan?.next_session_id
                      ? translateText(appLanguage, "start_session")
                      : translateText(appLanguage, "train_now")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {activeWeightPlan && (
              <WeeklyCalendarStrip
                sessions={activeWeightPlan.sessions || []}
                nextSessionId={activeWeightPlan.next_session_id}
                selectedDayIdx={selectedPlanDayIdx}
                streakDays={Number(dash.user?.current_streak_days || 0)}
                completedDays={Number(activeWeightPlan.perfect_week?.completed_days || 0)}
                plannedDays={Number(activeWeightPlan.perfect_week?.planned_days || daysPerWeek || 4)}
                onSelectDay={(dayIdx) => {
                  setSelectedPlanDayIdx(dayIdx);
                  setTab("train");
                }}
              />
            )}

            <View style={styles.card}>
              <CalorieMacroRingSvg
                goal={dash.calorie_balance.goal_kcal}
                food={dash.calorie_balance.food_kcal}
                exercise={dash.calorie_balance.exercise_kcal}
                remaining={dash.calorie_balance.remaining_kcal}
              />
              <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                {[
                  { label: "Protein", val: macros.protein_g || 0, tgt: macros.protein_target_g || 120, color: COLORS.emerald },
                  { label: "Carbs", val: macros.carbs_g || 0, tgt: macros.carbs_target_g || 200, color: COLORS.primary },
                  { label: "Fat", val: macros.fat_g || 0, tgt: macros.fat_target_g || 65, color: COLORS.amber },
                ].map((m) => (
                  <View key={m.label} style={styles.macroPill}>
                    <Text style={{ color: m.color, fontWeight: "800", fontSize: 12 }}>{m.label}</Text>
                    <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 12, marginTop: 2 }}>
                      {Math.round(m.val)}/{m.tgt}g
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.title}>Daily Habits</Text>
              <Text style={styles.muted}>
                💧 {dash.habits?.water_ml || 0}/{dash.habits?.water_target_ml || 2500} ml · 👟 {dash.habits?.steps || 0} steps · 🧘 {dash.habits?.mindful_minutes || 0} min
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                <TouchableOpacity style={styles.chip} disabled={busyAction} onPress={() => addHabitDelta({ water_delta_ml: 250 })}>
                  <Text style={styles.chipText}>+250ml Water</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.chip} disabled={busyAction} onPress={() => addHabitDelta({ steps_delta: 1000 })}>
                  <Text style={styles.chipText}>+1,000 Steps</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.chip} disabled={busyAction} onPress={() => addHabitDelta({ mindful_minutes_delta: 5 })}>
                  <Text style={styles.chipText}>+5m Breathwork</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                style={[styles.card, { flex: 1 }]}
                onPress={() => setTab("profile")}
                accessibilityLabel="90-Day Consistency Challenge summary"
              >
                <Text style={{ color: COLORS.primary, fontSize: 10, fontWeight: "800", textTransform: "uppercase" }}>90-Day Challenge</Text>
                <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 15, marginTop: 4 }}>
                  {challenge90?.enrolled ? `Day ${challenge90.current_day} of ${challenge90.total_days}` : "Not Started"}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {challenge90?.enrolled ? `${challenge90.qualified_days} qualified · ${challenge90.reward_display}` : "Earn 30d Pro free"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.card, { flex: 1 }]}
                onPress={() => setTab("profile")}
                accessibilityLabel="Badges summary across 5 categories"
              >
                <Text style={{ color: COLORS.emerald, fontSize: 10, fontWeight: "800", textTransform: "uppercase" }}>5-Category Badges</Text>
                <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 15, marginTop: 4 }}>
                  {badgesPayload?.summary?.earned_count ?? dash.badges_summary?.earned_count ?? 0} / {badgesPayload?.summary?.total_count ?? dash.badges_summary?.total_count ?? 13}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {Number(notifData?.unread_count ?? dash.unread_notifications_count ?? 0)} unread alert(s)
                </Text>
              </TouchableOpacity>
            </View>

            <MuscleRecoverySvg recovery={dash.muscle_recovery} gender={dash.profile.gender} />
          </>
        )}

        {/* TRAIN TAB */}
        {tab === "train" && (
          <View style={{ gap: 12 }}>
            {/* Training Categories Showcase + Relocated Weight Training Settings */}
            <View style={[styles.card, { gap: 10 }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>Weight Training Active</Text>
                  <Text style={styles.muted}>Other modalities remain visible below as Coming soon.</Text>
                </View>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <TouchableOpacity
                    style={[styles.chip, { borderColor: COLORS.primary }]}
                    onPress={() => setWeightSettingsOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Open Weight Training Settings"
                  >
                    <Text style={{ color: COLORS.primary, fontWeight: "800", fontSize: 11 }}>
                      ⚙ Settings
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.chip} onPress={() => setTrainingPickerOpen((v) => !v)}>
                    <Text style={{ color: COLORS.primary, fontWeight: "800", fontSize: 11 }}>
                      {trainingPickerOpen ? "Hide" : "All 6"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => setWeightSettingsOpen(true)}
                style={styles.baselineBanner}
                accessibilityRole="button"
                accessibilityLabel="Edit Equipment, Schedule and Safety settings"
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 12 }}>
                    Equipment, Schedule & Safety
                  </Text>
                  <Text style={{ color: COLORS.primary, fontWeight: "800", fontSize: 11 }}>Edit ›</Text>
                </View>
                <Text style={styles.muted} numberOfLines={2}>
                  {daysPerWeek} days/wk · {preferredDurationMin} min · {formatWeightEquipmentSummary(availableEquipment)}
                  {movementRestrictions.length > 0 ? ` · Protect: ${movementRestrictions.join(", ").replace(/_/g, " ")}` : ""}
                </Text>
              </TouchableOpacity>

              {trainingPickerOpen && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "space-between" }}>
                  {TRAINING_CATEGORIES.map((cat) => (
                    <TrainingCategoryCard
                      key={cat.id}
                      category={cat}
                      selected={selectedTrainingTypes.includes(cat.id)}
                      cardWidth={windowWidth >= 960 ? "31.8%" : windowWidth >= 600 ? "48.2%" : "100%"}
                      onToggle={(id) =>
                        setSelectedTrainingTypes((prev) => toggleTrainingCategorySelection(prev, id))
                      }
                    />
                  ))}
                </View>
              )}
            </View>

            {/* Coherent Weekly Persisted Weight Training Plan */}
            {activeWeightPlan && (() => {
              const sessions = activeWeightPlan.sessions || [];
              const curSess = sessions.find((s: any) => s.day_index === selectedPlanDayIdx) || sessions[0];
              const latestAdapt = (activeWeightPlan.adaptations || [])[0];
              return (
                <View style={[styles.card, { gap: 10 }]}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>
                        My Weekly Plan (v{activeWeightPlan.version} · {String(activeWeightPlan.split_type).replace(/_/g, " ").toUpperCase()})
                      </Text>
                      <Text style={styles.muted}>
                        {activeWeightPlan.days_per_week} days/wk · {activeWeightPlan.session_duration_min} min · Engine {activeWeightPlan.engine_version}
                      </Text>
                    </View>
                    {activeWeightPlan.can_restore_previous && (
                      <TouchableOpacity style={styles.chip} onPress={handleRestorePreviousPlan} disabled={busyAction}>
                        <Text style={{ color: COLORS.amber, fontWeight: "800", fontSize: 11 }}>Restore Prior</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <Text style={styles.muted}>{activeWeightPlan.rationale_summary}</Text>
                  {!!latestAdapt && (
                    <View style={styles.baselineBanner}>
                      <Text style={{ color: COLORS.emerald, fontWeight: "800", fontSize: 11 }}>
                        Latest Plan Event ({latestAdapt.trigger_type.replace(/_/g, " ")})
                      </Text>
                      <Text style={styles.muted}>{latestAdapt.reason}</Text>
                    </View>
                  )}

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {sessions.map((s: any) => {
                      const active = s.day_index === curSess?.day_index;
                      return (
                        <TouchableOpacity
                          key={s.id}
                          onPress={() => setSelectedPlanDayIdx(s.day_index)}
                          style={[
                            styles.chip,
                            active && styles.chipActive,
                            s.is_rest_day && !active && { borderColor: "#334155", opacity: 0.75 },
                          ]}
                        >
                          <Text style={{ color: active ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 11 }}>
                            {s.day_label} · {s.is_rest_day ? "REST" : s.status.toUpperCase()}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {curSess && (
                    <View style={{ gap: 8 }}>
                      <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 15 }}>{curSess.focus_title}</Text>
                      {curSess.is_rest_day ? (
                        <Text style={styles.muted}>
                          Intentional recovery day scheduled by your split. Light walking or gentle posture breaks are fine; avoid stacking workouts onto rest days.
                        </Text>
                      ) : (
                        <>
                          <Text style={styles.muted}>Warm-up: {activeWeightPlan.warmup_guidance}</Text>
                          {(curSess.prescribed_exercises || []).map((ex: any) => (
                            <View key={ex.exercise_id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: COLORS.border, gap: 3 }}>
                              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                                <Text style={{ color: COLORS.text, fontWeight: "700", flex: 1, paddingRight: 8 }}>{ex.name}</Text>
                                <Text style={{ color: COLORS.emerald, fontWeight: "800", fontSize: 12 }}>
                                  {ex.sets} × {ex.rep_range || ex.reps} · {ex.rest_seconds}s rest
                                </Text>
                              </View>
                              <Text style={styles.muted}>{ex.load_guidance}</Text>
                              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 2 }}>
                                <Text style={styles.muted}>Equipment: {ex.equipment} · Prime: {ex.primary_muscle}</Text>
                                {curSess.status === "pending" && (
                                  <TouchableOpacity onPress={() => handleSwapPlanExercise(curSess.id, ex.exercise_id)}>
                                    <Text style={{ color: COLORS.primary, fontWeight: "700", fontSize: 11 }}>Swap / Dislike</Text>
                                  </TouchableOpacity>
                                )}
                              </View>
                            </View>
                          ))}
                          <Text style={styles.muted}>Cool-down: {activeWeightPlan.cooldown_guidance}</Text>
                          {curSess.status === "pending" && (
                            <View style={{ gap: 8, marginTop: 6 }}>
                              <TouchableOpacity
                                style={[styles.primaryBtn, { paddingVertical: 12 }]}
                                onPress={() => openGuidedWorkout(curSess)}
                                disabled={busyAction}
                              >
                                <Text style={styles.primaryBtnText}>▶ Start 3-Phase Guided Workout</Text>
                              </TouchableOpacity>
                              <View style={{ flexDirection: "row", gap: 8 }}>
                                <TouchableOpacity
                                  style={[styles.btn, { flex: 1, alignItems: "center" }]}
                                  onPress={() => setFeedbackModalVisible(true)}
                                  disabled={busyAction}
                                >
                                  <Text style={{ color: "#032219", fontWeight: "800" }}>Quick Log & Rate</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={[styles.outlineBtn, { paddingHorizontal: 14 }]}
                                  onPress={() => handleSkipPlanSession(curSess.id)}
                                  disabled={busyAction}
                                >
                                  <Text style={{ color: COLORS.muted, fontWeight: "700", fontSize: 12 }}>Skip Day</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}
                        </>
                      )}
                    </View>
                  )}
                </View>
              );
            })()}

            <Text style={styles.muted}>Quick Single-Session Adaptation (Weight Training)</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {([
                ["standard", "Standard"],
                ["express_15m", "15m Express"],
                ["no_equipment", "Light / Bands"],
                ["low_energy", "Gentle Pace"],
              ] as [AdaptMode, string][]).map(([id, label]) => (
                <TouchableOpacity
                  key={id}
                  onPress={() => switchTraining("heavy_weight", id)}
                  style={[styles.chip, adaptMode === id && { backgroundColor: COLORS.primary, borderColor: COLORS.primary }]}
                >
                  <Text style={{ color: adaptMode === id ? "#FFF" : COLORS.muted, fontWeight: "700", fontSize: 11 }}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.card}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={styles.title}>{plan ? plan.title : "Weight Training Session"}</Text>
                {plan && <Text style={{ color: COLORS.emerald, fontWeight: "700", fontSize: 12 }}>{plan.duration_min} min · ~{plan.estimated_calories} kcal</Text>}
              </View>
              {(plan?.exercises || []).map((ex: any) => (
                <View key={ex.exercise_id} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: COLORS.border }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: COLORS.text, fontWeight: "700", flex: 1, paddingRight: 8 }}>{ex.name}</Text>
                    <Text style={{ color: COLORS.emerald, fontWeight: "800", fontSize: 12 }}>{ex.sets} × {ex.reps}</Text>
                  </View>
                  <Text style={styles.muted}>Load: {ex.recommended_for_user || "Calibrated by level"} · Prime: {ex.primary_muscle}</Text>
                  <Text style={[styles.muted, { marginTop: 3 }]}>How: {(ex.how_to_perform || [])[1] || (ex.form_cues || [])[0] || ""}</Text>
                  {!!(ex.common_mistakes || [])[0] && (
                    <Text style={{ color: COLORS.rose, fontSize: 11, marginTop: 3 }}>
                      Fix: {ex.common_mistakes[0].mistake} → {ex.common_mistakes[0].fix}
                    </Text>
                  )}
                </View>
              ))}
              <TouchableOpacity
                style={[styles.btn, { marginTop: 14, alignItems: "center", opacity: busyAction ? 0.6 : 1 }]}
                disabled={busyAction}
                onPress={() => setFeedbackModalVisible(true)}
              >
                <Text style={{ color: "#032219", fontWeight: "800" }}>✓ Log Workout & Feedback</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* DIET TAB */}
        {tab === "diet" && (
          <View style={{ gap: 12 }}>
            <View style={styles.card}>
              <Text style={styles.title}>{translateText(appLanguage, "diet_builder_title")}</Text>
              <View style={styles.baselineBanner}>
                <Text style={{ color: COLORS.muted, fontSize: 12 }}>
                  Baseline: <Text style={{ color: COLORS.text, fontWeight: "700" }}>{String(dash.profile.body_type).toUpperCase()}</Text> ·{" "}
                  <Text style={{ color: COLORS.text, fontWeight: "700" }}>
                    {roundTo(Number(dash.profile.height_cm || 170), 1)} cm ({formatHeightImperial(Number(dash.profile.height_cm || 170))})
                  </Text>
                </Text>
              </View>

              <Text style={[styles.muted, { marginTop: 8 }]}>Country / Region</Text>
              <TouchableOpacity
                onPress={() => setCountryPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Region selector, selected ${formatCountryDisplay(country)}`}
                style={[styles.input, { flex: 0, justifyContent: "space-between", flexDirection: "row", alignItems: "center", marginVertical: 6 }]}
              >
                <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 13 }} numberOfLines={1}>
                  {formatCountryDisplay(country)}
                </Text>
                <Text style={styles.muted}>Search ▾</Text>
              </TouchableOpacity>

              <Text style={styles.muted}>Diet Preference</Text>
              <TouchableOpacity
                onPress={() => setDietPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Diet preference selector, selected ${formatDietDisplay(buildDietStoredValue(dietType, customDietNote))}`}
                style={[styles.input, { flex: 0, justifyContent: "space-between", flexDirection: "row", alignItems: "center", marginVertical: 6 }]}
              >
                <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 13 }} numberOfLines={1}>
                  {formatDietDisplay(buildDietStoredValue(dietType, customDietNote))}
                </Text>
                <Text style={styles.muted}>Select ▾</Text>
              </TouchableOpacity>
              {dietType === "other" && (
                <TextInput
                  value={customDietNote}
                  onChangeText={setCustomDietNote}
                  placeholder="Enter custom dietary pattern"
                  placeholderTextColor={COLORS.muted}
                  maxLength={56}
                  style={[styles.input, { flex: 0, marginBottom: 6 }]}
                />
              )}
              <Text style={[styles.muted, { marginBottom: 4 }]}>{DIET_SAFETY_DISCLAIMER}</Text>

              <View style={{ flexDirection: "row", gap: 8, marginTop: 6, alignItems: "center" }}>
                <Text style={styles.muted}>Weight ({weightUnit}):</Text>
                <TextInput
                  value={weightInput}
                  onChangeText={handleWeightInputChange}
                  keyboardType="decimal-pad"
                  placeholder={`Weight ${weightUnit}`}
                  placeholderTextColor={COLORS.muted}
                  style={styles.input}
                />
                <View style={{ flexDirection: "row", gap: 4 }}>
                  {(["kg", "lb"] as const).map((unit) => (
                    <TouchableOpacity
                      key={unit}
                      onPress={() => toggleWeightUnit(unit)}
                      style={[styles.chip, weightUnit === unit && styles.chipActive]}
                    >
                      <Text style={{ color: weightUnit === unit ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 11 }}>
                        {unit.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <TouchableOpacity style={[styles.primaryBtn, { marginTop: 12, opacity: busyAction ? 0.6 : 1 }]} disabled={busyAction} onPress={buildCustomDiet}>
                <Text style={styles.primaryBtnText}>{translateText(appLanguage, "update_diet_plan")}</Text>
              </TouchableOpacity>
            </View>

            {/* S2-03: Indian & Global Food Search with Household Portions (katori, roti, bowl) */}
            <View style={styles.card}>
              <Text style={styles.title}>{translateText(appLanguage, "food_search_title")}</Text>
              <Text style={styles.muted}>{translateText(appLanguage, "food_search_hint")}</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                <TextInput
                  value={foodQuery}
                  onChangeText={setFoodQuery}
                  placeholder="Search dosa, dal, roti, khichdi, curd, paneer..."
                  placeholderTextColor={COLORS.muted}
                  style={styles.input}
                />
                <TouchableOpacity style={styles.btn} onPress={() => searchFoodsCatalog()} disabled={busyAction}>
                  <Text style={{ color: "#032219", fontWeight: "800" }}>Search</Text>
                </TouchableOpacity>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8, alignItems: "center" }}>
                <TouchableOpacity
                  onPress={() => {
                    const next = !foodDietFilter;
                    setFoodDietFilter(next);
                    searchFoodsCatalog(foodQuery, next);
                  }}
                  style={[styles.chip, foodDietFilter && styles.chipActive]}
                >
                  <Text style={{ color: foodDietFilter ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 11 }}>
                    {foodDietFilter ? translateText(appLanguage, "my_diet_only") : translateText(appLanguage, "all_diets")}
                  </Text>
                </TouchableOpacity>
                {HOUSEHOLD_PORTION_PRESETS.map((preset) => {
                  const active = foodMultiplier === preset.multiplier;
                  return (
                    <TouchableOpacity
                      key={preset.label}
                      onPress={() => setFoodMultiplier(preset.multiplier)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={{ color: active ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 11 }}>
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {foodResults.length === 0 ? (
                <Text style={[styles.muted, { marginTop: 8 }]}>No matching foods found. Try switching to All Foods or searching a staple.</Text>
              ) : (
                <View style={{ marginTop: 8 }}>
                  {foodResults.slice(0, 6).map((item: any) => (
                    <View
                      key={item.id}
                      style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: COLORS.border, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 13 }}>{item.name}</Text>
                        <Text style={styles.muted}>
                          {foodMultiplier}× {item.serving_label} · {Math.round(Number(item.calories_kcal || 0) * foodMultiplier)} kcal · P{" "}
                          {roundTo(Number(item.protein_g || 0) * foodMultiplier, 1)}g
                        </Text>
                      </View>
                      <TouchableOpacity style={styles.chip} onPress={() => logFoodCatalogItem(item)} disabled={busyAction}>
                        <Text style={{ color: COLORS.emerald, fontWeight: "800", fontSize: 11 }}>+ Log</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* NEW-05 (S2-03): Eating Out Smart Swaps & Visual Household Portion Reference */}
            {eatingOutData && (
              <View style={styles.card}>
                <Text style={styles.title}>{translateText(appLanguage, "eating_out_title")}</Text>
                <Text style={styles.muted}>{translateText(appLanguage, "eating_out_hint")}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 8 }}>
                  {(eatingOutData.categories || []).map((cat: any) => {
                    const active = eatingOutCat === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => selectEatingOutCategory(cat.id)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={{ color: active ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 11 }}>{cat.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                {(eatingOutData.swaps || []).slice(0, 4).map((sw: any) => (
                  <View key={sw.id} style={{ padding: 10, borderRadius: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, marginTop: 6, gap: 3 }}>
                    <Text style={{ color: COLORS.amber, fontSize: 11, fontWeight: "800" }}>Instead of: {sw.avoid_or_heavy}</Text>
                    <Text style={{ color: COLORS.emerald, fontSize: 13, fontWeight: "800" }}>Choose: {sw.smart_swap}</Text>
                    <Text style={styles.muted}>
                      ~{sw.est_kcal} kcal · P {sw.est_protein_g}g · {sw.serving_note}
                    </Text>
                    <Text style={{ color: COLORS.text, fontSize: 11 }}>{sw.why_better}</Text>
                  </View>
                ))}
                {(eatingOutData.household_portions || []).length > 0 && (
                  <View style={[styles.baselineBanner, { marginTop: 10 }]}>
                    <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 11, marginBottom: 4 }}>Indian Portion Visual Guide</Text>
                    {(eatingOutData.household_portions || []).map((hp: any) => (
                      <Text key={hp.unit} style={styles.muted}>
                        • {hp.unit} = {hp.metric} ({hp.examples})
                      </Text>
                    ))}
                    <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>{eatingOutData.disclaimer}</Text>
                  </View>
                )}
              </View>
            )}

            {dietPlan && (
              <View style={styles.card}>
                <Text style={styles.title}>{dietPlan.country_name} · {dietPlan.diet_type.toUpperCase()} ({dietPlan.metabolic_profile.daily_calorie_target} kcal)</Text>
                {(dietPlan.meals || []).map((m: any) => (
                  <View key={m.meal_slot} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: COLORS.border, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.emerald, fontWeight: "700", fontSize: 11 }}>{m.meal_slot.toUpperCase()}</Text>
                      <Text style={{ color: COLORS.text, fontWeight: "700" }}>{m.food_name}</Text>
                      <Text style={styles.muted}>{m.calories_kcal} kcal · P {m.protein_g}g · C {m.carbs_g}g · F {m.fat_g}g</Text>
                    </View>
                    <TouchableOpacity style={styles.chip} onPress={() => logPlannedMeal(m)}>
                      <Text style={{ color: COLORS.emerald, fontWeight: "800", fontSize: 11 }}>+ Log</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.title}>{translateText(appLanguage, "quick_meal_estimator")}</Text>
              <Text style={styles.muted}>Rule-based Indian/global plate estimator (confirm before logging).</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                <TextInput value={snapInput} onChangeText={setSnapInput} placeholder="e.g. 2 roti dal paneer" placeholderTextColor={COLORS.muted} style={styles.input} />
                <TouchableOpacity style={styles.btn} onPress={analyzeSnapText}>
                  <Text style={{ color: "#032219", fontWeight: "800" }}>Estimate</Text>
                </TouchableOpacity>
              </View>
              {snapPreview && (
                <View style={{ marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: COLORS.surface, gap: 4 }}>
                  <Text style={{ color: COLORS.text, fontWeight: "700" }}>{snapPreview.summary_name}</Text>
                  <Text style={styles.muted}>
                    {snapPreview.calories_kcal} kcal · P {snapPreview.protein_g}g · C {snapPreview.carbs_g}g · F {snapPreview.fat_g}g
                  </Text>
                  <TouchableOpacity
                    style={[styles.btn, { marginTop: 6, alignItems: "center" }]}
                    onPress={() =>
                      logPlannedMeal({
                        meal_slot: snapPreview.meal_slot || "lunch",
                        food_name: snapPreview.summary_name,
                        calories_kcal: snapPreview.calories_kcal,
                        protein_g: snapPreview.protein_g,
                        carbs_g: snapPreview.carbs_g,
                        fat_g: snapPreview.fat_g,
                      })
                    }
                  >
                    <Text style={{ color: "#032219", fontWeight: "800" }}>{translateText(appLanguage, "confirm_log_meal")}</Text>
                  </TouchableOpacity>
                </View>
              )}
              {todayMeals.length > 0 && (
                <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: COLORS.border }}>
                  <Text style={styles.muted}>Logged today: {todayMeals.length} meal(s)</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* COACH TAB */}
        {tab === "coach" && (
          <View style={styles.card}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <Text style={styles.title}>FitHub AI Coach</Text>
              {coachQuota && (
                <Text style={{ color: COLORS.primary, fontSize: 11, fontWeight: "800" }}>
                  {coachQuota.unlimited ? "PRO UNLIMITED" : `${coachQuota.remaining}/${coachQuota.limit} LEFT TODAY`}
                </Text>
              )}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {["15-min workout today", "High-protein veg meal", "Yoga & recovery"].map((q) => (
                <TouchableOpacity key={q} style={styles.chip} onPress={() => sendCoachMessage(q)}>
                  <Text style={styles.chipText}>{q}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {messages.map((m, idx) => (
              <View
                key={idx}
                style={{
                  backgroundColor: m.sender === "user" ? COLORS.primary : COLORS.surface,
                  padding: 12,
                  borderRadius: 12,
                  marginTop: 8,
                }}
              >
                <Text style={{ color: "#F8FAFC", lineHeight: 19 }}>{m.message}</Text>
              </View>
            ))}
            <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
              <TextInput value={coachInput} onChangeText={setCoachInput} placeholder="Ask FitHub Coach..." placeholderTextColor={COLORS.muted} style={styles.input} />
              <TouchableOpacity style={styles.primaryBtnSmall} onPress={() => sendCoachMessage()}>
                <Text style={{ color: "#FFF", fontWeight: "800" }}>Send</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* PROFILE TAB */}
        {tab === "profile" && (
          <View style={{ gap: 12 }}>
            {dash.athlete_score_summary && (
              <AthleteScoreCard
                data={dash.athlete_score_summary}
                titleLabel={translateText(appLanguage, "athlete_score_title")}
                digestTitleLabel={translateText(appLanguage, "weekly_digest_title")}
              />
            )}
            <View style={styles.card}>
              <Text style={styles.title}>Permanent Baseline</Text>
              <Text style={styles.muted}>Gender and body type were captured during onboarding and stay read-only to keep your physiological model consistent.</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                <View
                  accessible
                  accessibilityState={{ disabled: true }}
                  accessibilityLabel={`Gender ${String(dash.profile.gender).replace(/_/g, " ")}, set during onboarding`}
                  style={styles.readOnlyChip}
                >
                  <Text style={styles.readOnlyChipLabel}>Gender</Text>
                  <Text style={styles.readOnlyChipVal}>{String(dash.profile.gender).replace(/_/g, " ")}</Text>
                  <Text style={styles.readOnlyChipHint}>Set during onboarding</Text>
                </View>
                <View
                  accessible
                  accessibilityState={{ disabled: true }}
                  accessibilityLabel={`Body Type ${dash.profile.body_type}, set during onboarding`}
                  style={styles.readOnlyChip}
                >
                  <Text style={styles.readOnlyChipLabel}>Body Type</Text>
                  <Text style={styles.readOnlyChipVal}>{dash.profile.body_type}</Text>
                  <Text style={styles.readOnlyChipHint}>Set during onboarding</Text>
                </View>
              </View>

              <View style={styles.heightRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.readOnlyChipLabel}>Height</Text>
                  <Text style={[styles.readOnlyChipVal, { marginTop: 2 }]}>
                    {roundTo(Number(dash.profile.height_cm || 170), 1)} cm · {formatHeightImperial(Number(dash.profile.height_cm || 170))}
                  </Text>
                  <Text style={styles.readOnlyChipHint}>Used for BMR, BMI & daily macro targets</Text>
                </View>
                <TouchableOpacity style={styles.primaryBtnSmall} onPress={openEditHeightModal}>
                  <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 12 }}>Edit Height</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.card, { gap: 10 }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={styles.title}>Editable Profile & Preferences</Text>
                <View style={{ flexDirection: "row", gap: 4 }}>
                  {(["kg", "lb"] as const).map((unit) => (
                    <TouchableOpacity
                      key={unit}
                      onPress={() => toggleWeightUnit(unit)}
                      style={[styles.chip, { minHeight: 32, paddingVertical: 5, paddingHorizontal: 10 }, weightUnit === unit && styles.chipActive]}
                    >
                      <Text style={{ color: weightUnit === unit ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 11 }}>
                        {unit.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.muted}>Age</Text>
                  <TextInput value={ageInput} onChangeText={setAgeInput} keyboardType="number-pad" style={[styles.input, { flex: 0, marginTop: 4 }]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.muted}>Weight ({weightUnit})</Text>
                  <TextInput value={weightInput} onChangeText={handleWeightInputChange} keyboardType="decimal-pad" style={[styles.input, { flex: 0, marginTop: 4 }]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.muted}>Target ({weightUnit})</Text>
                  <TextInput value={targetWeightInput} onChangeText={handleTargetWeightInputChange} keyboardType="decimal-pad" style={[styles.input, { flex: 0, marginTop: 4 }]} />
                </View>
              </View>

              <Text style={styles.muted}>Country / Region & Diet Preference</Text>
              <TouchableOpacity
                onPress={() => setCountryPickerOpen(true)}
                style={[styles.input, { flex: 0, justifyContent: "space-between", flexDirection: "row", alignItems: "center" }]}
              >
                <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 13 }} numberOfLines={1}>
                  {formatCountryDisplay(country)}
                </Text>
                <Text style={styles.muted}>Change ▾</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setDietPickerOpen(true)}
                style={[styles.input, { flex: 0, justifyContent: "space-between", flexDirection: "row", alignItems: "center" }]}
              >
                <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 13 }} numberOfLines={1}>
                  {formatDietDisplay(buildDietStoredValue(dietType, customDietNote))}
                </Text>
                <Text style={styles.muted}>Change ▾</Text>
              </TouchableOpacity>
              {dietType === "other" && (
                <TextInput
                  value={customDietNote}
                  onChangeText={setCustomDietNote}
                  placeholder="Enter custom dietary pattern"
                  placeholderTextColor={COLORS.muted}
                  maxLength={56}
                  style={[styles.input, { flex: 0 }]}
                />
              )}

              <Text style={styles.muted}>Primary Goal</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {["fat_loss", "recomposition", "muscle_gain", "endurance", "flexibility", "general_fitness"].map((g) => (
                  <TouchableOpacity key={g} onPress={() => setPrimaryGoal(g)} style={[styles.chip, primaryGoal === g && styles.chipActive]}>
                    <Text style={{ color: primaryGoal === g ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>{g.replace(/_/g, " ")}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.muted}>Fitness Level</Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {(["beginner", "intermediate", "advanced"] as FitnessLevelCode[]).map((lvl) => (
                  <TouchableOpacity key={lvl} onPress={() => setFitnessLevel(lvl)} style={[styles.chip, fitnessLevel === lvl && styles.chipActive]}>
                    <Text style={{ color: fitnessLevel === lvl ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>{lvl}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                <Text style={styles.muted}>Training days / week: {daysPerWeek}</Text>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <TouchableOpacity style={styles.chip} onPress={() => setDaysPerWeek((d) => Math.max(1, d - 1))}>
                    <Text style={styles.chipText}>-</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.chip} onPress={() => setDaysPerWeek((d) => Math.min(7, d + 1))}>
                    <Text style={styles.chipText}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => setRemindersEnabled((v) => !v)}
                style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 }}
              >
                <Text style={{ color: COLORS.text, fontWeight: "700" }}>Training Reminders</Text>
                <Text style={{ color: remindersEnabled ? COLORS.emerald : COLORS.muted, fontWeight: "800" }}>
                  {remindersEnabled ? "ON ✓" : "OFF"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.primaryBtn, { opacity: busyAction ? 0.6 : 1 }]} disabled={busyAction} onPress={saveEditableProfile}>
                <Text style={styles.primaryBtnText}>Save Profile Changes</Text>
              </TouchableOpacity>
            </View>

            {/* 90-DAY CONSISTENCY CHALLENGE CARD */}
            <View style={[styles.card, { gap: 8 }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={styles.title}>90-Day Consistency Challenge</Text>
                <Text style={{ color: COLORS.emerald, fontWeight: "800", fontSize: 11 }}>30 DAYS PRO REWARD</Text>
              </View>
              <Text style={styles.muted}>
                Rule: Complete {challenge90?.rules?.planned_workouts_per_week ?? daysPerWeek} workout day(s) per 7-day week for 90 days. Up to{" "}
                {challenge90?.rules?.allowed_rest_days_per_week ?? Math.max(0, 7 - daysPerWeek)} planned rest day(s)/week count safely; exceeding weekly rest fails cleanly.
              </Text>
              {challenge90?.enrolled ? (
                <View style={{ gap: 6, marginTop: 4 }}>
                  <View style={styles.baselineBanner}>
                    <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 14 }}>
                      Day {challenge90.current_day} of {challenge90.total_days} · {String(challenge90.status).toUpperCase()}
                    </Text>
                    <Text style={styles.muted}>
                      Started {challenge90.start_date} · Workout days: {challenge90.completed_workout_days} · Rest days: {challenge90.planned_rest_days_used} · Remaining:{" "}
                      {challenge90.remaining_days} · Next milestone: Day {challenge90.next_milestone}
                    </Text>
                    <Text style={{ color: COLORS.primary, fontWeight: "700", fontSize: 12, marginTop: 4 }}>
                      Reward status: {challenge90.reward_display}
                      {challenge90.reward_expires_at ? ` (expires ${String(challenge90.reward_expires_at).slice(0, 10)})` : ""}
                    </Text>
                    {!!challenge90.failure_reason && (
                      <Text style={{ color: COLORS.rose, fontSize: 12, marginTop: 4 }}>{challenge90.failure_reason}</Text>
                    )}
                  </View>
                  {challenge90.reward_status === "available" && (
                    <TouchableOpacity style={[styles.btn, { alignItems: "center" }]} onPress={claimConsistency90Reward} disabled={busyAction}>
                      <Text style={{ color: "#032219", fontWeight: "800" }}>Claim 30-Day FitHub Pro Reward</Text>
                    </TouchableOpacity>
                  )}
                  {challenge90.status === "failed" && (
                    <TouchableOpacity style={styles.outlineBtn} onPress={() => startOrRestartConsistency90(true)} disabled={busyAction}>
                      <Text style={{ color: COLORS.text, fontWeight: "700" }}>Restart 90-Day Challenge</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                <TouchableOpacity style={[styles.primaryBtn, { marginTop: 4 }]} onPress={() => startOrRestartConsistency90(false)} disabled={busyAction}>
                  <Text style={styles.primaryBtnText}>Start 90-Day Challenge</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* 5-CATEGORY BADGES & ACHIEVEMENTS */}
            <View style={[styles.card, { gap: 10 }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={styles.title}>Badges & Achievements</Text>
                <Text style={styles.muted}>
                  {badgesPayload?.summary?.earned_count ?? 0}/{badgesPayload?.summary?.total_count ?? 0} Earned
                </Text>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <TouchableOpacity onPress={() => setBadgeCatFilter("all")} style={[styles.chip, badgeCatFilter === "all" && styles.chipActive]}>
                  <Text style={{ color: badgeCatFilter === "all" ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>All (5)</Text>
                </TouchableOpacity>
                {(badgesPayload?.categories || []).map((cat: any) => (
                  <TouchableOpacity
                    key={cat.category}
                    onPress={() => setBadgeCatFilter(cat.category)}
                    style={[styles.chip, badgeCatFilter === cat.category && styles.chipActive]}
                  >
                    <Text style={{ color: badgeCatFilter === cat.category ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>
                      {cat.label} ({cat.earned_count}/{cat.total_count})
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {(badgesPayload?.categories || [])
                .filter((c: any) => badgeCatFilter === "all" || c.category === badgeCatFilter)
                .flatMap((c: any) => c.badges || [])
                .map((b: any) => (
                  <TouchableOpacity
                    key={b.id}
                    onPress={() => setSelectedBadge(b)}
                    accessibilityLabel={`${b.name}, category ${b.category_label}, ${b.earned ? "Earned" : "Locked"}`}
                    style={[
                      styles.readOnlyChip,
                      {
                        flex: 0,
                        borderColor: b.earned ? COLORS.emerald : COLORS.border,
                        opacity: b.earned ? 1 : 0.78,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 13, flex: 1 }}>{b.name}</Text>
                      <Text style={{ color: b.earned ? COLORS.emerald : COLORS.muted, fontWeight: "800", fontSize: 10, textTransform: "uppercase" }}>
                        {b.earned ? `EARNED · ${b.tier}` : "LOCKED"}
                      </Text>
                    </View>
                    <Text style={styles.muted}>{b.category_label} · {b.criteria_label}</Text>
                    <Text style={{ color: COLORS.primary, fontSize: 11, fontWeight: "700", marginTop: 4 }}>
                      Progress: {b.progress_value} / {b.target_value} ({b.progress_pct}%)
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>

            {/* NOTIFICATIONS, QUIET HOURS & ALERTS INBOX */}
            <View style={[styles.card, { gap: 10 }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={styles.title}>Notifications & Quiet Hours</Text>
                <TouchableOpacity style={styles.chip} onPress={() => setNotifInboxVisible(true)}>
                  <Text style={{ color: COLORS.primary, fontWeight: "800", fontSize: 11 }}>
                    Inbox ({notifData?.unread_count ?? 0})
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.muted}>
                Local reminder permissions protect your schedule and avoid rest days or quiet hours. Remote push notifications are currently planned (not configured).
              </Text>
              <View style={styles.baselineBanner}>
                <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 12 }}>
                  OS Permission: {String(notifPrefs.os_permission_status).toUpperCase()} · {scheduleStateText}
                </Text>
                {notifPrefs.os_permission_status !== "granted" && (
                  <TouchableOpacity style={[styles.primaryBtnSmall, { marginTop: 8, alignSelf: "flex-start" }]} onPress={handleEnableLocalNotificationPermission}>
                    <Text style={{ color: "#FFF", fontWeight: "800", fontSize: 12 }}>Allow Local Reminders</Text>
                  </TouchableOpacity>
                )}
              </View>

              {([
                ["master_enabled", "Master Notifications"],
                ["workout_reminders_enabled", "Workout & Streak Reminders"],
                ["pr_milestones_enabled", "PRs & Workout Milestones"],
                ["weekly_recap_enabled", "Weekly Progress Summary"],
                ["reward_alerts_enabled", "Challenge Reward Status"],
                ["challenge_activity_enabled", "Challenge Group Aggregate Updates"],
                ["lock_screen_private_details", "Show Private Details on Lock Screen"],
              ] as [keyof NotificationPrefsState, string][]).map(([key, label]) => {
                const enabled = Boolean(notifPrefs[key]);
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => updateNotificationPreferencePatch({ [key]: !enabled })}
                    style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6 }}
                  >
                    <Text style={{ color: COLORS.text, fontWeight: "600", fontSize: 13, flex: 1, paddingRight: 8 }}>{label}</Text>
                    <Text style={{ color: enabled ? COLORS.emerald : COLORS.muted, fontWeight: "800", fontSize: 12 }}>
                      {enabled ? "ON" : "OFF"}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.muted}>Reminder Hour (0–23)</Text>
                  <TextInput value={reminderHourInput} onChangeText={setReminderHourInput} keyboardType="number-pad" style={[styles.input, { flex: 0, marginTop: 4 }]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.muted}>Minute (0–59)</Text>
                  <TextInput value={reminderMinInput} onChangeText={setReminderMinInput} keyboardType="number-pad" style={[styles.input, { flex: 0, marginTop: 4 }]} />
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.muted}>Quiet Start (HH:MM)</Text>
                  <TextInput value={quietStartInput} onChangeText={setQuietStartInput} style={[styles.input, { flex: 0, marginTop: 4 }]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.muted}>Quiet End (HH:MM)</Text>
                  <TextInput value={quietEndInput} onChangeText={setQuietEndInput} style={[styles.input, { flex: 0, marginTop: 4 }]} />
                </View>
              </View>
              <TouchableOpacity style={styles.outlineBtn} onPress={saveNotificationScheduleSettings} disabled={busyAction}>
                <Text style={{ color: COLORS.text, fontWeight: "700" }}>Save Reminder & Quiet Hours</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.title}>Gym Pass & Subscription</Text>
              {gymSponsorship ? (
                <View style={{ marginTop: 8, padding: 10, borderRadius: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.emerald }}>
                  <Text style={{ color: COLORS.emerald, fontWeight: "800" }}>Sponsored Free by {gymSponsorship.gym_name}</Text>
                  <Text style={styles.muted}>Tier: {gymSponsorship.included_tier.toUpperCase()} · Code: {gymSponsorship.pass_code_used || "DIRECT"}</Text>
                </View>
              ) : (
                <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                  <TextInput
                    value={gymCodeInput}
                    onChangeText={setGymCodeInput}
                    autoCapitalize="characters"
                    placeholder="Enter Gym Member Pass Code"
                    placeholderTextColor={COLORS.muted}
                    style={styles.input}
                  />
                  <TouchableOpacity style={styles.btn} onPress={() => redeemGymCode(false)}>
                    <Text style={{ color: "#032219", fontWeight: "700" }}>Claim</Text>
                  </TouchableOpacity>
                </View>
              )}
              <TouchableOpacity style={[styles.btn, { marginTop: 12, alignItems: "center" }]} onPress={() => openUpgrade("Compare Free vs Pro AutoPay")}>
                <Text style={{ color: "#032219", fontWeight: "800" }}>FitHub Pro · ₹99/mo or ₹1,099/yr</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.outlineBtn, { marginTop: 10 }]} onPress={signOut}>
                <Text style={{ color: COLORS.rose, fontWeight: "700" }}>{translateText(appLanguage, "sign_out")}</Text>
              </TouchableOpacity>
            </View>

            {/* Privacy Consent, Language (EN/HI), DPDP Export & Account Deletion (S2-04) */}
            <View style={[styles.card, { gap: 10 }]}>
              <Text style={styles.title}>{translateText(appLanguage, "privacy_title")}</Text>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 13 }}>{translateText(appLanguage, "app_language_label")}</Text>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const active = appLanguage === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => changeAppLanguage(opt.id)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={{ color: active ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 12 }}>{opt.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <Text style={styles.muted}>
                Active Engine: {mlReadiness?.active_engine || "rules-wt-v1.0"} · ML Model:{" "}
                {mlReadiness?.ml_active ? "Active" : "Disabled (rules-based baseline active)"}
              </Text>
              {mlReadiness?.measured_dataset && (
                <Text style={styles.muted}>
                  Consented ML pool: {mlReadiness.measured_dataset.consented_users} users ·{" "}
                  {mlReadiness.measured_dataset.consented_feedback_events} feedback events
                </Text>
              )}
              <TouchableOpacity
                onPress={async () => {
                  const next = !mlTrainingConsent;
                  setMlTrainingConsent(next);
                  await apiRequest("/api/v1/profile", {
                    method: "PATCH",
                    body: JSON.stringify({ ml_training_consent: next }),
                  }).catch(() => null);
                  await refreshAll();
                }}
                style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6 }}
              >
                <Text style={{ color: COLORS.text, fontWeight: "600", fontSize: 13, flex: 1, paddingRight: 8 }}>
                  Opt-In: Anonymized ML Model Training
                </Text>
                <Text style={{ color: mlTrainingConsent ? COLORS.emerald : COLORS.muted, fontWeight: "800" }}>
                  {mlTrainingConsent ? "ON" : "OFF"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.outlineBtn, { borderColor: COLORS.primary }]}
                onPress={handleExportOwnData}
                disabled={busyAction}
              >
                <Text style={{ color: COLORS.primary, fontWeight: "700" }}>{translateText(appLanguage, "export_my_data")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.outlineBtn, { borderColor: COLORS.rose }]}
                onPress={() => setDeleteConfirmVisible(true)}
              >
                <Text style={{ color: COLORS.rose, fontWeight: "700" }}>{translateText(appLanguage, "delete_account_btn")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Lifted Bottom Tab Dock */}
      <View style={[styles.nav, { marginBottom: bottomInset }]}>
        {(["today", "train", "diet", "coach", "profile"] as TabId[]).map((t) => {
          const active = tab === t;
          return (
            <TouchableOpacity
              key={t}
              onPress={() => setTab(t)}
              activeOpacity={0.75}
              style={[styles.navItem, active && styles.navItemActive]}
            >
              <Text style={{ color: active ? COLORS.primary : COLORS.muted, fontWeight: active ? "800" : "700", fontSize: 11, textTransform: "uppercase" }}>
                {translateText(appLanguage, `tab_${t}` as any)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Searchable ISO Country Modal (250 countries) */}
      <SearchableSelectModal
        visible={countryPickerOpen}
        title="Select Country / Region"
        searchPlaceholder="Search country name or ISO code..."
        items={countryItems}
        selectedId={country}
        emptyMessage="No matching country found."
        onSelect={(item) => {
          setCountry(item.id);
          setCountryPickerOpen(false);
        }}
        onClose={() => setCountryPickerOpen(false)}
      />

      {/* Searchable Organized Diet Modal */}
      <SearchableSelectModal
        visible={dietPickerOpen}
        title="Select Diet Preference"
        searchPlaceholder="Search diet pattern..."
        items={dietItems}
        selectedId={dietType}
        helperBanner={DIET_SAFETY_DISCLAIMER}
        emptyMessage="No matching diet option. Select Other / Custom."
        onSelect={(item) => {
          setDietType(item.id);
          if (item.id !== "other") {
            setCustomDietNote("");
          }
          setDietPickerOpen(false);
        }}
        onClose={() => setDietPickerOpen(false)}
      />

      {/* Workout Completion & Quick Feedback Modal */}
      <Modal visible={feedbackModalVisible} transparent animationType="slide" onRequestClose={() => setFeedbackModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "flex-end" }}>
          <View style={[styles.card, { borderColor: COLORS.primary, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: bottomInset + 16, gap: 10 }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={[styles.title, { fontSize: 18 }]}>Log Weight Training Session</Text>
              <TouchableOpacity onPress={() => setFeedbackModalVisible(false)} style={{ padding: 6 }}>
                <Text style={{ color: COLORS.muted, fontSize: 18, fontWeight: "700" }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.muted}>Quick optional feedback safely tunes future progression.</Text>

            <Text style={styles.muted}>Completion</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["completed", "partial"] as const).map((st) => (
                <TouchableOpacity key={st} onPress={() => setFbCompletionStatus(st)} style={[styles.chip, fbCompletionStatus === st && styles.chipActive]}>
                  <Text style={{ color: fbCompletionStatus === st ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 12 }}>
                    {st === "completed" ? "Completed" : "Partially Completed"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.muted}>Perceived Difficulty</Text>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              {([
                ["too_easy", "Too Easy"],
                ["appropriate", "Just Right"],
                ["too_difficult", "Too Difficult"],
              ] as const).map(([val, lbl]) => (
                <TouchableOpacity key={val} onPress={() => setFbDifficulty(val)} style={[styles.chip, fbDifficulty === val && styles.chipActive]}>
                  <Text style={{ color: fbDifficulty === val ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 12 }}>{lbl}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.muted}>Working Load Used (optional kg)</Text>
            <TextInput
              value={fbWeightInput}
              onChangeText={setFbWeightInput}
              keyboardType="decimal-pad"
              placeholder="e.g. 20 (optional)"
              placeholderTextColor={COLORS.muted}
              style={[styles.input, { flex: 0 }]}
            />

            <TouchableOpacity
              onPress={() => setFbPainFlag((v) => !v)}
              style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6 }}
            >
              <Text style={{ color: fbPainFlag ? COLORS.rose : COLORS.text, fontWeight: "700" }}>
                Report Pain / Discomfort (auto-substitutes exercise)
              </Text>
              <Text style={{ color: fbPainFlag ? COLORS.rose : COLORS.muted, fontWeight: "800" }}>
                {fbPainFlag ? "YES" : "NO"}
              </Text>
            </TouchableOpacity>

            <TextInput
              value={fbNotes}
              onChangeText={setFbNotes}
              placeholder="Optional note (keep it short)"
              placeholderTextColor={COLORS.muted}
              maxLength={200}
              style={[styles.input, { flex: 0 }]}
            />

            <TouchableOpacity style={[styles.primaryBtn, { opacity: busyAction ? 0.6 : 1 }]} disabled={busyAction} onPress={submitWorkoutWithFeedback}>
              <Text style={styles.primaryBtnText}>{busyAction ? "Saving..." : "Save Workout & Feedback"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Confirm Account Deletion Modal */}
      <Modal visible={deleteConfirmVisible} transparent animationType="fade" onRequestClose={() => setDeleteConfirmVisible(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "center", padding: 20 }}>
          <View style={[styles.card, { borderColor: COLORS.rose, gap: 12 }]}>
            <Text style={[styles.title, { color: COLORS.rose }]}>Delete Account Permanently?</Text>
            <Text style={styles.muted}>
              This removes your FitHub account, workout plans, logs, and excludes future data from model readiness cohorts. This cannot be undone.
            </Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setDeleteConfirmVisible(false)}>
                <Text style={{ color: COLORS.text, fontWeight: "700" }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { flex: 1, backgroundColor: COLORS.rose }]} onPress={handleDeleteOwnAccount} disabled={busyAction}>
                <Text style={styles.primaryBtnText}>Confirm Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Badge Detail Modal */}
      <Modal visible={Boolean(selectedBadge)} transparent animationType="fade" onRequestClose={() => setSelectedBadge(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.78)", justifyContent: "center", padding: 20 }}>
          {selectedBadge && (
            <View style={[styles.card, { borderColor: selectedBadge.earned ? COLORS.emerald : COLORS.border, gap: 10 }]}>
              <Text style={{ color: COLORS.primary, fontWeight: "800", fontSize: 11, textTransform: "uppercase" }}>
                {selectedBadge.category_label} · {selectedBadge.tier}
              </Text>
              <Text style={[styles.title, { fontSize: 19 }]}>{selectedBadge.name}</Text>
              <Text style={{ color: COLORS.text, fontSize: 13 }}>{selectedBadge.description}</Text>
              <View style={styles.baselineBanner}>
                <Text style={styles.muted}>Criteria: {selectedBadge.criteria_label}</Text>
                <Text style={{ color: selectedBadge.earned ? COLORS.emerald : COLORS.text, fontWeight: "800", marginTop: 4 }}>
                  {selectedBadge.earned
                    ? `Earned on ${String(selectedBadge.earned_at || "").slice(0, 10)}`
                    : `Progress: ${selectedBadge.progress_value} / ${selectedBadge.target_value} (${selectedBadge.progress_pct}%)`}
                </Text>
                {!!selectedBadge.source_event_id && (
                  <Text style={[styles.muted, { marginTop: 2 }]}>Source event: {selectedBadge.source_event_id}</Text>
                )}
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={() => setSelectedBadge(null)}>
                <Text style={styles.primaryBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>

      {/* Notifications Inbox Modal */}
      <Modal visible={notifInboxVisible} transparent animationType="slide" onRequestClose={() => setNotifInboxVisible(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "flex-end" }}>
          <View style={[styles.card, { borderColor: COLORS.primary, maxHeight: "80%", borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: bottomInset + 16 }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <Text style={[styles.title, { fontSize: 18 }]}>FitHub Alerts Inbox</Text>
              <TouchableOpacity onPress={() => setNotifInboxVisible(false)} style={{ minWidth: 36, minHeight: 36, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: COLORS.muted, fontWeight: "700", fontSize: 18 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 380 }}>
              {(notifData?.events || []).length === 0 ? (
                <Text style={styles.muted}>No verified activity notifications yet. Complete workouts, unlock PRs, or turn on reminders.</Text>
              ) : (
                (notifData?.events || []).map((ev: any) => (
                  <TouchableOpacity
                    key={ev.id}
                    onPress={() => openNotificationEvent(ev)}
                    style={{
                      paddingVertical: 10,
                      borderBottomWidth: 1,
                      borderColor: COLORS.border,
                      opacity: ev.read_at ? 0.65 : 1,
                    }}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ color: COLORS.text, fontWeight: "800", flex: 1 }}>{ev.title}</Text>
                      <Text style={{ color: COLORS.primary, fontSize: 10, fontWeight: "700" }}>{ev.delivery_status}</Text>
                    </View>
                    <Text style={styles.muted}>{ev.body}</Text>
                    <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 3 }}>
                      Tap to open {String(ev.deep_link_tab).toUpperCase()} tab {ev.read_at ? "· Read" : "· Unread"}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* DPDP Self-Service JSON Export Modal (S2-04) */}
      <Modal visible={exportModalVisible} transparent animationType="slide" onRequestClose={() => setExportModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "flex-end" }}>
          <View style={[styles.card, { borderColor: COLORS.primary, maxHeight: "82%", borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: bottomInset + 16, gap: 10 }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={[styles.title, { fontSize: 18 }]}>DPDP Data Export (JSON)</Text>
              <TouchableOpacity onPress={() => setExportModalVisible(false)} style={{ minWidth: 36, minHeight: 36, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: COLORS.muted, fontWeight: "700", fontSize: 18 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.muted}>
              Includes your profile, plans, workout logs, meal logs, habits, badges, and challenge ledger. Passwords and secrets are excluded.
            </Text>
            <ScrollView style={{ maxHeight: 300, backgroundColor: COLORS.surface, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: COLORS.border }}>
              <Text style={{ color: COLORS.text, fontSize: 11, fontFamily: "monospace" }}>{exportJsonText}</Text>
            </ScrollView>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                style={[styles.outlineBtn, { flex: 1 }]}
                onPress={() => setExportModalVisible(false)}
              >
                <Text style={{ color: COLORS.text, fontWeight: "700" }}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={() => {
                  Share.share({
                    title: "FitHub Personal Data Export (JSON)",
                    message: exportJsonText,
                  }).catch(() => null);
                }}
              >
                <Text style={styles.primaryBtnText}>Share / Save JSON</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Active 3-Phase Guided Workout Player (S1-02) */}
      <ActiveWorkoutModal
        visible={activeWorkoutVisible}
        session={activeWorkoutSession}
        weightUnit={weightUnit}
        busy={busyAction}
        onAdaptSession={handleAdaptPlanSession}
        onCompleteWorkout={handleGuidedWorkoutComplete}
        onClose={() => setActiveWorkoutVisible(false)}
      />

      {/* Weight Training Settings Modal (Relocated Equipment, Schedule & Safety) */}
      <WeightTrainingSettingsModal
        visible={weightSettingsOpen}
        saving={weightSettingsSaving}
        initialEquipment={availableEquipment}
        initialDaysPerWeek={daysPerWeek}
        initialDurationMin={preferredDurationMin}
        initialRestrictions={movementRestrictions}
        onClose={() => setWeightSettingsOpen(false)}
        onSave={saveWeightTrainingSettings}
      />

      {/* Edit Height Modal (with explicit impact confirmation) */}
      <Modal visible={heightModalVisible} transparent animationType="fade" onRequestClose={() => setHeightModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.78)", justifyContent: "center", padding: 20 }}>
          <View style={[styles.card, { borderColor: COLORS.primary, gap: 12 }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={[styles.title, { fontSize: 18, marginBottom: 0 }]}>
                {heightConfirmStep ? "Confirm Height Update" : "Edit Height"}
              </Text>
              <TouchableOpacity
                onPress={() => setHeightModalVisible(false)}
                style={{ minWidth: 36, minHeight: 36, alignItems: "center", justifyContent: "center" }}
              >
                <Text style={{ color: COLORS.muted, fontWeight: "700", fontSize: 18 }}>✕</Text>
              </TouchableOpacity>
            </View>

            {!heightConfirmStep ? (
              <>
                <Text style={styles.muted}>Choose your unit and enter your height between 100 and 240 cm.</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {(["cm", "ft"] as const).map((unit) => (
                    <TouchableOpacity
                      key={unit}
                      onPress={() => switchHeightEditUnit(unit)}
                      style={[styles.chip, heightEditUnit === unit && styles.chipActive]}
                    >
                      <Text style={{ color: heightEditUnit === unit ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 12 }}>
                        {unit === "cm" ? "CM" : "FT / IN"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {heightEditUnit === "cm" ? (
                  <View>
                    <Text style={styles.muted}>Height (cm)</Text>
                    <TextInput
                      value={heightCmInput}
                      onChangeText={handleHeightCmInputChange}
                      keyboardType="decimal-pad"
                      placeholder="170"
                      placeholderTextColor={COLORS.muted}
                      style={[styles.input, { flex: 0, marginTop: 6 }]}
                    />
                  </View>
                ) : (
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.muted}>Feet</Text>
                      <TextInput
                        value={heightFtInput}
                        onChangeText={(v) => handleHeightImperialInputChange(v, heightInInput)}
                        keyboardType="number-pad"
                        placeholder="5"
                        placeholderTextColor={COLORS.muted}
                        style={[styles.input, { flex: 0, marginTop: 6 }]}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.muted}>Inches</Text>
                      <TextInput
                        value={heightInInput}
                        onChangeText={(v) => handleHeightImperialInputChange(heightFtInput, v)}
                        keyboardType="decimal-pad"
                        placeholder="7"
                        placeholderTextColor={COLORS.muted}
                        style={[styles.input, { flex: 0, marginTop: 6 }]}
                      />
                    </View>
                  </View>
                )}

                {!!heightEditError && <Text style={{ color: COLORS.rose, fontSize: 12 }}>{heightEditError}</Text>}

                <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                  <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setHeightModalVisible(false)}>
                    <Text style={{ color: COLORS.text, fontWeight: "700" }}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }]} onPress={prepareHeightConfirmation}>
                    <Text style={styles.primaryBtnText}>Review Change</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <View style={styles.baselineBanner}>
                  <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 13 }}>
                    {roundTo(Number(dash?.profile?.height_cm || 170), 1)} cm ({formatHeightImperial(Number(dash?.profile?.height_cm || 170))})
                    {" -> "}
                    {canonicalHeightCm} cm ({formatHeightImperial(canonicalHeightCm)})
                  </Text>
                </View>
                <Text style={styles.muted}>
                  Updating your height recalculates your BMR, BMI, and daily calorie and macro targets. Your logged workouts and meal history will remain unchanged.
                </Text>
                {!!heightEditError && <Text style={{ color: COLORS.rose, fontSize: 12 }}>{heightEditError}</Text>}
                <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                  <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setHeightConfirmStep(false)} disabled={busyAction}>
                    <Text style={{ color: COLORS.text, fontWeight: "700" }}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setHeightModalVisible(false)} disabled={busyAction}>
                    <Text style={{ color: COLORS.muted, fontWeight: "700" }}>Cancel</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={[styles.primaryBtn, { opacity: busyAction ? 0.6 : 1 }]} onPress={confirmSaveHeight} disabled={busyAction}>
                  <Text style={styles.primaryBtnText}>{busyAction ? "Saving..." : "Confirm & Save Height"}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Pro Paywall Modal */}
      <Modal visible={paywallVisible} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "flex-end" }}>
          <View style={[styles.card, { borderColor: COLORS.primary, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: bottomInset + 16 }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <Text style={[styles.title, { fontSize: 18 }]}>Unlock FitHub Pro</Text>
              <TouchableOpacity onPress={() => setPaywallVisible(false)} style={{ minWidth: 40, minHeight: 40, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: COLORS.muted, fontWeight: "700", fontSize: 18 }}>✕</Text>
              </TouchableOpacity>
            </View>
            {!!payError && <Text style={{ color: COLORS.rose, fontSize: 12, marginBottom: 6 }}>{payError}</Text>}
            {plans.map((pl) => {
              const active = selectedPlanId === pl.id;
              const priceLabel = pl.price_inr > 0 ? `₹${pl.price_inr}/${pl.billing_cycle === "annual" ? "yr" : "mo"}` : "₹0 Free";
              return (
                <TouchableOpacity
                  key={pl.id}
                  onPress={() => setSelectedPlanId(pl.id)}
                  style={{
                    padding: 12,
                    backgroundColor: COLORS.surface,
                    borderRadius: 12,
                    marginTop: 8,
                    borderWidth: 1.5,
                    borderColor: active ? COLORS.primary : COLORS.border,
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <View>
                    <Text style={{ color: COLORS.text, fontWeight: "700" }}>{pl.name}</Text>
                    <Text style={styles.muted}>{pl.billing_cycle === "annual" ? "Yearly auto-debit (save 7%)" : pl.billing_cycle === "monthly" ? "Monthly auto-debit" : "Basic access"}</Text>
                  </View>
                  <Text style={{ color: COLORS.emerald, fontWeight: "800" }}>{priceLabel}</Text>
                </TouchableOpacity>
              );
            })}

            {selectedPlanId !== "plan-free" && (
              <View style={{ marginTop: 12, gap: 8 }}>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  {([
                    ["upi_autopay", "UPI AutoPay"],
                    ["card", "Card Mandate"],
                    ["netbanking", "NetBanking"],
                  ] as ["upi_autopay" | "card" | "netbanking", string][]).map(([mId, mLabel]) => (
                    <TouchableOpacity key={mId} onPress={() => setPayMethod(mId)} style={[styles.chip, payMethod === mId && styles.chipActive]}>
                      <Text style={{ color: payMethod === mId ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>{mLabel}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  value={payerHandle}
                  onChangeText={setPayerHandle}
                  placeholder="UPI ID (e.g. name@okaxis) or Bank Ref"
                  placeholderTextColor={COLORS.muted}
                  style={[styles.input, { flex: 0 }]}
                />
                <TouchableOpacity onPress={() => setAutoDebitConsent((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={{ color: autoDebitConsent ? COLORS.emerald : COLORS.muted, fontWeight: "700", fontSize: 12 }}>
                    {autoDebitConsent ? "☑" : "☐"} Authorize recurring auto-debit to FitHub Merchant Account
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {selectedPlanId !== "plan-free" && !paymentsEnabled && (
              <View style={{ marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border }}>
                <Text style={{ color: COLORS.amber, fontWeight: "700", fontSize: 12 }}>
                  Private Testing Mode: Paid checkout is disabled. Use Keep Free Plan or claim a Gym Member Pass below.
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                { marginTop: 14, opacity: paying || (selectedPlanId !== "plan-free" && !paymentsEnabled) ? 0.55 : 1 },
              ]}
              disabled={paying || (selectedPlanId !== "plan-free" && !paymentsEnabled)}
              onPress={completeAutoDebitCheckout}
            >
              <Text style={styles.primaryBtnText}>
                {selectedPlanId === "plan-free"
                  ? "Keep Free Plan"
                  : !paymentsEnabled
                  ? "Payments Disabled in Private Beta"
                  : paying
                  ? "Processing Mandate..."
                  : selectedPlanId === "plan-pro-monthly"
                  ? "Start Auto-Debit ₹99/month"
                  : "Start Auto-Debit ₹1,099/year"}
              </Text>
            </TouchableOpacity>

            <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: COLORS.border, gap: 6 }}>
              <Text style={styles.muted}>Have a Gym Member Code? (₹0 Paid by Gym)</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  value={gymCodeInput}
                  onChangeText={setGymCodeInput}
                  autoCapitalize="characters"
                  placeholder="Enter Gym Member Pass Code"
                  placeholderTextColor={COLORS.muted}
                  style={styles.input}
                />
                <TouchableOpacity style={styles.btn} onPress={() => redeemGymCode(true)}>
                  <Text style={{ color: "#032219", fontWeight: "700" }}>Claim</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 18, paddingBottom: 14, borderBottomWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  brand: { color: COLORS.primary, fontSize: 22, fontWeight: "900" },
  proPill: { backgroundColor: COLORS.violet, paddingHorizontal: 16, paddingVertical: 10, minHeight: 42, justifyContent: "center", borderRadius: 999 },
  noticeBanner: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, marginTop: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: "rgba(10, 132, 255, 0.35)" },
  scroll: { paddingHorizontal: 16, paddingTop: 14, gap: 14 },
  card: { backgroundColor: COLORS.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  title: { color: COLORS.text, fontSize: 16, fontWeight: "800", marginBottom: 4 },
  muted: { color: COLORS.muted, fontSize: 12 },
  chip: { backgroundColor: COLORS.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, minHeight: 38, justifyContent: "center", borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.emerald, borderColor: COLORS.emerald },
  chipText: { color: COLORS.text, fontWeight: "700", fontSize: 12 },
  input: { flex: 1, minHeight: 46, backgroundColor: COLORS.surface, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: COLORS.text, borderWidth: 1, borderColor: COLORS.border },
  btn: { backgroundColor: COLORS.emerald, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 46, justifyContent: "center" },
  primaryBtn: { backgroundColor: COLORS.primary, borderRadius: 999, minHeight: 50, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
  primaryBtnSmall: { backgroundColor: COLORS.primary, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 42, justifyContent: "center" },
  outlineBtn: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 999, minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  macroPill: { flex: 1, backgroundColor: COLORS.surface, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: COLORS.border, alignItems: "center" },
  baselineBanner: { backgroundColor: COLORS.surface, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: COLORS.border, marginTop: 4 },
  readOnlyChip: { flex: 1, minWidth: 120, backgroundColor: COLORS.surface, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: COLORS.border, opacity: 0.92 },
  readOnlyChipLabel: { color: COLORS.muted, fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
  readOnlyChipVal: { color: COLORS.text, fontSize: 13, fontWeight: "800", marginTop: 3, textTransform: "capitalize" },
  readOnlyChipHint: { color: COLORS.muted, fontSize: 10, marginTop: 3 },
  heightRow: { marginTop: 10, padding: 12, borderRadius: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  nav: { flexDirection: "row", alignItems: "center", marginHorizontal: 14, marginTop: 6, padding: 6, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, gap: 4 },
  navItem: { flex: 1, minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingVertical: 8, paddingHorizontal: 4 },
  navItemActive: { backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: "rgba(10, 132, 255, 0.45)" },
});
