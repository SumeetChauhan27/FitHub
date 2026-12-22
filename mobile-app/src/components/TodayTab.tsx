import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { AppLanguage, translateText } from "../data/i18n";
import { COLORS, RADII, SPACING, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { CalorieMacroRingSvg } from "./CalorieMacroRingSvg";
import { AnimatedProgressBar } from "./DesignSystem";
import { FadeSlideIn, PressableScale, useReducedMotion } from "./MotionPrimitives";
import { MuscleRecoverySvg } from "./MuscleRecoverySvg";
import { WeeklyCalendarStrip } from "./WeeklyCalendarStrip";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Props {
  appLanguage: AppLanguage;
  dash: any;
  activeWeightPlan: any | null;
  selectedPlanDayIdx: number;
  daysPerWeek: number;
  challenge90: any | null;
  badgesPayload: any | null;
  notifData: any | null;
  busyAction: boolean;
  onStartGuidedWorkout: () => void;
  onSelectDayFromCalendar: (dayIndex: number) => void;
  onAddHabitDelta: (payload: {
    water_delta_ml?: number;
    steps_delta?: number;
    mindful_minutes_delta?: number;
  }) => void;
  onOpenProfile: () => void;
  onOpenDiet: () => void;
  onOpenNotifications: () => void;
}

export const TodayTab: React.FC<Props> = ({
  appLanguage,
  dash,
  activeWeightPlan,
  selectedPlanDayIdx,
  daysPerWeek,
  challenge90,
  badgesPayload,
  notifData,
  busyAction,
  onStartGuidedWorkout,
  onSelectDayFromCalendar,
  onAddHabitDelta,
  onOpenProfile,
  onOpenDiet,
  onOpenNotifications,
}) => {
  const reducedMotion = useReducedMotion();

  const readinessScore = Math.max(
    0,
    Math.min(100, Math.round(Number(dash?.overall_readiness_score ?? 90)))
  );
  const readinessRadius = 35;
  const readinessCirc = 2 * Math.PI * readinessRadius;
  const readinessRatio = readinessScore / 100;

  const readinessAnim = useRef(
    new Animated.Value(reducedMotion ? readinessRatio : 0)
  ).current;

  useEffect(() => {
    if (reducedMotion) {
      readinessAnim.setValue(readinessRatio);
      return;
    }
    const anim = Animated.timing(readinessAnim, {
      toValue: readinessRatio,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [readinessRatio, readinessAnim, reducedMotion]);

  const readinessOffset = readinessAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [readinessCirc, 0],
  });

  const firstName = String(dash?.user?.full_name || "Athlete").split(" ")[0];
  const macros = dash?.calorie_balance?.macros || {};
  const habits = dash?.habits || {};
  const waterMl = Number(habits.water_ml || 0);
  const waterTargetMl = Math.max(1, Number(habits.water_target_ml || 2500));
  const waterPct = Math.min(100, Math.round((waterMl / waterTargetMl) * 100));
  const stepsCount = Number(habits.steps || 0);
  const stepsPct = Math.min(100, Math.round((stepsCount / 8000) * 100));
  const mindfulMin = Number(habits.mindful_minutes || 0);
  const mindfulPct = Math.min(100, Math.round((mindfulMin / 15) * 100));

  const sessions: any[] = activeWeightPlan?.sessions || [];
  const nextSession =
    sessions.find(
      (s: any) => s.id === activeWeightPlan?.next_session_id || (!s.is_rest_day && s.status === "pending")
    ) || sessions.find((s: any) => !s.is_rest_day);

  const badgeEarned =
    badgesPayload?.summary?.earned_count ?? dash?.badges_summary?.earned_count ?? 0;
  const badgeTotal =
    badgesPayload?.summary?.total_count ?? dash?.badges_summary?.total_count ?? 13;
  const unreadAlerts = Number(
    notifData?.unread_count ?? dash?.unread_notifications_count ?? 0
  );

  const challengeDay = Number(challenge90?.current_day || 0);
  const challengeTotal = Math.max(1, Number(challenge90?.total_days || 90));
  const challengePct = challenge90?.enrolled
    ? Math.min(100, Math.round((challengeDay / challengeTotal) * 100))
    : 0;

  return (
    <View style={styles.container}>
      {/* 3.B MAIN READINESS HERO WITH AMBIENT RADIAL LIGHTING & ANIMATED RING */}
      <FadeSlideIn delayMs={0}>
        <View style={styles.heroCard}>
          {/* Subtle ambient radial gradient lighting rendered cleanly with SVG */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 220">
              <Defs>
                <RadialGradient id="heroGlowBlue" cx="85%" cy="20%" r="72%">
                  <Stop offset="0%" stopColor={COLORS.primary} stopOpacity="0.24" />
                  <Stop offset="65%" stopColor={COLORS.violet} stopOpacity="0.08" />
                  <Stop offset="100%" stopColor={COLORS.card} stopOpacity="0" />
                </RadialGradient>
                <RadialGradient id="heroGlowViolet" cx="10%" cy="95%" r="55%">
                  <Stop offset="0%" stopColor={COLORS.violet} stopOpacity="0.14" />
                  <Stop offset="100%" stopColor={COLORS.card} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="220" fill="url(#heroGlowBlue)" />
              <Rect x="0" y="0" width="400" height="220" fill="url(#heroGlowViolet)" />
            </Svg>
          </View>

          <View style={styles.heroTopRow}>
            <View style={styles.heroLeft}>
              <View style={styles.focusBadge}>
                <View style={styles.focusDot} />
                <Text style={styles.focusBadgeText} numberOfLines={1}>
                  {translateText(appLanguage, "ready_to_train")} ·{" "}
                  {String(dash?.profile?.training_journey || "strength").replace(/_/g, " ")}
                </Text>
              </View>

              <Text style={styles.heroGreeting} numberOfLines={1}>
                Hey {firstName}
              </Text>
              <Text style={styles.heroRecommendation} numberOfLines={2}>
                {nextSession
                  ? `Next up: ${nextSession.focus_title}`
                  : "Weight Training plan calibrated to your recovery."}
              </Text>
            </View>

            {/* Animated Readiness Ring */}
            <View style={styles.readinessRingBox}>
              <Svg width={86} height={86} viewBox="0 0 86 86">
                <Defs>
                  <LinearGradient id="readyRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <Stop offset="0%" stopColor={COLORS.primary} />
                    <Stop offset="100%" stopColor={COLORS.sky} />
                  </LinearGradient>
                </Defs>
                <Circle
                  cx="43"
                  cy="43"
                  r={readinessRadius}
                  stroke="rgba(148, 163, 184, 0.16)"
                  strokeWidth="7"
                  fill="none"
                />
                <AnimatedCircle
                  cx="43"
                  cy="43"
                  r={readinessRadius}
                  stroke="url(#readyRingGrad)"
                  strokeWidth="7"
                  strokeDasharray={`${readinessCirc} ${readinessCirc}`}
                  strokeDashoffset={readinessOffset}
                  strokeLinecap="round"
                  transform="rotate(-90 43 43)"
                  fill="none"
                />
              </Svg>
              <View style={styles.readinessCenter} pointerEvents="none">
                <Text style={[styles.readinessPctText, TYPOGRAPHY.numericStat]}>
                  {readinessScore}%
                </Text>
                <Text style={styles.readinessSubLabel}>READY</Text>
              </View>
            </View>
          </View>

          <View style={styles.heroBottomBar}>
            <View style={styles.telemetryPills}>
              <View style={styles.glassMiniPill}>
                <Text style={[styles.glassMiniText, TYPOGRAPHY.numericStat]}>
                  🔥 {dash?.user?.current_streak_days ?? 0}d streak
                </Text>
              </View>
              <View style={styles.glassMiniPill}>
                <Text style={[styles.glassMiniText, TYPOGRAPHY.numericStat]}>
                  🪙 {dash?.user?.grow_coins ?? 0} Coins
                </Text>
              </View>
            </View>

            <PressableScale
              onPress={onStartGuidedWorkout}
              accessibilityLabel={
                activeWeightPlan?.next_session_id
                  ? translateText(appLanguage, "start_session")
                  : translateText(appLanguage, "train_now")
              }
              style={styles.heroStartBtn}
            >
              <Text style={styles.heroStartText}>
                ▶{" "}
                {activeWeightPlan?.next_session_id
                  ? translateText(appLanguage, "start_session")
                  : translateText(appLanguage, "train_now")}
              </Text>
            </PressableScale>
          </View>
        </View>
      </FadeSlideIn>

      {/* 3.C WEEKLY CONSISTENCY */}
      {activeWeightPlan && (
        <FadeSlideIn delayMs={40}>
          <WeeklyCalendarStrip
            sessions={activeWeightPlan.sessions || []}
            nextSessionId={activeWeightPlan.next_session_id}
            selectedDayIdx={selectedPlanDayIdx}
            streakDays={Number(dash?.user?.current_streak_days || 0)}
            completedDays={Number(activeWeightPlan.perfect_week?.completed_days || 0)}
            plannedDays={Number(activeWeightPlan.perfect_week?.planned_days || daysPerWeek || 4)}
            onSelectDay={onSelectDayFromCalendar}
          />
        </FadeSlideIn>
      )}

      {/* 3.D NUTRITION & MACROS ANALYTICS */}
      <FadeSlideIn delayMs={80}>
        <View style={styles.glassCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={TYPOGRAPHY.microLabel}>NUTRITION TELEMETRY</Text>
            <TouchableOpacity onPress={onOpenDiet} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.sectionLink}>Diet & Logs ›</Text>
            </TouchableOpacity>
          </View>
          <CalorieMacroRingSvg
            goal={dash?.calorie_balance?.goal_kcal ?? 2000}
            food={dash?.calorie_balance?.food_kcal ?? 0}
            exercise={dash?.calorie_balance?.exercise_kcal ?? 0}
            remaining={dash?.calorie_balance?.remaining_kcal ?? 2000}
            macros={macros}
          />
        </View>
      </FadeSlideIn>

      {/* 3.E DAILY HABITS */}
      <FadeSlideIn delayMs={120}>
        <View style={styles.glassCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={TYPOGRAPHY.microLabel}>DAILY HABITS</Text>
            <Text style={TYPOGRAPHY.meta}>Quick log</Text>
          </View>

          <View style={styles.habitsList}>
            {/* Hydration */}
            <View style={styles.habitRow}>
              <View style={styles.habitInfoCol}>
                <View style={styles.habitTitleLine}>
                  <Text style={styles.habitTitle}>💧 Water</Text>
                  <Text style={[styles.habitValText, TYPOGRAPHY.numericStat]}>
                    {waterMl} / {waterTargetMl} ml
                  </Text>
                </View>
                <AnimatedProgressBar
                  valuePct={waterPct}
                  color={COLORS.sky}
                  trackColor={COLORS.surface}
                  height={5}
                  label={`Water intake ${waterMl} of ${waterTargetMl} ml`}
                />
              </View>
              <PressableScale
                disabled={busyAction}
                hitSlop={TOUCH.a11yHitSlop}
                accessibilityLabel={`Add 250 ml water, current ${waterMl} ml`}
                onPress={() => onAddHabitDelta({ water_delta_ml: 250 })}
                style={styles.habitActionBtn}
              >
                <Text style={styles.habitActionLabel}>+250ml</Text>
              </PressableScale>
            </View>

            <View style={styles.hairline} />

            {/* Steps */}
            <View style={styles.habitRow}>
              <View style={styles.habitInfoCol}>
                <View style={styles.habitTitleLine}>
                  <Text style={styles.habitTitle}>👟 Steps</Text>
                  <Text style={[styles.habitValText, TYPOGRAPHY.numericStat]}>
                    {stepsCount.toLocaleString()} steps
                  </Text>
                </View>
                <AnimatedProgressBar
                  valuePct={stepsPct}
                  color={COLORS.emerald}
                  trackColor={COLORS.surface}
                  height={5}
                  label={`Steps count ${stepsCount}`}
                />
              </View>
              <PressableScale
                disabled={busyAction}
                hitSlop={TOUCH.a11yHitSlop}
                accessibilityLabel={`Add 1000 steps, current ${stepsCount} steps`}
                onPress={() => onAddHabitDelta({ steps_delta: 1000 })}
                style={styles.habitActionBtn}
              >
                <Text style={styles.habitActionLabel}>+1,000</Text>
              </PressableScale>
            </View>

            <View style={styles.hairline} />

            {/* Breathwork / Mindful Minutes */}
            <View style={styles.habitRow}>
              <View style={styles.habitInfoCol}>
                <View style={styles.habitTitleLine}>
                  <Text style={styles.habitTitle}>🧘 Breathwork</Text>
                  <Text style={[styles.habitValText, TYPOGRAPHY.numericStat]}>
                    {mindfulMin} min
                  </Text>
                </View>
                <AnimatedProgressBar
                  valuePct={mindfulPct}
                  color={COLORS.violet}
                  trackColor={COLORS.surface}
                  height={5}
                  label={`Breathwork ${mindfulMin} minutes`}
                />
              </View>
              <PressableScale
                disabled={busyAction}
                hitSlop={TOUCH.a11yHitSlop}
                accessibilityLabel={`Add 5 minutes breathwork, current ${mindfulMin} minutes`}
                onPress={() => onAddHabitDelta({ mindful_minutes_delta: 5 })}
                style={styles.habitActionBtn}
              >
                <Text style={styles.habitActionLabel}>+5m</Text>
              </PressableScale>
            </View>
          </View>
        </View>
      </FadeSlideIn>

      {/* 3.F CHALLENGES & BADGES ACHIEVEMENT SECTION */}
      <FadeSlideIn delayMs={150}>
        <View style={styles.achievementsRow}>
          <View style={{ flex: 1 }}>
            <PressableScale
              onPress={onOpenProfile}
              accessibilityLabel="90-Day Consistency Challenge summary"
              style={[styles.glassCard, styles.achievementTile]}
            >
              <View style={styles.achieveAccentBlue} />
              <Text style={styles.achieveKickerBlue}>90-DAY CHALLENGE</Text>
              <Text style={[styles.achieveHeadline, TYPOGRAPHY.numericStat]}>
                {challenge90?.enrolled
                  ? `Day ${challengeDay} / ${challengeTotal}`
                  : "Not Started"}
              </Text>
              <AnimatedProgressBar
                valuePct={challengePct}
                color={COLORS.primary}
                trackColor={COLORS.surface}
                height={5}
              />
              <Text style={TYPOGRAPHY.meta} numberOfLines={2}>
                {challenge90?.enrolled
                  ? `${challenge90.qualified_days} qualified · ${challenge90.reward_display}`
                  : "Earn 30d Pro free"}
              </Text>
            </PressableScale>
          </View>

          <View style={{ flex: 1 }}>
            <PressableScale
              onPress={unreadAlerts > 0 ? onOpenNotifications : onOpenProfile}
              accessibilityLabel="Badges summary across 5 categories"
              style={[styles.glassCard, styles.achievementTile]}
            >
              <View style={styles.achieveAccentEmerald} />
              <Text style={styles.achieveKickerEmerald}>5-CATEGORY BADGES</Text>
              <Text style={[styles.achieveHeadline, TYPOGRAPHY.numericStat]}>
                {badgeEarned} / {badgeTotal}
              </Text>
              <AnimatedProgressBar
                valuePct={Math.min(100, Math.round((badgeEarned / Math.max(1, badgeTotal)) * 100))}
                color={COLORS.emerald}
                trackColor={COLORS.surface}
                height={5}
              />
              <Text
                style={[
                  TYPOGRAPHY.meta,
                  unreadAlerts > 0 && { color: COLORS.sky, fontWeight: "700" },
                ]}
                numberOfLines={2}
              >
                {unreadAlerts > 0 ? `${unreadAlerts} unread alert(s) ›` : "0 unread alerts"}
              </Text>
            </PressableScale>
          </View>
        </View>
      </FadeSlideIn>

      {/* 3.G MUSCLE RECOVERY HEATMAP */}
      <FadeSlideIn delayMs={180}>
        <MuscleRecoverySvg
          recovery={dash?.muscle_recovery || {}}
          gender={dash?.profile?.gender || "male"}
        />
      </FadeSlideIn>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md + 2,
  },
  heroCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADII.lg + 2,
    borderWidth: 1,
    borderColor: COLORS.heroBorder,
    padding: SPACING.lg,
    gap: SPACING.md,
    overflow: "hidden",
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  heroLeft: {
    flex: 1,
    gap: 5,
  },
  focusBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(10, 132, 255, 0.28)",
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  focusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
  },
  focusBadgeText: {
    color: COLORS.sky,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  heroGreeting: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
    marginTop: 2,
  },
  heroRecommendation: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
  },
  readinessRingBox: {
    width: 86,
    height: 86,
    alignItems: "center",
    justifyContent: "center",
  },
  readinessCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  readinessPctText: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
  },
  readinessSubLabel: {
    color: COLORS.sky,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.7,
  },
  heroBottomBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  telemetryPills: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  glassMiniPill: {
    backgroundColor: COLORS.glassElevated,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  glassMiniText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  heroStartBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADII.pill,
    minHeight: 40,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  heroStartText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  glassCard: {
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionLink: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  habitsList: {
    gap: SPACING.sm + 2,
  },
  habitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  habitInfoCol: {
    flex: 1,
    gap: 5,
  },
  habitTitleLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  habitTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  habitValText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  habitBarTrack: {
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(148, 163, 184, 0.14)",
    overflow: "hidden",
  },
  habitBarFill: {
    height: 4,
    borderRadius: RADII.pill,
  },
  habitActionBtn: {
    minHeight: TOUCH.compactHeight,
    minWidth: 70,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  habitActionLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  hairline: {
    height: 1,
    backgroundColor: COLORS.divider,
  },
  achievementsRow: {
    flexDirection: "row",
    gap: SPACING.sm + 2,
  },
  achievementTile: {
    padding: SPACING.md + 2,
    gap: 6,
    overflow: "hidden",
  },
  achieveAccentBlue: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2.5,
    backgroundColor: COLORS.primary,
  },
  achieveAccentEmerald: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2.5,
    backgroundColor: COLORS.emerald,
  },
  achieveKickerBlue: {
    color: COLORS.sky,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  achieveKickerEmerald: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  achieveHeadline: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  achieveTrack: {
    height: 3.5,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(148, 163, 184, 0.14)",
    overflow: "hidden",
  },
  achieveFill: {
    height: 3.5,
    borderRadius: RADII.pill,
  },
});
