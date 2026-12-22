import React, { useEffect, useMemo, useRef, useState } from "react";
import {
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
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { COLORS, RADII, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { ApiError, apiRequest, getStoredToken, setStoredToken } from "../services/api";
import {
  AppLanguage,
  APP_LANGUAGE_STORAGE_KEY,
  isSupportedLanguage,
  LANGUAGE_OPTIONS,
  translateText,
} from "../data/i18n";
import { SearchableSelectModal, SelectOptionItem } from "../components/SearchableSelectModal";
import { SocialAuthButtons, OAuthClientPayload } from "../components/SocialAuthButtons";
import { TodayTab } from "../components/TodayTab";
import { TrainingTab } from "../components/TrainingTab";
import { DietTab } from "../components/DietTab";
import { CoachTab } from "../components/CoachTab";
import { ProfileTab } from "../components/ProfileTab";
import { GlassPanel, LoadingSkeleton, MetricTile } from "../components/DesignSystem";
import { AppModalShell, ToggleSwitch } from "../components/AppModalShell";
import { PressableScale } from "../components/MotionPrimitives";
import {
  WeightTrainingSettingsModal,
  WeightTrainingSettingsValues,
} from "../components/WeightTrainingSettingsModal";
import { ActiveWorkoutModal } from "../components/ActiveWorkoutModal";
import { OnboardingFlow } from "./OnboardingFlow";
import {
  DEFAULT_SESSION_DURATION_MIN,
  DEFAULT_WEIGHT_EQUIPMENT,
} from "../data/weightTrainingSettings";
import { COUNTRIES } from "../data/countries";
import {
  DIET_OPTIONS,
  DIET_SAFETY_DISCLAIMER,
  buildDietStoredValue,
  extractCustomDietText,
  formatDietDisplay,
  isCustomDietValue,
} from "../data/diets";
import {
  derivePrimaryTrainingJourney,
  formatSelectedTrainingCount,
  mapLegacyJourneyToTrainingTypes,
  sanitizeTrainingCategorySelection,
  toggleTrainingCategorySelection,
} from "../data/trainingCategories";
import { PersonalRecordItem } from "../utils/exerciseGuidance";
import { WorkoutHistoryEntry } from "../components/WorkoutHistoryModal";
import {
  executeSessionBootstrap,
  shouldGenerateWorkoutPreview,
} from "../utils/sessionLifecycle";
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
  const [personalRecords, setPersonalRecords] = useState<PersonalRecordItem[]>([]);
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutHistoryEntry[]>([]);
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

  async function refreshAll(
    secOverride?: TrainSec,
    adaptOverride?: AdaptMode,
    options?: { refreshWorkoutPlan?: boolean }
  ) {
    const activeSec = secOverride || trainSec;
    const activeAdapt = adaptOverride || adaptMode;
    const needsWorkoutGenerate = shouldGenerateWorkoutPreview({
      hasExistingPlan: plan !== null,
      hasExplicitOverride: Boolean(secOverride || adaptOverride),
      forceRefresh: Boolean(options?.refreshWorkoutPlan),
    });

    const [d, dp, c, p, gs, tm, bdg, c90, ntf, wp, mlr, eout, fds, wh] = await Promise.all([
      apiRequest("/api/v1/dashboard"),
      apiRequest("/api/v1/diet/plan"),
      apiRequest("/api/v1/coach/history"),
      needsWorkoutGenerate
        ? apiRequest("/api/v1/workouts/generate", {
            method: "POST",
            body: JSON.stringify({ section: activeSec === "heavy_weight" ? "heavy_weight" : "heavy_weight", mood_or_adapt: activeAdapt }),
          })
        : Promise.resolve(plan),
      apiRequest("/api/v1/gym/member/status").catch(() => ({ has_gym_access: false, sponsorship: null })),
      apiRequest("/api/v1/meals/today").catch(() => ({ meals: [] })),
      apiRequest("/api/v1/badges").catch(() => null),
      apiRequest("/api/v1/challenges/consistency-90").catch(() => null),
      apiRequest("/api/v1/notifications").catch(() => null),
      apiRequest("/api/v1/plans/weight-training/active").catch(() => null),
      apiRequest("/api/v1/ml/readiness").catch(() => null),
      apiRequest("/api/v1/diet/eating-out").catch(() => null),
      apiRequest("/api/v1/foods").catch(() => ({ foods: [] })),
      apiRequest("/api/v1/workouts/history").catch(() => ({ personal_records: [] })),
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
    setPersonalRecords(Array.isArray(wh?.personal_records) ? wh.personal_records : []);
    setWorkoutHistory(Array.isArray(wh?.history) ? wh.history : []);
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
    if (p) setPlan(p);
    return d;
  }

  const bootstrapInFlightRef = useRef(false);
  const isAuthenticatedRef = useRef(false);
  isAuthenticatedRef.current = authState === "authenticated";

  async function bootstrap() {
    if (bootstrapInFlightRef.current) return;
    bootstrapInFlightRef.current = true;
    try {
      await executeSessionBootstrap({
        getToken: getStoredToken,
        clearToken: () => setStoredToken(""),
        loadServerCapabilities,
        refreshAll: () => refreshAll(undefined, undefined, { refreshWorkoutPlan: true }),
        loadDemoProfiles: loadDevDemoProfilesIfEnabled,
        onStateChange: setAuthState,
        onUnauthViewChange: setUnauthView,
        onClearDashboard: () => setDash(null),
        onAuthError: setAuthError,
        onLoadError: setLoadError,
      });
    } finally {
      bootstrapInFlightRef.current = false;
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
  }, []);

  useEffect(() => {
    return subscribeNotificationDeepLinks(
      () => isAuthenticatedRef.current,
      (nextTab) => setTab(nextTab)
    );
  }, []);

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
    const servings = Number(item?._overrideMultiplier ?? foodMultiplier) || 1;
    try {
      setBusyAction(true);
      await apiRequest("/api/v1/meals/log", {
        method: "POST",
        body: JSON.stringify({
          meal_slot: item.meal_slot_hint || "lunch",
          food_name: `${item.name} (${item.serving_label})`,
          servings,
          calories_kcal: Number(item.calories_kcal || 0),
          protein_g: Number(item.protein_g || 0),
          carbs_g: Number(item.carbs_g || 0),
          fat_g: Number(item.fat_g || 0),
          source_method: "search",
        }),
      });
      await refreshAll();
      setNotice(`Logged ${servings}× ${item.name}.`);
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
      await refreshAll(undefined, undefined, { refreshWorkoutPlan: true });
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
      <View style={[styles.root, { justifyContent: "center", alignItems: "center", padding: 24, paddingTop: topInset, paddingBottom: bottomInset, gap: 18 }]}>
        <View style={styles.authMarkHero}>
          <Svg width={28} height={28} viewBox="0 0 24 24">
            <Rect x={3} y={7} width={3.5} height={10} rx={1.2} fill={COLORS.primary} />
            <Rect x={17.5} y={7} width={3.5} height={10} rx={1.2} fill={COLORS.primary} />
            <Rect x={6.5} y={10.8} width={11} height={2.4} rx={1} fill={COLORS.sky} />
          </Svg>
        </View>
        <View style={{ alignItems: "center", gap: 4 }}>
          <Text style={[styles.brand, { fontSize: 24 }]}>FitHub</Text>
          <Text style={styles.muted}>Checking your session...</Text>
        </View>
        <View style={{ width: "86%", gap: 10 }}>
          <LoadingSkeleton height={84} borderRadius={RADII.lg} />
          <LoadingSkeleton height={52} borderRadius={RADII.md} />
          <LoadingSkeleton height={16} width="65%" borderRadius={RADII.sm} style={{ alignSelf: "center" }} />
        </View>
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
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height={260} preserveAspectRatio="none" viewBox="0 0 400 260">
            <Defs>
              <RadialGradient id="loginGlow" cx="78%" cy="18%" r="75%">
                <Stop offset="0%" stopColor={COLORS.primary} stopOpacity="0.22" />
                <Stop offset="65%" stopColor={COLORS.violet} stopOpacity="0.08" />
                <Stop offset="100%" stopColor={COLORS.bg} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="260" fill="url(#loginGlow)" />
          </Svg>
        </View>

        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: topInset + 16, paddingBottom: bottomInset + 20 }]}>
          <View style={styles.loginHeroHeader}>
            <View style={styles.authMarkHero}>
              <Svg width={24} height={24} viewBox="0 0 24 24">
                <Rect x={3} y={7} width={3.5} height={10} rx={1.2} fill={COLORS.primary} />
                <Rect x={17.5} y={7} width={3.5} height={10} rx={1.2} fill={COLORS.primary} />
                <Rect x={6.5} y={10.8} width={11} height={2.4} rx={1} fill={COLORS.sky} />
              </Svg>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.brand, { fontSize: 26 }]}>FitHub</Text>
              <Text style={styles.muted}>Welcome back. Sign in to continue your training plan.</Text>
            </View>
          </View>

          <GlassPanel ambientGlow highlighted style={{ gap: 12, marginTop: 4 }}>
            <Text style={styles.title}>Sign In</Text>
            {!!authError && (
              <View style={styles.authErrorBox} accessibilityLiveRegion="polite">
                <Text style={{ color: COLORS.rose, fontSize: 12, fontWeight: "600" }}>{authError}</Text>
              </View>
            )}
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
            <PressableScale
              style={[styles.primaryBtn, { opacity: authBusy ? 0.6 : 1 }]}
              disabled={authBusy}
              onPress={handleLogin}
            >
              <Text style={styles.primaryBtnText}>{authBusy ? "Signing in..." : "Sign In"}</Text>
            </PressableScale>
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
          </GlassPanel>

          {typeof __DEV__ !== "undefined" && __DEV__ && devDemoProfiles.length > 0 && (
            <GlassPanel style={{ gap: 8 }}>
              <Text style={styles.title}>Dev Only: Demo Accounts</Text>
              <Text style={styles.muted}>Visible only in local development when FITHUB_ALLOW_DEMO_PROFILES=true.</Text>
              {devDemoProfiles.slice(0, 3).map((dp) => (
                <TouchableOpacity key={dp.id} style={[styles.chip, { paddingVertical: 10 }]} disabled={authBusy} onPress={() => signInDevDemo(dp.id)}>
                  <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 12 }}>{dp.full_name}</Text>
                </TouchableOpacity>
              ))}
            </GlassPanel>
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
      <View style={[styles.root, { justifyContent: "center", alignItems: "center", padding: 24, paddingTop: topInset, paddingBottom: bottomInset, gap: 14 }]}>
        <GlassPanel highlighted style={{ width: "100%", alignItems: "center", gap: 12 }}>
          <View style={styles.authMarkHero}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Rect x={3} y={7} width={3.5} height={10} rx={1.2} fill={COLORS.primary} />
              <Rect x={17.5} y={7} width={3.5} height={10} rx={1.2} fill={COLORS.primary} />
              <Rect x={6.5} y={10.8} width={11} height={2.4} rx={1} fill={COLORS.sky} />
            </Svg>
          </View>
          <Text style={[styles.brand, { fontSize: 22 }]}>FitHub</Text>
          <Text style={{ color: COLORS.amber, textAlign: "center", fontSize: 13 }}>
            {loadError || "Unable to load your FitHub profile."}
          </Text>
          <View style={{ flexDirection: "row", gap: 10, width: "100%" }}>
            <TouchableOpacity style={[styles.primaryBtn, { flex: 1, minHeight: 46 }]} onPress={bootstrap}>
              <Text style={styles.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.outlineBtn, { flex: 1, minHeight: 46 }]} onPress={signOut}>
              <Text style={{ color: COLORS.text, fontWeight: "700" }}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </GlassPanel>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // MAIN AUTHENTICATED 5-TAB SHELL
  // ---------------------------------------------------------------------------
  const macros = dash.calorie_balance?.macros || {};
  const firstName = String(dash.user?.full_name || "Athlete").split(" ")[0];
  const isLocked = Boolean(dash.profile?.onboarding_completed);
  const unreadHeaderCount = Number(notifData?.unread_count ?? dash.unread_notifications_count ?? 0);
  const tierLabel =
    dash.user.subscription_tier === "free"
      ? "PRO"
      : `${String(dash.user.subscription_tier).toUpperCase()} ✓`;

  return (
    <View style={styles.root}>
      {/* 3.A REFINED COMPACT HEADER */}
      <View style={[styles.header, { paddingTop: topInset }]}>
        <View style={styles.headerBrandCluster}>
          <View style={styles.brandMarkBox}>
            <Svg width={16} height={16} viewBox="0 0 24 24">
              <Rect x={3} y={7} width={3.5} height={10} rx={1.2} fill={COLORS.primary} />
              <Rect x={17.5} y={7} width={3.5} height={10} rx={1.2} fill={COLORS.primary} />
              <Rect x={6.5} y={10.8} width={11} height={2.4} rx={1} fill={COLORS.sky} />
            </Svg>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.brand}>FitHub</Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {dash.user.full_name} · {String(dash.profile.body_type || "").toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.headerRightCluster}>
          <TouchableOpacity
            onPress={() => setNotifInboxVisible(true)}
            activeOpacity={0.8}
            hitSlop={TOUCH.a11yHitSlop}
            accessibilityRole="button"
            accessibilityLabel={`Open FitHub Alerts Inbox, ${unreadHeaderCount} unread`}
            style={styles.bellBtn}
          >
            <Svg width={17} height={17} viewBox="0 0 24 24">
              <Path
                d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                stroke={COLORS.textSecondary}
                strokeWidth={1.9}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </Svg>
            {unreadHeaderCount > 0 && <View style={styles.bellDot} />}
          </TouchableOpacity>

          <TouchableOpacity
            hitSlop={TOUCH.a11yHitSlop}
            accessibilityRole="button"
            accessibilityLabel={`Membership status ${tierLabel}`}
            accessibilityHint="Opens membership tiers and Gym Member Pass redemption"
            style={[
              styles.proPill,
              dash.user.subscription_tier !== "free" && styles.proPillMember,
            ]}
            onPress={() => openUpgrade()}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.tierIndicatorDot,
                {
                  backgroundColor:
                    dash.user.subscription_tier === "free" ? COLORS.violet : COLORS.emerald,
                },
              ]}
            />
            <Text style={styles.proPillText}>{tierLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {!!notice && (
        <TouchableOpacity
          onPress={() => setNotice("")}
          accessibilityRole="button"
          accessibilityLabel={`Notice: ${notice}. Tap to dismiss`}
          accessibilityLiveRegion="polite"
          style={styles.noticeBanner}
        >
          <Text style={{ color: COLORS.text, fontSize: 12, flex: 1 }}>{notice}</Text>
          <Text style={{ color: COLORS.muted, fontWeight: "800" }}>✕</Text>
        </TouchableOpacity>
      )}

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: 22 }]}>
        {/* TODAY TAB */}
        {tab === "today" && (
          <TodayTab
            appLanguage={appLanguage}
            dash={dash}
            activeWeightPlan={activeWeightPlan}
            selectedPlanDayIdx={selectedPlanDayIdx}
            daysPerWeek={daysPerWeek}
            challenge90={challenge90}
            badgesPayload={badgesPayload}
            notifData={notifData}
            busyAction={busyAction}
            onStartGuidedWorkout={() => openGuidedWorkout()}
            onSelectDayFromCalendar={(dayIdx) => {
              setSelectedPlanDayIdx(dayIdx);
              setTab("train");
            }}
            onAddHabitDelta={addHabitDelta}
            onOpenProfile={() => setTab("profile")}
            onOpenDiet={() => setTab("diet")}
            onOpenNotifications={() => setNotifInboxVisible(true)}
          />
        )}

        {/* TRAIN TAB */}
        {tab === "train" && (
          <TrainingTab
            windowWidth={windowWidth}
            busyAction={busyAction}
            daysPerWeek={daysPerWeek}
            preferredDurationMin={preferredDurationMin}
            availableEquipment={availableEquipment}
            movementRestrictions={movementRestrictions}
            selectedTrainingTypes={selectedTrainingTypes}
            activeWeightPlan={activeWeightPlan}
            selectedPlanDayIdx={selectedPlanDayIdx}
            plan={plan}
            adaptMode={adaptMode}
            weightUnit={weightUnit}
            personalRecords={personalRecords}
            workoutHistory={workoutHistory}
            onToggleTrainingType={(id) =>
              setSelectedTrainingTypes((prev) => toggleTrainingCategorySelection(prev, id))
            }
            onOpenSettings={() => setWeightSettingsOpen(true)}
            onSelectPlanDay={(dayIdx) => setSelectedPlanDayIdx(dayIdx)}
            onRestorePreviousPlan={handleRestorePreviousPlan}
            onSwapPlanExercise={handleSwapPlanExercise}
            onStartGuidedWorkout={(sess) => openGuidedWorkout(sess)}
            onSkipPlanSession={handleSkipPlanSession}
            onSelectAdaptMode={(id) => switchTraining("heavy_weight", id)}
            onOpenFeedbackModal={() => setFeedbackModalVisible(true)}
          />
        )}

        {/* DIET TAB */}
        {tab === "diet" && (
          <DietTab
            appLanguage={appLanguage}
            dash={dash}
            busyAction={busyAction}
            country={country}
            dietType={dietType}
            customDietNote={customDietNote}
            weightUnit={weightUnit}
            weightInput={weightInput}
            foodQuery={foodQuery}
            foodDietFilter={foodDietFilter}
            foodResults={foodResults}
            foodMultiplier={foodMultiplier}
            eatingOutData={eatingOutData}
            eatingOutCat={eatingOutCat}
            dietPlan={dietPlan}
            snapInput={snapInput}
            snapPreview={snapPreview}
            todayMeals={todayMeals}
            onOpenCountryPicker={() => setCountryPickerOpen(true)}
            onOpenDietPicker={() => setDietPickerOpen(true)}
            onChangeCustomDietNote={setCustomDietNote}
            onChangeWeightInput={handleWeightInputChange}
            onToggleWeightUnit={toggleWeightUnit}
            onBuildCustomDiet={buildCustomDiet}
            onChangeFoodQuery={setFoodQuery}
            onSearchFoods={searchFoodsCatalog}
            onToggleFoodDietFilter={() => {
              const next = !foodDietFilter;
              setFoodDietFilter(next);
              searchFoodsCatalog(foodQuery, next);
            }}
            onSelectFoodMultiplier={setFoodMultiplier}
            onLogFoodItem={logFoodCatalogItem}
            onSelectEatingOutCategory={selectEatingOutCategory}
            onLogPlannedMeal={logPlannedMeal}
            onChangeSnapInput={setSnapInput}
            onAnalyzeSnapText={analyzeSnapText}
            onAddWaterMl={(delta) => addHabitDelta({ water_delta_ml: delta })}
          />
        )}

        {/* COACH TAB */}
        {tab === "coach" && (
          <CoachTab
            coachQuota={coachQuota}
            messages={messages}
            coachInput={coachInput}
            busyAction={busyAction}
            onChangeCoachInput={setCoachInput}
            onSendCoachMessage={sendCoachMessage}
            onOpenTrain={() => setTab("train")}
            onOpenDiet={() => setTab("diet")}
          />
        )}

        {/* PROFILE TAB */}
        {tab === "profile" && (
          <ProfileTab
            appLanguage={appLanguage}
            dash={dash}
            busyAction={busyAction}
            weightUnit={weightUnit}
            ageInput={ageInput}
            weightInput={weightInput}
            targetWeightInput={targetWeightInput}
            country={country}
            dietType={dietType}
            customDietNote={customDietNote}
            primaryGoal={primaryGoal}
            fitnessLevel={fitnessLevel}
            daysPerWeek={daysPerWeek}
            remindersEnabled={remindersEnabled}
            challenge90={challenge90}
            badgesPayload={badgesPayload}
            badgeCatFilter={badgeCatFilter}
            notifData={notifData}
            notifPrefs={notifPrefs}
            scheduleStateText={scheduleStateText}
            reminderHourInput={reminderHourInput}
            reminderMinInput={reminderMinInput}
            quietStartInput={quietStartInput}
            quietEndInput={quietEndInput}
            gymSponsorship={gymSponsorship}
            gymCodeInput={gymCodeInput}
            mlReadiness={mlReadiness}
            mlTrainingConsent={mlTrainingConsent}
            onToggleWeightUnit={toggleWeightUnit}
            onOpenEditHeight={openEditHeightModal}
            onChangeAgeInput={setAgeInput}
            onChangeWeightInput={handleWeightInputChange}
            onChangeTargetWeightInput={handleTargetWeightInputChange}
            onOpenCountryPicker={() => setCountryPickerOpen(true)}
            onOpenDietPicker={() => setDietPickerOpen(true)}
            onChangeCustomDietNote={setCustomDietNote}
            onSelectPrimaryGoal={setPrimaryGoal}
            onSelectFitnessLevel={setFitnessLevel}
            onChangeDaysPerWeek={(delta) =>
              setDaysPerWeek((d) => Math.max(1, Math.min(7, d + delta)))
            }
            onToggleRemindersEnabled={() => setRemindersEnabled((v) => !v)}
            onSaveProfile={saveEditableProfile}
            onClaimConsistencyReward={claimConsistency90Reward}
            onStartOrRestartChallenge={startOrRestartConsistency90}
            onSelectBadgeCat={setBadgeCatFilter}
            onSelectBadge={setSelectedBadge}
            onOpenNotificationsInbox={() => setNotifInboxVisible(true)}
            onEnableLocalPermission={handleEnableLocalNotificationPermission}
            onUpdateNotifPref={updateNotificationPreferencePatch}
            onChangeReminderHour={setReminderHourInput}
            onChangeReminderMin={setReminderMinInput}
            onChangeQuietStart={setQuietStartInput}
            onChangeQuietEnd={setQuietEndInput}
            onSaveNotifSchedule={saveNotificationScheduleSettings}
            onChangeGymCodeInput={setGymCodeInput}
            onRedeemGymCode={() => redeemGymCode(false)}
            onOpenUpgrade={openUpgrade}
            onSignOut={signOut}
            onChangeAppLanguage={changeAppLanguage}
            onToggleMlConsent={async () => {
              const next = !mlTrainingConsent;
              setMlTrainingConsent(next);
              await apiRequest("/api/v1/profile", {
                method: "PATCH",
                body: JSON.stringify({ ml_training_consent: next }),
              }).catch(() => null);
              await refreshAll();
            }}
            onExportOwnData={handleExportOwnData}
            onOpenDeleteConfirm={() => setDeleteConfirmVisible(true)}
          />
        )}
      </ScrollView>

      {/* 3.H MODERNIZED BOTTOM TAB DOCK */}
      <View style={[styles.nav, { marginBottom: bottomInset }]}>
        {(["today", "train", "diet", "coach", "profile"] as TabId[]).map((t) => {
          const active = tab === t;
          const iconColor = active ? COLORS.primary : COLORS.muted;
          return (
            <TouchableOpacity
              key={t}
              onPress={() => setTab(t)}
              activeOpacity={0.78}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${translateText(appLanguage, `tab_${t}` as any)} tab`}
              style={[styles.navItem, active && styles.navItemActive]}
            >
              <View style={[styles.navActiveBar, active && styles.navActiveBarVisible]} />
              <Svg width={18} height={18} viewBox="0 0 24 24">
                {t === "today" && (
                  <Path
                    d="M4 10.5L12 4l8 6.5V19a1 1 0 01-1 1h-4.5v-5.5h-5V20H5a1 1 0 01-1-1v-8.5z"
                    stroke={iconColor}
                    strokeWidth={1.9}
                    strokeLinejoin="round"
                    fill={active ? COLORS.primarySoft : "none"}
                  />
                )}
                {t === "train" && (
                  <>
                    <Rect x={3} y={7.5} width={3.2} height={9} rx={1} stroke={iconColor} strokeWidth={1.8} fill={active ? iconColor : "none"} />
                    <Rect x={17.8} y={7.5} width={3.2} height={9} rx={1} stroke={iconColor} strokeWidth={1.8} fill={active ? iconColor : "none"} />
                    <Path d="M6.5 12h11" stroke={iconColor} strokeWidth={2.1} strokeLinecap="round" />
                  </>
                )}
                {t === "diet" && (
                  <Path
                    d="M12 4c4.5 2.4 7 5.8 7 9.8a7 7 0 11-14 0C5 9.8 7.5 6.4 12 4zm0 5.5v8"
                    stroke={iconColor}
                    strokeWidth={1.85}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill={active ? COLORS.primarySoft : "none"}
                  />
                )}
                {t === "coach" && (
                  <Path
                    d="M5 6a3 3 0 013-3h8a3 3 0 013 3v6.5a3 3 0 01-3 3h-4.8L7 19.5V15.5A3 3 0 015 12.5V6z"
                    stroke={iconColor}
                    strokeWidth={1.85}
                    strokeLinejoin="round"
                    fill={active ? COLORS.primarySoft : "none"}
                  />
                )}
                {t === "profile" && (
                  <>
                    <Circle cx={12} cy={8} r={3.4} stroke={iconColor} strokeWidth={1.85} fill={active ? COLORS.primarySoft : "none"} />
                    <Path d="M5.5 19.5c.4-3.4 3.1-5.5 6.5-5.5s6.1 2.1 6.5 5.5" stroke={iconColor} strokeWidth={1.85} strokeLinecap="round" fill="none" />
                  </>
                )}
              </Svg>
              <Text
                style={{
                  color: iconColor,
                  fontWeight: active ? "800" : "600",
                  fontSize: 10,
                  marginTop: 2,
                  letterSpacing: 0.3,
                  textTransform: "uppercase",
                }}
              >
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
      <AppModalShell
        visible={feedbackModalVisible}
        variant="sheet"
        kicker="WORKOUT LOGGING"
        title="Log Weight Training Session"
        subtitle="Quick optional feedback safely tunes future progression."
        accentColor={COLORS.emerald}
        onClose={() => setFeedbackModalVisible(false)}
        footer={
          <TouchableOpacity
            style={[styles.primaryBtn, { opacity: busyAction ? 0.6 : 1 }]}
            disabled={busyAction}
            onPress={submitWorkoutWithFeedback}
          >
            <Text style={styles.primaryBtnText}>{busyAction ? "Saving..." : "Save Workout & Feedback"}</Text>
          </TouchableOpacity>
        }
      >
        <View style={{ gap: 6 }}>
          <Text style={styles.modalFieldLabel}>COMPLETION STATUS</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {(["completed", "partial"] as const).map((st) => {
              const active = fbCompletionStatus === st;
              return (
                <TouchableOpacity
                  key={st}
                  onPress={() => setFbCompletionStatus(st)}
                  style={[styles.chip, { flex: 1, alignItems: "center" }, active && styles.chipActive]}
                >
                  <Text style={{ color: active ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 12 }}>
                    {st === "completed" ? "Completed" : "Partially Completed"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.modalFieldLabel}>PERCEIVED DIFFICULTY</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {([
              ["too_easy", "Too Easy"],
              ["appropriate", "Just Right"],
              ["too_difficult", "Too Difficult"],
            ] as const).map(([val, lbl]) => {
              const active = fbDifficulty === val;
              return (
                <TouchableOpacity
                  key={val}
                  onPress={() => setFbDifficulty(val)}
                  style={[styles.chip, { flex: 1, alignItems: "center" }, active && styles.chipActive]}
                >
                  <Text style={{ color: active ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 12 }}>{lbl}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.modalFieldLabel}>WORKING LOAD USED (OPTIONAL KG)</Text>
          <TextInput
            value={fbWeightInput}
            onChangeText={setFbWeightInput}
            keyboardType="decimal-pad"
            placeholder="e.g. 20 (optional)"
            placeholderTextColor={COLORS.muted}
            style={[styles.input, { flex: 0 }]}
          />
        </View>

        <View style={styles.modalSwitchRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: fbPainFlag ? COLORS.rose : COLORS.text, fontWeight: "700", fontSize: 13 }}>
              Report Pain / Discomfort
            </Text>
            <Text style={styles.muted}>Automatically substitutes the exercise on next generation</Text>
          </View>
          <ToggleSwitch
            value={fbPainFlag}
            onToggle={() => setFbPainFlag((v) => !v)}
            label="Report Pain or Discomfort"
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.modalFieldLabel}>SESSION NOTE</Text>
          <TextInput
            value={fbNotes}
            onChangeText={setFbNotes}
            placeholder="Optional note (keep it short)"
            placeholderTextColor={COLORS.muted}
            maxLength={200}
            style={[styles.input, { flex: 0 }]}
          />
        </View>
      </AppModalShell>

      {/* Confirm Account Deletion Modal */}
      <AppModalShell
        visible={deleteConfirmVisible}
        variant="dialog"
        kicker="IRREVERSIBLE ACTION"
        title="Delete Account Permanently?"
        accentColor={COLORS.rose}
        onClose={() => setDeleteConfirmVisible(false)}
        footer={
          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setDeleteConfirmVisible(false)}>
              <Text style={{ color: COLORS.text, fontWeight: "700" }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, { flex: 1, backgroundColor: COLORS.rose }]}
              onPress={handleDeleteOwnAccount}
              disabled={busyAction}
            >
              <Text style={styles.primaryBtnText}>Confirm Delete</Text>
            </TouchableOpacity>
          </View>
        }
      >
        <View style={styles.modalWarningBox}>
          <Text style={{ color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 }}>
            This removes your FitHub account, workout plans, logs, and excludes future data from model readiness cohorts. This cannot be undone.
          </Text>
        </View>
      </AppModalShell>

      {/* Badge Detail Modal */}
      <AppModalShell
        visible={Boolean(selectedBadge)}
        variant="dialog"
        kicker={selectedBadge ? `${selectedBadge.category_label} · ${selectedBadge.tier}` : "ACHIEVEMENT"}
        title={selectedBadge?.name || "Achievement Badge"}
        accentColor={selectedBadge?.earned ? COLORS.emerald : COLORS.violet}
        onClose={() => setSelectedBadge(null)}
        footer={
          <TouchableOpacity style={styles.primaryBtn} onPress={() => setSelectedBadge(null)}>
            <Text style={styles.primaryBtnText}>Close</Text>
          </TouchableOpacity>
        }
      >
        {selectedBadge && (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View
                style={[
                  styles.badgeEmblemBox,
                  selectedBadge.earned && { backgroundColor: COLORS.emeraldSoft, borderColor: "rgba(16, 185, 129, 0.45)" },
                ]}
              >
                <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 2.5L14.9 8.4L21.4 9.3L16.7 13.9L17.8 20.4L12 17.3L6.2 20.4L7.3 13.9L2.6 9.3L9.1 8.4L12 2.5Z"
                    stroke={selectedBadge.earned ? COLORS.emerald : COLORS.violet}
                    strokeWidth={1.9}
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
              <Text style={{ flex: 1, color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 }}>
                {selectedBadge.description}
              </Text>
            </View>

            <View style={{ flexDirection: "row", gap: 8 }}>
              <MetricTile
                label="PROGRESS"
                value={`${selectedBadge.progress_value} / ${selectedBadge.target_value}`}
                accentColor={selectedBadge.earned ? COLORS.emerald : COLORS.text}
                style={{ flex: 1 }}
              />
              <MetricTile
                label="COMPLETION"
                value={`${selectedBadge.progress_pct}%`}
                accentColor={selectedBadge.earned ? COLORS.emerald : COLORS.primary}
                style={{ flex: 1 }}
              />
            </View>

            <View style={styles.baselineBanner}>
              <Text style={styles.muted}>Criteria: {selectedBadge.criteria_label}</Text>
              <Text style={{ color: selectedBadge.earned ? COLORS.emerald : COLORS.text, fontWeight: "800", marginTop: 4, fontSize: 12 }}>
                {selectedBadge.earned
                  ? `Earned on ${String(selectedBadge.earned_at || "").slice(0, 10)}`
                  : `Keep progressing toward ${selectedBadge.target_value}`}
              </Text>
              {!!selectedBadge.source_event_id && (
                <Text style={[styles.muted, { marginTop: 2 }]}>Source event: {selectedBadge.source_event_id}</Text>
              )}
            </View>
          </>
        )}
      </AppModalShell>

      {/* Notifications Inbox Modal */}
      <AppModalShell
        visible={notifInboxVisible}
        variant="sheet"
        kicker="ACTIVITY & REMINDERS"
        title="FitHub Alerts Inbox"
        subtitle={`${(notifData?.events || []).filter((ev: any) => !ev.read_at).length} unread alerts`}
        accentColor={COLORS.sky}
        maxHeightPct="82%"
        onClose={() => setNotifInboxVisible(false)}
      >
        {(notifData?.events || []).length === 0 ? (
          <View style={styles.baselineBanner}>
            <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 13 }}>All caught up</Text>
            <Text style={[styles.muted, { marginTop: 3 }]}>
              No verified activity notifications yet. Complete workouts, unlock PRs, or turn on reminders.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            {(notifData?.events || []).map((ev: any) => (
              <TouchableOpacity
                key={ev.id}
                onPress={() => openNotificationEvent(ev)}
                style={[styles.inboxEventRow, !ev.read_at && styles.inboxEventRowUnread]}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                    {!ev.read_at && <View style={styles.unreadDot} />}
                    <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 13, flex: 1 }} numberOfLines={1}>
                      {ev.title}
                    </Text>
                  </View>
                  <View style={styles.inboxStatusBadge}>
                    <Text style={{ color: COLORS.primary, fontSize: 10, fontWeight: "800" }}>
                      {String(ev.delivery_status || "SENT").toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={{ color: COLORS.textSecondary, fontSize: 12, lineHeight: 17 }}>{ev.body}</Text>
                <Text style={{ color: COLORS.muted, fontSize: 10, fontWeight: "600" }}>
                  Tap to open {String(ev.deep_link_tab).toUpperCase()} tab · {ev.read_at ? "Read" : "Unread"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </AppModalShell>

      {/* DPDP Self-Service JSON Export Modal (S2-04) */}
      <AppModalShell
        visible={exportModalVisible}
        variant="sheet"
        kicker="PRIVACY & PORTABILITY"
        title="DPDP Data Export (JSON)"
        subtitle="Includes profile, plans, logs, habits, badges, and challenge ledger. Secrets excluded."
        accentColor={COLORS.primary}
        maxHeightPct="84%"
        onClose={() => setExportModalVisible(false)}
        footer={
          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setExportModalVisible(false)}>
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
        }
      >
        <ScrollView style={{ maxHeight: 280, backgroundColor: COLORS.bg, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: COLORS.glassBorder }}>
          <Text style={{ color: COLORS.textSecondary, fontSize: 11, fontFamily: "monospace" }}>{exportJsonText}</Text>
        </ScrollView>
      </AppModalShell>

      {/* Active 3-Phase Guided Workout Player (S1-02) */}
      <ActiveWorkoutModal
        visible={activeWorkoutVisible}
        session={activeWorkoutSession}
        weightUnit={weightUnit}
        personalRecords={personalRecords}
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
      <AppModalShell
        visible={heightModalVisible}
        variant="dialog"
        kicker="BODY MEASUREMENTS"
        title={heightConfirmStep ? "Confirm Height Update" : "Edit Height"}
        subtitle={!heightConfirmStep ? "Choose your unit and enter height between 100 and 240 cm." : undefined}
        accentColor={COLORS.primary}
        onClose={() => setHeightModalVisible(false)}
        footer={
          !heightConfirmStep ? (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setHeightModalVisible(false)}>
                <Text style={{ color: COLORS.text, fontWeight: "700" }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }]} onPress={prepareHeightConfirmation}>
                <Text style={styles.primaryBtnText}>Review Change</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              <TouchableOpacity style={[styles.primaryBtn, { opacity: busyAction ? 0.6 : 1 }]} onPress={confirmSaveHeight} disabled={busyAction}>
                <Text style={styles.primaryBtnText}>{busyAction ? "Saving..." : "Confirm & Save Height"}</Text>
              </TouchableOpacity>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setHeightConfirmStep(false)} disabled={busyAction}>
                  <Text style={{ color: COLORS.text, fontWeight: "700" }}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setHeightModalVisible(false)} disabled={busyAction}>
                  <Text style={{ color: COLORS.muted, fontWeight: "700" }}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )
        }
      >
        {!heightConfirmStep ? (
          <>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["cm", "ft"] as const).map((unit) => {
                const active = heightEditUnit === unit;
                return (
                  <TouchableOpacity
                    key={unit}
                    onPress={() => switchHeightEditUnit(unit)}
                    style={[styles.chip, { flex: 1, alignItems: "center" }, active && styles.chipActive]}
                  >
                    <Text style={{ color: active ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 12 }}>
                      {unit === "cm" ? "CM" : "FT / IN"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {heightEditUnit === "cm" ? (
              <View style={{ gap: 6 }}>
                <Text style={styles.modalFieldLabel}>HEIGHT (CM)</Text>
                <TextInput
                  value={heightCmInput}
                  onChangeText={handleHeightCmInputChange}
                  keyboardType="decimal-pad"
                  placeholder="170"
                  placeholderTextColor={COLORS.muted}
                  style={[styles.input, { flex: 0 }]}
                />
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.modalFieldLabel}>FEET</Text>
                  <TextInput
                    value={heightFtInput}
                    onChangeText={(v) => handleHeightImperialInputChange(v, heightInInput)}
                    keyboardType="number-pad"
                    placeholder="5"
                    placeholderTextColor={COLORS.muted}
                    style={[styles.input, { flex: 0 }]}
                  />
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.modalFieldLabel}>INCHES</Text>
                  <TextInput
                    value={heightInInput}
                    onChangeText={(v) => handleHeightImperialInputChange(heightFtInput, v)}
                    keyboardType="decimal-pad"
                    placeholder="7"
                    placeholderTextColor={COLORS.muted}
                    style={[styles.input, { flex: 0 }]}
                  />
                </View>
              </View>
            )}

            {!!heightEditError && <Text style={{ color: COLORS.rose, fontSize: 12, fontWeight: "700" }}>{heightEditError}</Text>}
          </>
        ) : (
          <>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <MetricTile
                label="CURRENT"
                value={`${roundTo(Number(dash?.profile?.height_cm || 170), 1)} cm`}
                style={{ flex: 1 }}
              />
              <MetricTile
                label="NEW HEIGHT"
                value={`${canonicalHeightCm} cm`}
                accentColor={COLORS.emerald}
                style={{ flex: 1 }}
              />
            </View>
            <View style={styles.baselineBanner}>
              <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 12 }}>
                {formatHeightImperial(Number(dash?.profile?.height_cm || 170))} → {formatHeightImperial(canonicalHeightCm)}
              </Text>
              <Text style={[styles.muted, { marginTop: 4 }]}>
                Updating your height recalculates your BMR, BMI, and daily calorie and macro targets. Your logged workouts and meal history remain unchanged.
              </Text>
            </View>
            {!!heightEditError && <Text style={{ color: COLORS.rose, fontSize: 12, fontWeight: "700" }}>{heightEditError}</Text>}
          </>
        )}
      </AppModalShell>

      {/* Pro Paywall Modal */}
      <AppModalShell
        visible={paywallVisible}
        variant="sheet"
        kicker="MEMBERSHIP & GYM PASS"
        title="Unlock FitHub Pro"
        subtitle="Select a membership tier or claim an institutional Gym Member Pass."
        accentColor={COLORS.violet}
        maxHeightPct="88%"
        onClose={() => setPaywallVisible(false)}
      >
        {!!payError && (
          <View style={styles.authErrorBox}>
            <Text style={{ color: COLORS.rose, fontSize: 12, fontWeight: "700" }}>{payError}</Text>
          </View>
        )}

        <View style={{ gap: 8 }}>
          {plans.map((pl) => {
            const active = selectedPlanId === pl.id;
            const priceLabel = pl.price_inr > 0 ? `₹${pl.price_inr}/${pl.billing_cycle === "annual" ? "yr" : "mo"}` : "₹0 Free";
            return (
              <TouchableOpacity
                key={pl.id}
                onPress={() => setSelectedPlanId(pl.id)}
                style={[styles.planOptionCard, active && styles.planOptionCardActive]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 14 }}>{pl.name}</Text>
                  <Text style={styles.muted}>
                    {pl.billing_cycle === "annual" ? "Yearly auto-debit (save 7%)" : pl.billing_cycle === "monthly" ? "Monthly auto-debit" : "Basic access"}
                  </Text>
                </View>
                <Text style={{ color: active ? COLORS.emerald : COLORS.text, fontWeight: "800", fontSize: 14 }}>{priceLabel}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {selectedPlanId !== "plan-free" && (
          <View style={{ gap: 10 }}>
            <Text style={styles.modalFieldLabel}>PAYMENT METHOD</Text>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {([
                ["upi_autopay", "UPI AutoPay"],
                ["card", "Card Mandate"],
                ["netbanking", "NetBanking"],
              ] as ["upi_autopay" | "card" | "netbanking", string][]).map(([mId, mLabel]) => (
                <TouchableOpacity key={mId} onPress={() => setPayMethod(mId)} style={[styles.chip, { flex: 1, alignItems: "center" }, payMethod === mId && styles.chipActive]}>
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
            <View style={styles.modalSwitchRow}>
              <Text style={{ color: COLORS.textSecondary, fontWeight: "700", fontSize: 12, flex: 1 }}>
                Authorize recurring auto-debit to FitHub Merchant Account
              </Text>
              <ToggleSwitch
                value={autoDebitConsent}
                onToggle={() => setAutoDebitConsent((v) => !v)}
                label="Authorize recurring auto-debit"
              />
            </View>
          </View>
        )}

        {selectedPlanId !== "plan-free" && !paymentsEnabled && (
          <View style={styles.baselineBanner}>
            <Text style={{ color: COLORS.amber, fontWeight: "700", fontSize: 12 }}>
              Private Testing Mode: Paid checkout is disabled. Use Keep Free Plan or claim a Gym Member Pass below.
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.primaryBtn,
            { opacity: paying || (selectedPlanId !== "plan-free" && !paymentsEnabled) ? 0.55 : 1 },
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

        <View style={{ paddingTop: 10, borderTopWidth: 1, borderColor: COLORS.divider, gap: 8 }}>
          <Text style={styles.modalFieldLabel}>HAVE A GYM MEMBER CODE? (₹0 PAID BY GYM)</Text>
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
              <Text style={{ color: "#032219", fontWeight: "800" }}>Claim</Text>
            </TouchableOpacity>
          </View>
        </View>
      </AppModalShell>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderColor: COLORS.divider, backgroundColor: COLORS.surface, gap: 10 },
  headerBrandCluster: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  brandMarkBox: { width: 32, height: 32, borderRadius: RADII.sm, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: "rgba(10, 132, 255, 0.32)", alignItems: "center", justifyContent: "center" },
  brand: { color: COLORS.text, fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  headerSubtitle: { color: COLORS.muted, fontSize: 11, fontWeight: "600", marginTop: 1 },
  headerRightCluster: { flexDirection: "row", alignItems: "center", gap: 8 },
  authMarkHero: { width: 46, height: 46, borderRadius: 14, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.heroBorder, alignItems: "center", justifyContent: "center" },
  loginHeroHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 4 },
  authErrorBox: { backgroundColor: COLORS.roseSoft, borderWidth: 1, borderColor: "rgba(225, 29, 72, 0.35)", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  bellBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.glassSurface, borderWidth: 1, borderColor: COLORS.glassBorder, alignItems: "center", justifyContent: "center" },
  bellDot: { position: "absolute", top: 7, right: 8, width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.sky },
  proPill: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: COLORS.glassElevated, paddingHorizontal: 11, paddingVertical: 8, minHeight: 36, borderRadius: 999, borderWidth: 1, borderColor: "rgba(139, 92, 246, 0.38)" },
  proPillMember: { borderColor: "rgba(16, 185, 129, 0.42)" },
  tierIndicatorDot: { width: 6, height: 6, borderRadius: 3 },
  proPillText: { color: COLORS.text, fontWeight: "700", fontSize: 11, letterSpacing: 0.4 },
  noticeBanner: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, marginTop: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.heroBorder },
  scroll: { paddingHorizontal: 16, paddingTop: 14, gap: 14 },
  card: { backgroundColor: COLORS.glassSurface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: COLORS.glassBorder },
  modalFieldLabel: { color: COLORS.muted, fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  modalSwitchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, backgroundColor: COLORS.glassSurface, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: COLORS.glassBorder },
  modalWarningBox: { backgroundColor: COLORS.roseSoft, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "rgba(225, 29, 72, 0.32)" },
  badgeEmblemBox: { width: 54, height: 54, borderRadius: 16, backgroundColor: COLORS.violetSoft, borderWidth: 1, borderColor: "rgba(139, 92, 246, 0.35)", alignItems: "center", justifyContent: "center" },
  inboxEventRow: { backgroundColor: COLORS.glassSurface, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: COLORS.glassBorder, gap: 4, opacity: 0.72 },
  inboxEventRowUnread: { borderColor: COLORS.heroBorder, backgroundColor: COLORS.cardElevated, opacity: 1 },
  unreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.sky },
  inboxStatusBadge: { backgroundColor: COLORS.primarySoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: COLORS.heroBorder },
  planOptionCard: { padding: 14, backgroundColor: COLORS.glassSurface, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.glassBorder, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  planOptionCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  title: { color: COLORS.text, fontSize: 16, fontWeight: "800", marginBottom: 4 },
  muted: { color: COLORS.muted, fontSize: 12 },
  chip: { backgroundColor: COLORS.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, minHeight: 38, justifyContent: "center", borderWidth: 1, borderColor: COLORS.glassBorder },
  chipActive: { backgroundColor: COLORS.emerald, borderColor: COLORS.emerald },
  chipText: { color: COLORS.text, fontWeight: "700", fontSize: 12 },
  input: { flex: 1, minHeight: 46, backgroundColor: COLORS.surface, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: COLORS.text, borderWidth: 1, borderColor: COLORS.glassBorder },
  btn: { backgroundColor: COLORS.emerald, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 46, justifyContent: "center" },
  primaryBtn: { backgroundColor: COLORS.primary, borderRadius: 999, minHeight: 50, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
  outlineBtn: { borderWidth: 1.5, borderColor: COLORS.glassBorder, borderRadius: 999, minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  baselineBanner: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: COLORS.glassBorder, marginTop: 4 },
  nav: { flexDirection: "row", alignItems: "center", marginHorizontal: 14, marginTop: 6, paddingHorizontal: 6, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: COLORS.glassBorder, backgroundColor: COLORS.surface, gap: 4 },
  navItem: { flex: 1, minHeight: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingVertical: 5, paddingHorizontal: 4 },
  navItemActive: { backgroundColor: COLORS.primarySoft },
  navActiveBar: { position: "absolute", top: 0, width: 20, height: 2.5, borderRadius: 2, backgroundColor: "transparent" },
  navActiveBarVisible: { backgroundColor: COLORS.primary },
});
