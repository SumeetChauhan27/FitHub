import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { TRAINING_CATEGORIES } from "../data/trainingCategories";
import { formatWeightEquipmentSummary } from "../data/weightTrainingSettings";
import { COLORS, RADII, SPACING, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { TrainingCategoryId } from "../types/fithub";
import {
  PersonalRecordItem,
  deduplicateSessionGuidance,
  findPersonalRecordLabel,
} from "../utils/exerciseGuidance";
import { ExerciseDetailModal } from "./ExerciseDetailModal";
import { ExerciseVisualSvg } from "./ExerciseVisualSvg";
import { AnimatedProgressBar } from "./DesignSystem";
import { FadeSlideIn, PressableScale } from "./MotionPrimitives";
import { TrainingCategoryCard } from "./TrainingCategoryCard";
import { WorkoutHistoryEntry, WorkoutHistoryModal } from "./WorkoutHistoryModal";

type AdaptMode = "standard" | "express_15m" | "no_equipment" | "low_energy";

interface Props {
  windowWidth: number;
  busyAction: boolean;
  daysPerWeek: number;
  preferredDurationMin: number;
  availableEquipment: string[];
  movementRestrictions: string[];
  selectedTrainingTypes: TrainingCategoryId[];
  activeWeightPlan: any | null;
  selectedPlanDayIdx: number;
  plan: any | null;
  adaptMode: AdaptMode;
  weightUnit: "kg" | "lb";
  personalRecords: PersonalRecordItem[];
  workoutHistory?: WorkoutHistoryEntry[];
  onToggleTrainingType: (id: TrainingCategoryId) => void;
  onOpenSettings: () => void;
  onSelectPlanDay: (dayIdx: number) => void;
  onRestorePreviousPlan: () => void;
  onSwapPlanExercise: (sessionId: string, exerciseId: string) => void;
  onStartGuidedWorkout: (session: any) => void;
  onSkipPlanSession: (sessionId: string) => void;
  onSelectAdaptMode: (mode: AdaptMode) => void;
  onOpenFeedbackModal: () => void;
}

const ADAPT_OPTIONS: { id: AdaptMode; label: string; hint: string }[] = [
  { id: "standard", label: "Standard", hint: "Full split" },
  { id: "express_15m", label: "15m Express", hint: "Short" },
  { id: "no_equipment", label: "Light / Bands", hint: "Minimal" },
  { id: "low_energy", label: "Gentle Pace", hint: "Recovery" },
];

export const TrainingTab: React.FC<Props> = ({
  windowWidth,
  busyAction,
  daysPerWeek,
  preferredDurationMin,
  availableEquipment,
  movementRestrictions,
  selectedTrainingTypes,
  activeWeightPlan,
  selectedPlanDayIdx,
  plan,
  adaptMode,
  weightUnit,
  personalRecords,
  workoutHistory = [],
  onToggleTrainingType,
  onOpenSettings,
  onSelectPlanDay,
  onRestorePreviousPlan,
  onSwapPlanExercise,
  onStartGuidedWorkout,
  onSkipPlanSession,
  onSelectAdaptMode,
  onOpenFeedbackModal,
}) => {
  const [modalitiesExpanded, setModalitiesExpanded] = useState(false);
  const [showFullRationale, setShowFullRationale] = useState(false);
  const [flowGuideOpen, setFlowGuideOpen] = useState(false);
  const [detailExercise, setDetailExercise] = useState<{
    ex: any;
    sessionId?: string;
    canSwap: boolean;
  } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const sessions: any[] = activeWeightPlan?.sessions || [];
  const curSess =
    sessions.find((s: any) => s.day_index === selectedPlanDayIdx) || sessions[0] || null;
  const latestAdapt = (activeWeightPlan?.adaptations || [])[0];

  const { trainingDaysCount, completedDaysCount, progressPct } = useMemo(() => {
    const workoutDays = sessions.filter((s: any) => !s.is_rest_day);
    const doneDays = workoutDays.filter((s: any) => s.status === "completed");
    const total = Math.max(1, workoutDays.length || activeWeightPlan?.days_per_week || 1);
    return {
      trainingDaysCount: workoutDays.length || activeWeightPlan?.days_per_week || 0,
      completedDaysCount: doneDays.length,
      progressPct: Math.min(100, Math.round((doneDays.length / total) * 100)),
    };
  }, [sessions, activeWeightPlan]);

  const sessionGuidance = useMemo(
    () => deduplicateSessionGuidance(plan?.exercises || []),
    [plan?.exercises]
  );

  const splitTitle = activeWeightPlan?.split_type
    ? String(activeWeightPlan.split_type)
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : "Weekly Split";

  return (
    <View style={styles.container}>
      {/* A. COMPACT TRAINING HEADER */}
      <FadeSlideIn delayMs={0}>
        <View style={styles.surfaceCard}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerTitleGroup}>
              <View style={styles.activeStatusRow}>
                <View style={styles.activeDot} />
                <Text style={styles.activeStatusLabel}>WEIGHT TRAINING ACTIVE</Text>
              </View>
              <Text style={styles.headerSubline}>
                Strength & Hypertrophy · Other 5 modalities coming soon
              </Text>
            </View>

            <View style={styles.headerActionsRow}>
              <TouchableOpacity
                style={styles.ghostPillBtn}
                hitSlop={TOUCH.a11yHitSlop}
                onPress={() => setHistoryOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Open Workout History and PRs"
              >
                <Text style={styles.ghostPillBtnText}>History</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.settingsBtn}
                hitSlop={TOUCH.a11yHitSlop}
                onPress={onOpenSettings}
                accessibilityRole="button"
                accessibilityLabel="Open Weight Training Settings"
              >
                <Text style={styles.settingsBtnText}>⚙ Settings</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.ghostPillBtn}
                hitSlop={TOUCH.a11yHitSlop}
                onPress={() => setModalitiesExpanded((v) => !v)}
                accessibilityRole="button"
                accessibilityState={{ expanded: modalitiesExpanded }}
                accessibilityLabel="Toggle all 6 training modalities"
              >
                <Text style={styles.ghostPillBtnText}>
                  {modalitiesExpanded ? "Hide" : "All 6"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.hairline} />

          <TouchableOpacity
            onPress={onOpenSettings}
            activeOpacity={0.8}
            style={styles.preferencesStrip}
            accessibilityRole="button"
            accessibilityLabel="Edit Equipment, Schedule and Safety settings"
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={TYPOGRAPHY.microLabel}>Equipment, Schedule & Safety</Text>
              <Text style={styles.prefValueText} numberOfLines={2}>
                {daysPerWeek} days/wk · {preferredDurationMin} min ·{" "}
                {formatWeightEquipmentSummary(availableEquipment)}
                {movementRestrictions.length > 0
                  ? ` · Protect: ${movementRestrictions.join(", ").replace(/_/g, " ")}`
                  : ""}
              </Text>
            </View>
            <Text style={styles.editLinkText}>Edit ›</Text>
          </TouchableOpacity>

          {modalitiesExpanded && (
            <View style={styles.modalitiesDrawer}>
              <View style={styles.hairline} />
              <Text style={TYPOGRAPHY.meta}>
                Cardio, Isometric, HIIT, Flexibility & Mobility, and Bodyweight remain disabled until their tracks launch.
              </Text>
              <View style={styles.modalitiesGrid}>
                {TRAINING_CATEGORIES.map((cat) => (
                  <TrainingCategoryCard
                    key={cat.id}
                    category={cat}
                    selected={selectedTrainingTypes.includes(cat.id)}
                    cardWidth={windowWidth >= 960 ? "31.8%" : windowWidth >= 600 ? "48.2%" : "100%"}
                    onToggle={onToggleTrainingType}
                  />
                ))}
              </View>
            </View>
          )}
        </View>
      </FadeSlideIn>

      {/* B. REDESIGNED MY WEEKLY PLAN SECTION */}
      {activeWeightPlan && (
        <FadeSlideIn delayMs={40}>
          <View style={styles.surfaceCard}>
            <View style={styles.planHeaderRow}>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={styles.planKickerRow}>
                  <Text style={TYPOGRAPHY.microLabel}>MY WEEKLY PLAN</Text>
                  <View style={styles.versionBadge}>
                    <Text style={styles.versionBadgeText}>v{activeWeightPlan.version}</Text>
                  </View>
                </View>
                <Text style={TYPOGRAPHY.sectionHeading}>{splitTitle}</Text>
              </View>

              {activeWeightPlan.can_restore_previous && (
                <TouchableOpacity
                  style={styles.restoreBtn}
                  hitSlop={TOUCH.a11yHitSlop}
                  accessibilityRole="button"
                  accessibilityLabel="Restore previous weekly plan"
                  onPress={onRestorePreviousPlan}
                  disabled={busyAction}
                >
                  <Text style={styles.restoreBtnText}>Restore Prior</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.planMetaBar}>
              <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat]}>
                {activeWeightPlan.days_per_week} days/wk · {activeWeightPlan.session_duration_min} min
              </Text>
              <Text style={[styles.progressCountText, TYPOGRAPHY.numericStat]}>
                {completedDaysCount}/{trainingDaysCount} done
              </Text>
            </View>

            <AnimatedProgressBar
              valuePct={progressPct}
              color={COLORS.emerald}
              height={5}
              label={`Weekly plan completion ${completedDaysCount} of ${trainingDaysCount} sessions`}
            />

            {!!activeWeightPlan.rationale_summary && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setShowFullRationale((v) => !v)}
              >
                <Text
                  style={TYPOGRAPHY.meta}
                  numberOfLines={showFullRationale ? undefined : 2}
                >
                  {activeWeightPlan.rationale_summary}
                </Text>
              </TouchableOpacity>
            )}

            {!!latestAdapt && (
              <View style={styles.eventLeftStripe}>
                <Text style={styles.eventKicker}>
                  LATEST ADAPTATION · {String(latestAdapt.trigger_type).replace(/_/g, " ").toUpperCase()}
                </Text>
                <Text style={TYPOGRAPHY.meta} numberOfLines={2}>
                  {latestAdapt.reason}
                </Text>
              </View>
            )}

            {/* Horizontal Day Selector */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.daySelectorRow}
            >
              {sessions.map((s: any) => {
                const active = s.day_index === curSess?.day_index;
                const isCompleted = !s.is_rest_day && s.status === "completed";
                const isSkipped = !s.is_rest_day && s.status === "skipped";
                const statusShort = s.is_rest_day
                  ? "Rest"
                  : isCompleted
                  ? "✓ Done"
                  : isSkipped
                  ? "Skipped"
                  : "Planned";

                return (
                  <TouchableOpacity
                    key={s.id}
                    activeOpacity={0.82}
                    onPress={() => onSelectPlanDay(s.day_index)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${s.day_label}, ${statusShort}`}
                    style={[
                      styles.dayPill,
                      s.is_rest_day && styles.dayPillRest,
                      isCompleted && styles.dayPillCompleted,
                      active && styles.dayPillSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayPillTitle,
                        active && { color: COLORS.primary },
                        isCompleted && !active && { color: COLORS.emerald },
                      ]}
                    >
                      {s.day_label}
                    </Text>
                    <Text
                      style={[
                        styles.dayPillStatus,
                        active && { color: COLORS.text },
                        isCompleted && !active && { color: COLORS.emerald },
                      ]}
                      numberOfLines={1}
                    >
                      {statusShort}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {curSess && (
              <View style={styles.selectedDayContainer}>
                <View style={styles.hairline} />

                <View style={styles.dayFocusHeader}>
                  <Text style={[TYPOGRAPHY.cardTitle, { flex: 1 }]} numberOfLines={2}>
                    {curSess.focus_title}
                  </Text>
                  <View
                    style={[
                      styles.statePill,
                      curSess.is_rest_day
                        ? styles.statePillRest
                        : curSess.status === "completed"
                        ? styles.statePillDone
                        : styles.statePillPending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statePillText,
                        curSess.status === "completed" && !curSess.is_rest_day && { color: COLORS.emerald },
                        curSess.is_rest_day && { color: COLORS.muted },
                      ]}
                    >
                      {curSess.is_rest_day ? "REST" : String(curSess.status).toUpperCase()}
                    </Text>
                  </View>
                </View>

                {curSess.is_rest_day ? (
                  <Text style={TYPOGRAPHY.body}>
                    Scheduled recovery day to protect neuromuscular readiness. Light walking or gentle mobility is great; avoid compressing missed sessions onto rest days.
                  </Text>
                ) : (
                  <>
                    {/* C. MODERN VISUAL EXERCISE TILES (TAPPABLE FOR DETAILS) */}
                    <View>
                      {(curSess.prescribed_exercises || []).map((ex: any, idx: number) => {
                        const prLabel = findPersonalRecordLabel(
                          ex.name,
                          personalRecords,
                          weightUnit
                        );
                        const isLast =
                          idx === (curSess.prescribed_exercises || []).length - 1;
                        return (
                          <TouchableOpacity
                            key={ex.exercise_id}
                            activeOpacity={0.82}
                            accessibilityRole="button"
                            accessibilityLabel={`${ex.name}, ${ex.sets} sets of ${ex.rep_range || ex.reps}`}
                            accessibilityHint="Opens exercise instructions, form checks, and swap option"
                            onPress={() =>
                              setDetailExercise({
                                ex,
                                sessionId: curSess.id,
                                canSwap: curSess.status === "pending",
                              })
                            }
                            style={[styles.exerciseTileRow, !isLast && styles.exerciseRowBorder]}
                          >
                            <ExerciseVisualSvg
                              animationType={ex.animation_type}
                              equipment={ex.equipment}
                              primaryMuscle={ex.primary_muscle}
                              size="sm"
                            />
                            <View style={styles.exerciseMainCol}>
                              <View style={styles.exerciseTopLine}>
                                <Text
                                  style={[TYPOGRAPHY.exerciseName, { flex: 1 }]}
                                  numberOfLines={2}
                                >
                                  {ex.name}
                                </Text>
                                <View style={styles.setsRepsBadge}>
                                  <Text style={[styles.setsRepsText, TYPOGRAPHY.numericStat]}>
                                    {ex.sets} × {ex.rep_range || ex.reps}
                                  </Text>
                                </View>
                              </View>

                              <View style={styles.exerciseTagsRow}>
                                <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat]}>
                                  {ex.rest_seconds}s rest · {ex.equipment} · {ex.primary_muscle}
                                </Text>
                                {!!prLabel && (
                                  <View style={styles.prBadge}>
                                    <Text style={[styles.prBadgeText, TYPOGRAPHY.numericStat]}>
                                      {prLabel}
                                    </Text>
                                  </View>
                                )}
                              </View>

                              <View style={styles.exerciseFooterRow}>
                                <Text style={[styles.loadCueText, { flex: 1 }]} numberOfLines={1}>
                                  {ex.load_guidance || "Tap for technique & history"}
                                </Text>
                                <Text style={styles.detailsChevron}>Details ›</Text>
                              </View>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {(!!activeWeightPlan.warmup_guidance || !!activeWeightPlan.cooldown_guidance) && (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => setFlowGuideOpen((v) => !v)}
                        style={styles.flowToggleStrip}
                      >
                        <Text style={TYPOGRAPHY.microLabel}>WARM-UP & COOL-DOWN PROTOCOL</Text>
                        <Text style={styles.detailsChevron}>
                          {flowGuideOpen ? "Hide" : "View"}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {flowGuideOpen && (
                      <View style={styles.flowGuideCard}>
                        {!!activeWeightPlan.warmup_guidance && (
                          <View style={styles.flowPillRow}>
                            <View style={styles.flowPillBadge}>
                              <Text style={styles.flowPillBadgeText}>WARM-UP</Text>
                            </View>
                            <Text style={[TYPOGRAPHY.meta, { flex: 1 }]}>
                              {activeWeightPlan.warmup_guidance}
                            </Text>
                          </View>
                        )}
                        {!!activeWeightPlan.cooldown_guidance && (
                          <View style={styles.flowPillRow}>
                            <View style={[styles.flowPillBadge, styles.flowPillCooldown]}>
                              <Text style={[styles.flowPillBadgeText, { color: COLORS.emerald }]}>
                                COOL-DOWN
                              </Text>
                            </View>
                            <Text style={[TYPOGRAPHY.meta, { flex: 1 }]}>
                              {activeWeightPlan.cooldown_guidance}
                            </Text>
                          </View>
                        )}
                      </View>
                    )}

                    {curSess.status === "pending" && (
                      <View style={styles.planActionsBlock}>
                        <PressableScale
                          style={[styles.primaryCta, busyAction && styles.disabledOpacity]}
                          onPress={() => onStartGuidedWorkout(curSess)}
                          disabled={busyAction}
                        >
                          <Text style={styles.primaryCtaText}>▶ Start Guided Workout</Text>
                        </PressableScale>
                        <View style={styles.secondaryActionsRow}>
                          <PressableScale
                            style={[styles.completeCtaCompact, { flex: 1 }]}
                            onPress={onOpenFeedbackModal}
                            disabled={busyAction}
                          >
                            <Text style={styles.completeCtaCompactText}>
                              ✓ Log Workout & Feedback
                            </Text>
                          </PressableScale>
                          <TouchableOpacity
                            style={styles.skipDayBtn}
                            onPress={() => onSkipPlanSession(curSess.id)}
                            disabled={busyAction}
                          >
                            <Text style={styles.skipDayText}>Skip Day</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </>
                )}
              </View>
            )}
          </View>
        </FadeSlideIn>
      )}

      {/* D, E & F. QUICK SESSION ADAPTATION + ACTIVE WORKOUT PREVIEW */}
      <FadeSlideIn delayMs={80}>
        <View style={styles.surfaceCard}>
          <View style={styles.adaptSectionHeader}>
            <Text style={TYPOGRAPHY.microLabel}>SESSION ADAPTATION</Text>
            <View style={styles.segmentedTrack}>
              {ADAPT_OPTIONS.map((opt) => {
                const selected = adaptMode === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => onSelectAdaptMode(opt.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[styles.segmentBtn, selected && styles.segmentBtnActive]}
                  >
                    <Text
                      style={[styles.segmentLabel, selected && styles.segmentLabelActive]}
                      numberOfLines={1}
                    >
                      {opt.label}
                    </Text>
                    <Text
                      style={[
                        styles.segmentHint,
                        selected && { color: "rgba(255,255,255,0.85)" },
                      ]}
                      numberOfLines={1}
                    >
                      {opt.hint}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.hairline} />

          {/* D. PROMINENT ACTIVE SESSION METADATA */}
          <View style={styles.activeSessionHero}>
            <Text style={TYPOGRAPHY.sectionHeading} numberOfLines={2}>
              {plan ? plan.title : "Weight Training Session"}
            </Text>
            {plan && (
              <View style={styles.sessionStatsRow}>
                <View style={styles.sessionStatPill}>
                  <Text style={[styles.sessionStatVal, TYPOGRAPHY.numericStat]}>
                    ⏱ {plan.duration_min} min
                  </Text>
                </View>
                <View style={styles.sessionStatPill}>
                  <Text style={[styles.sessionStatVal, TYPOGRAPHY.numericStat]}>
                    🔥 ~{plan.estimated_calories} kcal
                  </Text>
                </View>
                <View style={styles.sessionStatPill}>
                  <Text style={[styles.sessionStatVal, TYPOGRAPHY.numericStat]}>
                    {(plan.exercises || []).length} lifts
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Clean Visual Exercise Rows — tap any row for ExerciseDetailModal */}
          <View>
            {(plan?.exercises || []).map((ex: any, idx: number) => {
              const exId = String(ex.exercise_id || ex.name || idx);
              const uniqueCue = sessionGuidance.perExerciseCue[exId];
              const uniqueFix = sessionGuidance.perExerciseCorrection[exId];
              const prLabel = findPersonalRecordLabel(ex.name, personalRecords, weightUnit);
              const isLast = idx === (plan?.exercises || []).length - 1;

              return (
                <TouchableOpacity
                  key={exId}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel={`${ex.name}, ${ex.sets} sets of ${ex.reps}`}
                  accessibilityHint="Opens exercise technique and form instructions"
                  onPress={() => setDetailExercise({ ex, canSwap: false })}
                  style={[styles.exerciseTileRow, !isLast && styles.exerciseRowBorder]}
                >
                  <ExerciseVisualSvg
                    animationType={ex.animation_type}
                    equipment={ex.equipment}
                    primaryMuscle={ex.primary_muscle}
                    size="sm"
                  />
                  <View style={styles.exerciseMainCol}>
                    <View style={styles.exerciseTopLine}>
                      <Text style={[TYPOGRAPHY.exerciseName, { flex: 1 }]} numberOfLines={2}>
                        {ex.name}
                      </Text>
                      <View style={styles.setsRepsBadge}>
                        <Text style={[styles.setsRepsText, TYPOGRAPHY.numericStat]}>
                          {ex.sets} × {ex.reps}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.exerciseTagsRow}>
                      <Text style={TYPOGRAPHY.meta}>
                        {ex.primary_muscle}
                        {ex.equipment ? ` · ${ex.equipment}` : ""}
                      </Text>
                      {!!prLabel && (
                        <View style={styles.prBadge}>
                          <Text style={[styles.prBadgeText, TYPOGRAPHY.numericStat]}>
                            {prLabel}
                          </Text>
                        </View>
                      )}
                    </View>

                    {!!uniqueCue && (
                      <Text style={styles.loadCueText} numberOfLines={1}>
                        {uniqueCue}
                      </Text>
                    )}

                    {!!uniqueFix && (
                      <View style={styles.restrainedCorrectionRow}>
                        <Text style={styles.restrainedCorrectionText} numberOfLines={2}>
                          Form check: {uniqueFix}
                        </Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Grouped execution guidance as crisp numbered coaching pills */}
          {sessionGuidance.sharedCues.length > 0 && (
            <View style={styles.sharedGuidanceBox}>
              <Text style={TYPOGRAPHY.microLabel}>COACHING FOCUS</Text>
              <View style={{ gap: 6, marginTop: 2 }}>
                {sessionGuidance.sharedCues.slice(0, 3).map((cue, idx) => (
                  <View key={idx} style={styles.coachingStepRow}>
                    <View style={styles.coachingDot}>
                      <Text style={styles.coachingDotText}>{idx + 1}</Text>
                    </View>
                    <Text style={[TYPOGRAPHY.meta, { flex: 1 }]}>{cue}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* F. PROMINENT WORKOUT COMPLETION ACTION */}
          <PressableScale
            style={[styles.completeCtaPrimary, busyAction && styles.disabledOpacity]}
            disabled={busyAction}
            onPress={onOpenFeedbackModal}
            accessibilityRole="button"
            accessibilityLabel="Log Workout and Feedback"
          >
            <Text style={styles.completeCtaPrimaryText}>✓ Log Workout & Feedback</Text>
          </PressableScale>
        </View>
      </FadeSlideIn>

      {/* Exercise Detail Sheet */}
      <ExerciseDetailModal
        visible={Boolean(detailExercise)}
        exercise={detailExercise?.ex || null}
        weightUnit={weightUnit}
        canSwap={Boolean(detailExercise?.canSwap && detailExercise?.sessionId)}
        personalRecords={personalRecords}
        onSwapExercise={
          detailExercise?.sessionId && detailExercise?.ex?.exercise_id
            ? () => onSwapPlanExercise(detailExercise.sessionId!, detailExercise.ex.exercise_id)
            : undefined
        }
        onClose={() => setDetailExercise(null)}
      />

      {/* Workout History & PR Sheet */}
      <WorkoutHistoryModal
        visible={historyOpen}
        history={workoutHistory}
        personalRecords={personalRecords}
        weightUnit={weightUnit}
        onClose={() => setHistoryOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md + 2,
  },
  surfaceCard: {
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  hairline: {
    height: 1,
    backgroundColor: COLORS.divider,
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: SPACING.sm,
  },
  headerTitleGroup: {
    flex: 1,
    gap: 3,
  },
  activeStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.emerald,
  },
  activeStatusLabel: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  headerSubline: {
    ...TYPOGRAPHY.meta,
  },
  headerActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 6,
  },
  settingsBtn: {
    minHeight: TOUCH.compactHeight,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(10, 132, 255, 0.35)",
    justifyContent: "center",
  },
  settingsBtnText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  ghostPillBtn: {
    minHeight: TOUCH.compactHeight,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
  },
  ghostPillBtnText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  preferencesStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    minHeight: 40,
  },
  prefValueText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
  editLinkText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  modalitiesDrawer: {
    gap: SPACING.md,
  },
  modalitiesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "space-between",
  },
  planHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: SPACING.sm,
  },
  planKickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  versionBadge: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xs,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  versionBadgeText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700",
  },
  restoreBtn: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.amberSoft,
    justifyContent: "center",
  },
  restoreBtnText: {
    color: COLORS.amber,
    fontSize: 11,
    fontWeight: "700",
  },
  planMetaBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressCountText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "700",
  },
  progressTrack: {
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    overflow: "hidden",
  },
  progressFill: {
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.emerald,
  },
  eventLeftStripe: {
    borderLeftWidth: 2.5,
    borderLeftColor: COLORS.emerald,
    paddingLeft: 10,
    gap: 2,
  },
  eventKicker: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  daySelectorRow: {
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  dayPill: {
    minWidth: 74,
    minHeight: 58,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  dayPillRest: {
    borderStyle: "dashed",
    opacity: 0.78,
  },
  dayPillCompleted: {
    borderColor: "rgba(16, 185, 129, 0.45)",
    backgroundColor: COLORS.emeraldSoft,
  },
  dayPillSelected: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
    opacity: 1,
  },
  dayPillTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  dayPillStatus: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  selectedDayContainer: {
    gap: SPACING.md,
  },
  dayFocusHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: SPACING.sm,
  },
  statePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  statePillPending: {
    backgroundColor: COLORS.primarySoft,
  },
  statePillDone: {
    backgroundColor: COLORS.emeraldSoft,
  },
  statePillRest: {
    backgroundColor: COLORS.surface,
  },
  statePillText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  exerciseTileRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.md,
    paddingVertical: SPACING.md,
  },
  exerciseRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  exerciseMainCol: {
    flex: 1,
    gap: 4,
  },
  exerciseTopLine: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  setsRepsBadge: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADII.xs,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  setsRepsText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "700",
  },
  exerciseTagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  prBadge: {
    backgroundColor: COLORS.amberSoft,
    borderRadius: RADII.xs,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  prBadgeText: {
    color: COLORS.amber,
    fontSize: 11,
    fontWeight: "700",
  },
  exerciseFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  loadCueText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  detailsChevron: {
    color: COLORS.sky,
    fontSize: 12,
    fontWeight: "700",
  },
  flowToggleStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  flowGuideCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  flowPillRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm,
  },
  flowPillBadge: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADII.xs,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  flowPillCooldown: {
    backgroundColor: COLORS.emeraldSoft,
  },
  flowPillBadgeText: {
    color: COLORS.sky,
    fontSize: 9,
    fontWeight: "800",
  },
  planActionsBlock: {
    gap: SPACING.sm,
    marginTop: 2,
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
    fontWeight: "700",
  },
  secondaryActionsRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  completeCtaCompact: {
    minHeight: TOUCH.minHeight,
    borderRadius: RADII.md,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.md,
  },
  completeCtaCompactText: {
    color: "#032219",
    fontSize: 13,
    fontWeight: "800",
  },
  skipDayBtn: {
    minHeight: TOUCH.minHeight,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    alignItems: "center",
    justifyContent: "center",
  },
  skipDayText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  adaptSectionHeader: {
    gap: SPACING.sm,
  },
  segmentedTrack: {
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  segmentBtn: {
    flexGrow: 1,
    minWidth: "22%",
    minHeight: 42,
    borderRadius: RADII.sm,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    paddingVertical: 5,
    gap: 1,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.primary,
  },
  segmentLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  segmentLabelActive: {
    color: "#FFFFFF",
  },
  segmentHint: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "600",
  },
  activeSessionHero: {
    gap: SPACING.sm,
  },
  sessionStatsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  sessionStatPill: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  sessionStatVal: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "700",
  },
  restrainedCorrectionRow: {
    marginTop: 2,
    borderLeftWidth: 2,
    borderLeftColor: COLORS.amber,
    backgroundColor: COLORS.amberSoft,
    borderRadius: RADII.xs,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  restrainedCorrectionText: {
    color: COLORS.amber,
    fontSize: 11,
    fontWeight: "500",
    lineHeight: 16,
  },
  sharedGuidanceBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.md,
    gap: 4,
  },
  coachingStepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  coachingDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  coachingDotText: {
    color: COLORS.sky,
    fontSize: 10,
    fontWeight: "800",
  },
  completeCtaPrimary: {
    minHeight: 50,
    borderRadius: RADII.md,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.lg,
    marginTop: 2,
  },
  completeCtaPrimaryText: {
    color: "#032219",
    fontSize: 15,
    fontWeight: "800",
  },
  disabledOpacity: {
    opacity: 0.58,
  },
});
