import React from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { formatCountryDisplay } from "../data/countries";
import { buildDietStoredValue, formatDietDisplay } from "../data/diets";
import { AppLanguage, LANGUAGE_OPTIONS, translateText } from "../data/i18n";
import { COLORS, RADII, SPACING, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { DietTypeCode, FitnessLevelCode } from "../types/fithub";
import { NotificationPrefsState } from "../utils/notificationLogic";
import { formatHeightImperial, roundTo } from "../utils/units";
import { AthleteScoreCard } from "./AthleteScoreCard";
import { ToggleSwitch } from "./AppModalShell";
import { AnimatedProgressBar, GlassPanel, SectionHeader } from "./DesignSystem";
import { FadeSlideIn, PressableScale } from "./MotionPrimitives";

interface Props {
  appLanguage: AppLanguage;
  dash: any;
  busyAction: boolean;
  weightUnit: "kg" | "lb";
  ageInput: string;
  weightInput: string;
  targetWeightInput: string;
  country: string;
  dietType: DietTypeCode;
  customDietNote: string;
  primaryGoal: string;
  fitnessLevel: FitnessLevelCode;
  daysPerWeek: number;
  remindersEnabled: boolean;
  challenge90: any | null;
  badgesPayload: any | null;
  badgeCatFilter: string;
  notifData: any | null;
  notifPrefs: NotificationPrefsState;
  scheduleStateText: string;
  reminderHourInput: string;
  reminderMinInput: string;
  quietStartInput: string;
  quietEndInput: string;
  gymSponsorship: any | null;
  gymCodeInput: string;
  mlReadiness: any | null;
  mlTrainingConsent: boolean;
  onToggleWeightUnit: (unit: "kg" | "lb") => void;
  onOpenEditHeight: () => void;
  onChangeAgeInput: (v: string) => void;
  onChangeWeightInput: (v: string) => void;
  onChangeTargetWeightInput: (v: string) => void;
  onOpenCountryPicker: () => void;
  onOpenDietPicker: () => void;
  onChangeCustomDietNote: (v: string) => void;
  onSelectPrimaryGoal: (g: string) => void;
  onSelectFitnessLevel: (lvl: FitnessLevelCode) => void;
  onChangeDaysPerWeek: (delta: number) => void;
  onToggleRemindersEnabled: () => void;
  onSaveProfile: () => void;
  onClaimConsistencyReward: () => void;
  onStartOrRestartChallenge: (restart: boolean) => void;
  onSelectBadgeCat: (cat: string) => void;
  onSelectBadge: (badge: any) => void;
  onOpenNotificationsInbox: () => void;
  onEnableLocalPermission: () => void;
  onUpdateNotifPref: (patch: Partial<NotificationPrefsState>) => void;
  onChangeReminderHour: (v: string) => void;
  onChangeReminderMin: (v: string) => void;
  onChangeQuietStart: (v: string) => void;
  onChangeQuietEnd: (v: string) => void;
  onSaveNotifSchedule: () => void;
  onChangeGymCodeInput: (v: string) => void;
  onRedeemGymCode: () => void;
  onOpenUpgrade: (hint?: string) => void;
  onSignOut: () => void;
  onChangeAppLanguage: (lang: AppLanguage) => void;
  onToggleMlConsent: () => void;
  onExportOwnData: () => void;
  onOpenDeleteConfirm: () => void;
}

const GOALS = [
  "fat_loss",
  "recomposition",
  "muscle_gain",
  "endurance",
  "flexibility",
  "general_fitness",
];

const NOTIF_TOGGLES: [keyof NotificationPrefsState, string][] = [
  ["master_enabled", "Master Notifications"],
  ["workout_reminders_enabled", "Workout & Streak Reminders"],
  ["pr_milestones_enabled", "PRs & Workout Milestones"],
  ["weekly_recap_enabled", "Weekly Progress Summary"],
  ["reward_alerts_enabled", "Challenge Reward Status"],
  ["challenge_activity_enabled", "Challenge Group Aggregate Updates"],
  ["lock_screen_private_details", "Show Private Details on Lock Screen"],
];

export const ProfileTab: React.FC<Props> = ({
  appLanguage,
  dash,
  busyAction,
  weightUnit,
  ageInput,
  weightInput,
  targetWeightInput,
  country,
  dietType,
  customDietNote,
  primaryGoal,
  fitnessLevel,
  daysPerWeek,
  remindersEnabled,
  challenge90,
  badgesPayload,
  badgeCatFilter,
  notifData,
  notifPrefs,
  scheduleStateText,
  reminderHourInput,
  reminderMinInput,
  quietStartInput,
  quietEndInput,
  gymSponsorship,
  gymCodeInput,
  mlReadiness,
  mlTrainingConsent,
  onToggleWeightUnit,
  onOpenEditHeight,
  onChangeAgeInput,
  onChangeWeightInput,
  onChangeTargetWeightInput,
  onOpenCountryPicker,
  onOpenDietPicker,
  onChangeCustomDietNote,
  onSelectPrimaryGoal,
  onSelectFitnessLevel,
  onChangeDaysPerWeek,
  onToggleRemindersEnabled,
  onSaveProfile,
  onClaimConsistencyReward,
  onStartOrRestartChallenge,
  onSelectBadgeCat,
  onSelectBadge,
  onOpenNotificationsInbox,
  onEnableLocalPermission,
  onUpdateNotifPref,
  onChangeReminderHour,
  onChangeReminderMin,
  onChangeQuietStart,
  onChangeQuietEnd,
  onSaveNotifSchedule,
  onChangeGymCodeInput,
  onRedeemGymCode,
  onOpenUpgrade,
  onSignOut,
  onChangeAppLanguage,
  onToggleMlConsent,
  onExportOwnData,
  onOpenDeleteConfirm,
}) => {
  const challengeDay = Number(challenge90?.current_day || 0);
  const challengeTotal = Math.max(1, Number(challenge90?.total_days || 90));
  const challengePct = challenge90?.enrolled
    ? Math.min(100, Math.round((challengeDay / challengeTotal) * 100))
    : 0;

  return (
    <View style={styles.container}>
      {dash?.athlete_score_summary && (
        <FadeSlideIn delayMs={0}>
          <AthleteScoreCard
            data={dash.athlete_score_summary}
            titleLabel={translateText(appLanguage, "athlete_score_title")}
            digestTitleLabel={translateText(appLanguage, "weekly_digest_title")}
          />
        </FadeSlideIn>
      )}

      {/* PERMANENT BASELINE */}
      <FadeSlideIn delayMs={35}>
        <GlassPanel>
          <SectionHeader
            kicker="PHYSIOLOGICAL PROFILE"
            title="Permanent Baseline"
            subtitle="Gender and body type were captured during onboarding and stay read-only to keep your physiological model consistent."
          />
          <View style={styles.baselineChipsRow}>
            <View
              accessible
              accessibilityState={{ disabled: true }}
              accessibilityLabel={`Gender ${String(dash.profile.gender).replace(/_/g, " ")}, set during onboarding`}
              style={styles.readOnlyChip}
            >
              <Text style={styles.readOnlyChipLabel}>Gender</Text>
              <Text style={styles.readOnlyChipVal}>
                {String(dash.profile.gender).replace(/_/g, " ")}
              </Text>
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
              <Text style={[styles.readOnlyChipVal, TYPOGRAPHY.numericStat, { marginTop: 2 }]}>
                {roundTo(Number(dash.profile.height_cm || 170), 1)} cm ·{" "}
                {formatHeightImperial(Number(dash.profile.height_cm || 170))}
              </Text>
              <Text style={styles.readOnlyChipHint}>
                Used for BMR, BMI & daily macro targets
              </Text>
            </View>
            <TouchableOpacity
              style={styles.smallPrimaryBtn}
              hitSlop={TOUCH.a11yHitSlop}
              accessibilityRole="button"
              accessibilityLabel="Edit Height"
              onPress={onOpenEditHeight}
            >
              <Text style={styles.smallPrimaryBtnText}>Edit Height</Text>
            </TouchableOpacity>
          </View>
        </GlassPanel>
      </FadeSlideIn>

      {/* EDITABLE PROFILE & PREFERENCES */}
      <FadeSlideIn delayMs={70}>
        <GlassPanel>
          <SectionHeader
            kicker="METRICS & TRAINING"
            title="Editable Profile & Preferences"
            rightElement={
              <View style={styles.unitSegmented}>
                {(["kg", "lb"] as const).map((unit) => {
                  const active = weightUnit === unit;
                  return (
                    <TouchableOpacity
                      key={unit}
                      hitSlop={TOUCH.a11yHitSlop}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Use ${unit.toUpperCase()} weight unit`}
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
            }
          />

          <View style={styles.triMetricsRow}>
            <View style={styles.triMetricCol}>
              <Text style={TYPOGRAPHY.microLabel}>Age</Text>
              <TextInput
                value={ageInput}
                onChangeText={onChangeAgeInput}
                keyboardType="number-pad"
                style={[styles.input, TYPOGRAPHY.numericStat]}
              />
            </View>
            <View style={styles.triMetricCol}>
              <Text style={TYPOGRAPHY.microLabel}>Weight ({weightUnit})</Text>
              <TextInput
                value={weightInput}
                onChangeText={onChangeWeightInput}
                keyboardType="decimal-pad"
                style={[styles.input, TYPOGRAPHY.numericStat]}
              />
            </View>
            <View style={styles.triMetricCol}>
              <Text style={TYPOGRAPHY.microLabel}>Target ({weightUnit})</Text>
              <TextInput
                value={targetWeightInput}
                onChangeText={onChangeTargetWeightInput}
                keyboardType="decimal-pad"
                style={[styles.input, TYPOGRAPHY.numericStat]}
              />
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={TYPOGRAPHY.microLabel}>Country / Region & Diet Preference</Text>
            <TouchableOpacity
              onPress={onOpenCountryPicker}
              accessibilityRole="button"
              accessibilityLabel={`Country selector, selected ${formatCountryDisplay(country)}`}
              style={styles.selectorRow}
            >
              <Text style={styles.selectorVal} numberOfLines={1}>
                {formatCountryDisplay(country)}
              </Text>
              <Text style={styles.selectorAction}>Change ▾</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onOpenDietPicker}
              accessibilityRole="button"
              accessibilityLabel={`Diet selector, selected ${formatDietDisplay(buildDietStoredValue(dietType, customDietNote))}`}
              style={styles.selectorRow}
            >
              <Text style={styles.selectorVal} numberOfLines={1}>
                {formatDietDisplay(buildDietStoredValue(dietType, customDietNote))}
              </Text>
              <Text style={styles.selectorAction}>Change ▾</Text>
            </TouchableOpacity>
            {dietType === "other" && (
              <TextInput
                value={customDietNote}
                onChangeText={onChangeCustomDietNote}
                placeholder="Enter custom dietary pattern"
                placeholderTextColor={COLORS.muted}
                maxLength={56}
                style={styles.input}
              />
            )}
          </View>

          <View style={{ gap: 6 }}>
            <Text style={TYPOGRAPHY.microLabel}>Primary Goal</Text>
            <View style={styles.wrapChips}>
              {GOALS.map((g) => {
                const active = primaryGoal === g;
                return (
                  <TouchableOpacity
                    key={g}
                    hitSlop={TOUCH.a11yHitSlop}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => onSelectPrimaryGoal(g)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && { color: "#032219" }]}>
                      {g.replace(/_/g, " ")}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={TYPOGRAPHY.microLabel}>Fitness Level</Text>
            <View style={styles.segmentedRow}>
              {(["beginner", "intermediate", "advanced"] as FitnessLevelCode[]).map((lvl) => {
                const active = fitnessLevel === lvl;
                return (
                  <TouchableOpacity
                    key={lvl}
                    hitSlop={TOUCH.a11yHitSlop}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => onSelectFitnessLevel(lvl)}
                    style={[styles.segmentPill, active && styles.segmentPillActive]}
                  >
                    <Text style={[styles.segmentPillText, active && { color: "#FFFFFF" }]}>
                      {lvl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.stepperRow}>
            <Text style={[styles.rowBodyTitle, TYPOGRAPHY.numericStat]}>Training days / week: {daysPerWeek}</Text>
            <View style={{ flexDirection: "row", gap: 6 }}>
              <TouchableOpacity
                style={styles.stepCircle}
                hitSlop={TOUCH.a11yHitSlop}
                accessibilityRole="button"
                accessibilityLabel="Decrease training days per week"
                onPress={() => onChangeDaysPerWeek(-1)}
              >
                <Text style={styles.stepGlyph}>−</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.stepCircle}
                hitSlop={TOUCH.a11yHitSlop}
                accessibilityRole="button"
                accessibilityLabel="Increase training days per week"
                onPress={() => onChangeDaysPerWeek(1)}
              >
                <Text style={styles.stepGlyph}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.toggleRow}>
            <Text style={styles.rowBodyTitle}>Training Reminders</Text>
            <ToggleSwitch
              value={remindersEnabled}
              onToggle={onToggleRemindersEnabled}
              label="Training Reminders"
            />
          </View>

          <PressableScale
            style={[styles.primaryCta, busyAction && styles.disabledOpacity]}
            disabled={busyAction}
            onPress={onSaveProfile}
          >
            <Text style={styles.primaryCtaText}>Save Profile Changes</Text>
          </PressableScale>
        </GlassPanel>
      </FadeSlideIn>

      {/* 90-DAY CONSISTENCY CHALLENGE */}
      <FadeSlideIn delayMs={100}>
        <GlassPanel ambientGlow>
          <SectionHeader
            kicker="STREAK MILESTONE"
            title="90-Day Consistency Challenge"
            rightElement={
              <View style={styles.rewardTag}>
                <Text style={styles.rewardTagText}>30D PRO REWARD</Text>
              </View>
            }
          />
          <Text style={TYPOGRAPHY.meta}>
            Rule: Complete {challenge90?.rules?.planned_workouts_per_week ?? daysPerWeek} workout day(s) per 7-day week for 90 days. Up to{" "}
            {challenge90?.rules?.allowed_rest_days_per_week ?? Math.max(0, 7 - daysPerWeek)} planned rest day(s)/week count safely; exceeding weekly rest fails cleanly.
          </Text>

          {challenge90?.enrolled ? (
            <View style={{ gap: 10 }}>
              <View style={styles.subSurface}>
                <View style={styles.challengeTop}>
                  <Text style={[styles.challengeHeadline, TYPOGRAPHY.numericStat]}>
                    Day {challenge90.current_day} of {challenge90.total_days}
                  </Text>
                  <Text style={styles.challengeStatusTag}>
                    {String(challenge90.status).toUpperCase()}
                  </Text>
                </View>
                <AnimatedProgressBar
                  valuePct={challengePct}
                  color={COLORS.primary}
                  trackColor={COLORS.card}
                  height={6}
                  label={`90 day challenge progress ${challengePct} percent`}
                />
                <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat]}>
                  Started {challenge90.start_date} · Workouts: {challenge90.completed_workout_days} · Rest: {challenge90.planned_rest_days_used} · Remaining: {challenge90.remaining_days} · Next milestone: Day {challenge90.next_milestone}
                </Text>
                <Text style={{ color: COLORS.sky, fontWeight: "700", fontSize: 12 }}>
                  Reward status: {challenge90.reward_display}
                  {challenge90.reward_expires_at
                    ? ` (expires ${String(challenge90.reward_expires_at).slice(0, 10)})`
                    : ""}
                </Text>
                {!!challenge90.failure_reason && (
                  <Text style={{ color: COLORS.amber, fontSize: 12 }}>
                    {challenge90.failure_reason}
                  </Text>
                )}
              </View>
              {challenge90.reward_status === "available" && (
                <PressableScale
                  style={styles.emeraldCta}
                  onPress={onClaimConsistencyReward}
                  disabled={busyAction}
                >
                  <Text style={styles.emeraldCtaText}>Claim 30-Day FitHub Pro Reward</Text>
                </PressableScale>
              )}
              {challenge90.status === "failed" && (
                <TouchableOpacity
                  style={styles.outlineCta}
                  onPress={() => onStartOrRestartChallenge(true)}
                  disabled={busyAction}
                >
                  <Text style={styles.outlineCtaText}>Restart 90-Day Challenge</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <PressableScale
              style={styles.primaryCta}
              onPress={() => onStartOrRestartChallenge(false)}
              disabled={busyAction}
            >
              <Text style={styles.primaryCtaText}>Start 90-Day Challenge</Text>
            </PressableScale>
          )}
        </GlassPanel>
      </FadeSlideIn>

      {/* 5-CATEGORY BADGES & ACHIEVEMENTS */}
      <FadeSlideIn delayMs={130}>
        <GlassPanel>
          <SectionHeader
            kicker="MILESTONES"
            title="Badges & Achievements"
            rightElement={
              <Text style={[styles.progressCount, TYPOGRAPHY.numericStat]}>
                {badgesPayload?.summary?.earned_count ?? 0}/
                {badgesPayload?.summary?.total_count ?? 0} Earned
              </Text>
            }
          />
          <View style={styles.wrapChips}>
            <TouchableOpacity
              onPress={() => onSelectBadgeCat("all")}
              style={[styles.chip, badgeCatFilter === "all" && styles.chipActive]}
            >
              <Text style={[styles.chipText, badgeCatFilter === "all" && { color: "#032219" }]}>
                All (5)
              </Text>
            </TouchableOpacity>
            {(badgesPayload?.categories || []).map((cat: any) => {
              const active = badgeCatFilter === cat.category;
              return (
                <TouchableOpacity
                  key={cat.category}
                  onPress={() => onSelectBadgeCat(cat.category)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && { color: "#032219" }]}>
                    {cat.label} ({cat.earned_count}/{cat.total_count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ gap: 8 }}>
            {(badgesPayload?.categories || [])
              .filter((c: any) => badgeCatFilter === "all" || c.category === badgeCatFilter)
              .flatMap((c: any) => c.badges || [])
              .map((b: any) => (
                <TouchableOpacity
                  key={b.id}
                  onPress={() => onSelectBadge(b)}
                  accessibilityLabel={`${b.name}, category ${b.category_label}, ${b.earned ? "Earned" : "Locked"}`}
                  style={[
                    styles.badgeItem,
                    b.earned && styles.badgeItemEarned,
                  ]}
                >
                  <View style={styles.badgeHeaderRow}>
                    <Text style={styles.badgeTitle}>{b.name}</Text>
                    <Text
                      style={[
                        styles.badgeStateTag,
                        { color: b.earned ? COLORS.emerald : COLORS.muted },
                      ]}
                    >
                      {b.earned ? `EARNED · ${b.tier}` : "LOCKED"}
                    </Text>
                  </View>
                  <Text style={TYPOGRAPHY.meta}>
                    {b.category_label} · {b.criteria_label}
                  </Text>
                  <AnimatedProgressBar
                    valuePct={Math.min(100, Number(b.progress_pct || 0))}
                    color={b.earned ? COLORS.emerald : COLORS.primary}
                    trackColor={COLORS.surface}
                    height={5}
                  />
                  <Text style={[styles.badgeProgLabel, TYPOGRAPHY.numericStat]}>
                    {b.progress_value} / {b.target_value} ({b.progress_pct}%)
                  </Text>
                </TouchableOpacity>
              ))}
          </View>
        </GlassPanel>
      </FadeSlideIn>

      {/* NOTIFICATIONS & QUIET HOURS */}
      <FadeSlideIn delayMs={150}>
        <GlassPanel>
          <SectionHeader
            kicker="ALERTS & SCHEDULE"
            title="Notifications & Quiet Hours"
            rightElement={
              <TouchableOpacity
                style={styles.inboxBtn}
                hitSlop={TOUCH.a11yHitSlop}
                accessibilityRole="button"
                accessibilityLabel={`Open alerts inbox, ${notifData?.unread_count ?? 0} unread`}
                onPress={onOpenNotificationsInbox}
              >
                <Text style={[styles.inboxBtnText, TYPOGRAPHY.numericStat]}>
                  Inbox ({notifData?.unread_count ?? 0})
                </Text>
              </TouchableOpacity>
            }
          />
          <Text style={TYPOGRAPHY.meta}>
            Local reminder permissions protect your schedule and avoid rest days or quiet hours. Remote push notifications are currently planned (not configured).
          </Text>
          <View style={styles.subSurface}>
            <Text style={styles.rowBodyTitle}>
              OS Permission: {String(notifPrefs.os_permission_status).toUpperCase()}
            </Text>
            <Text style={TYPOGRAPHY.meta}>{scheduleStateText}</Text>
            {notifPrefs.os_permission_status !== "granted" && (
              <TouchableOpacity style={[styles.smallPrimaryBtn, { alignSelf: "flex-start", marginTop: 4 }]} onPress={onEnableLocalPermission}>
                <Text style={styles.smallPrimaryBtnText}>Allow Local Reminders</Text>
              </TouchableOpacity>
            )}
          </View>

          <View>
            {NOTIF_TOGGLES.map(([key, label], idx) => {
              const enabled = Boolean(notifPrefs[key]);
              const isLast = idx === NOTIF_TOGGLES.length - 1;
              return (
                <View
                  key={key}
                  style={[styles.notifSwitchRow, !isLast && styles.rowBorder]}
                >
                  <Text style={styles.notifSwitchLabel}>{label}</Text>
                  <ToggleSwitch
                    value={enabled}
                    onToggle={() => onUpdateNotifPref({ [key]: !enabled })}
                    label={label}
                  />
                </View>
              );
            })}
          </View>

          <View style={styles.dualRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={TYPOGRAPHY.microLabel}>Reminder Hour (0–23)</Text>
              <TextInput value={reminderHourInput} onChangeText={onChangeReminderHour} keyboardType="number-pad" style={styles.input} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={TYPOGRAPHY.microLabel}>Minute (0–59)</Text>
              <TextInput value={reminderMinInput} onChangeText={onChangeReminderMin} keyboardType="number-pad" style={styles.input} />
            </View>
          </View>
          <View style={styles.dualRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={TYPOGRAPHY.microLabel}>Quiet Start (HH:MM)</Text>
              <TextInput value={quietStartInput} onChangeText={onChangeQuietStart} style={styles.input} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={TYPOGRAPHY.microLabel}>Quiet End (HH:MM)</Text>
              <TextInput value={quietEndInput} onChangeText={onChangeQuietEnd} style={styles.input} />
            </View>
          </View>
          <TouchableOpacity style={styles.outlineCta} onPress={onSaveNotifSchedule} disabled={busyAction}>
            <Text style={styles.outlineCtaText}>Save Reminder & Quiet Hours</Text>
          </TouchableOpacity>
        </GlassPanel>
      </FadeSlideIn>

      {/* GYM PASS & MEMBERSHIP */}
      <FadeSlideIn delayMs={170}>
        <GlassPanel highlighted>
          <SectionHeader
            kicker="MEMBERSHIP & ACCESS"
            title="Gym Pass & Subscription"
            subtitle={`Current plan: ${String(dash?.user?.subscription_tier || "free").toUpperCase()}`}
          />
          {gymSponsorship ? (
            <View style={styles.sponsoredBanner}>
              <Text style={styles.sponsoredTitle}>
                Sponsored Free by {gymSponsorship.gym_name}
              </Text>
              <Text style={TYPOGRAPHY.meta}>
                Tier: {String(gymSponsorship.included_tier || "").toUpperCase()} · Code:{" "}
                {gymSponsorship.pass_code_used || "DIRECT"}
              </Text>
            </View>
          ) : (
            <View style={styles.dualRow}>
              <TextInput
                value={gymCodeInput}
                onChangeText={onChangeGymCodeInput}
                autoCapitalize="characters"
                placeholder="Enter Gym Member Pass Code"
                placeholderTextColor={COLORS.muted}
                style={[styles.input, { flex: 1 }]}
              />
              <TouchableOpacity style={styles.claimBtn} onPress={onRedeemGymCode}>
                <Text style={styles.claimBtnText}>Claim</Text>
              </TouchableOpacity>
            </View>
          )}
          <PressableScale
            style={styles.emeraldCta}
            onPress={() => onOpenUpgrade("Compare Free vs Pro AutoPay")}
          >
            <Text style={styles.emeraldCtaText}>FitHub Pro · ₹99/mo or ₹1,099/yr</Text>
          </PressableScale>
          <TouchableOpacity style={styles.outlineCtaDanger} onPress={onSignOut}>
            <Text style={styles.outlineDangerText}>{translateText(appLanguage, "sign_out")}</Text>
          </TouchableOpacity>
        </GlassPanel>
      </FadeSlideIn>

      {/* PRIVACY, LANGUAGE & DPDP CONTROLS */}
      <FadeSlideIn delayMs={190}>
        <GlassPanel>
          <SectionHeader
            kicker="PRIVACY & DATA"
            title={translateText(appLanguage, "privacy_title")}
          />
          <View style={styles.toggleRow}>
            <Text style={styles.rowBodyTitle}>{translateText(appLanguage, "app_language_label")}</Text>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = appLanguage === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => onChangeAppLanguage(opt.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && { color: "#032219" }]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Text style={TYPOGRAPHY.meta}>
            Active Engine: {mlReadiness?.active_engine || "rules-wt-v1.0"} · ML Model:{" "}
            {mlReadiness?.ml_active ? "Active" : "Disabled (rules-based baseline active)"}
          </Text>
          {mlReadiness?.measured_dataset && (
            <Text style={TYPOGRAPHY.meta}>
              Consented ML pool: {mlReadiness.measured_dataset.consented_users} users ·{" "}
              {mlReadiness.measured_dataset.consented_feedback_events} feedback events
            </Text>
          )}

          <View style={styles.toggleRow}>
            <Text style={[styles.rowBodyTitle, { flex: 1, paddingRight: 8 }]}>
              Opt-In: Anonymized ML Model Training
            </Text>
            <ToggleSwitch
              value={mlTrainingConsent}
              onToggle={onToggleMlConsent}
              label="Opt-In Anonymized ML Model Training"
            />
          </View>

          <TouchableOpacity
            style={styles.outlineCtaPrimary}
            onPress={onExportOwnData}
            disabled={busyAction}
          >
            <Text style={{ color: COLORS.primary, fontWeight: "700" }}>
              {translateText(appLanguage, "export_my_data")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.outlineCtaDanger} onPress={onOpenDeleteConfirm}>
            <Text style={styles.outlineDangerText}>
              {translateText(appLanguage, "delete_account_btn")}
            </Text>
          </TouchableOpacity>
        </GlassPanel>
      </FadeSlideIn>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md + 2,
  },
  baselineChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  readOnlyChip: {
    flex: 1,
    minWidth: 120,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  readOnlyChipLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  readOnlyChipVal: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 3,
    textTransform: "capitalize",
  },
  readOnlyChipHint: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 3,
  },
  heightRow: {
    padding: SPACING.md,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  smallPrimaryBtn: {
    minHeight: 38,
    borderRadius: RADII.sm + 2,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  smallPrimaryBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 12,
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
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: RADII.xs + 2,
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
  triMetricsRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  triMetricCol: {
    flex: 1,
    gap: 4,
  },
  input: {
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
  wrapChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    justifyContent: "center",
  },
  chipActive: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  chipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  segmentedRow: {
    flexDirection: "row",
    gap: 4,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  segmentPill: {
    flex: 1,
    minHeight: 36,
    borderRadius: RADII.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentPillActive: {
    backgroundColor: COLORS.primary,
  },
  segmentPillText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  stepperRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 4,
  },
  rowBodyTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  stepCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  stepGlyph: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  statePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  statePillOn: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: "rgba(16, 185, 129, 0.38)",
  },
  statePillText: {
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
  },
  primaryCtaText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  rewardTag: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  rewardTagText: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "800",
  },
  subSurface: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.md,
    gap: 6,
  },
  challengeTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  challengeHeadline: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  challengeStatusTag: {
    color: COLORS.sky,
    fontSize: 10,
    fontWeight: "800",
  },
  progressTrack: {
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(148, 163, 184, 0.14)",
    overflow: "hidden",
  },
  progressFill: {
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.primary,
  },
  emeraldCta: {
    minHeight: TOUCH.buttonHeight,
    borderRadius: RADII.md,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  emeraldCtaText: {
    color: "#032219",
    fontSize: 14,
    fontWeight: "800",
  },
  outlineCta: {
    minHeight: TOUCH.minHeight,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  outlineCtaText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  outlineCtaPrimary: {
    minHeight: TOUCH.minHeight,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  outlineCtaDanger: {
    minHeight: TOUCH.minHeight,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: "rgba(225, 29, 72, 0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  outlineDangerText: {
    color: COLORS.rose,
    fontSize: 13,
    fontWeight: "700",
  },
  progressCount: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "700",
  },
  badgeItem: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.md,
    gap: 4,
  },
  badgeItemEarned: {
    borderColor: "rgba(16, 185, 129, 0.42)",
    backgroundColor: "rgba(16, 185, 129, 0.06)",
  },
  badgeHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  badgeTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    flex: 1,
  },
  badgeStateTag: {
    fontSize: 10,
    fontWeight: "800",
  },
  badgeTrack: {
    height: 3.5,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(148, 163, 184, 0.14)",
    overflow: "hidden",
    marginTop: 2,
  },
  badgeFill: {
    height: 3.5,
    borderRadius: RADII.pill,
  },
  badgeProgLabel: {
    color: COLORS.sky,
    fontSize: 11,
    fontWeight: "700",
  },
  inboxBtn: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.heroBorder,
    justifyContent: "center",
  },
  inboxBtnText: {
    color: COLORS.sky,
    fontSize: 11,
    fontWeight: "700",
  },
  notifSwitchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  notifSwitchLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
    paddingRight: 8,
  },
  dualRow: {
    flexDirection: "row",
    gap: SPACING.sm,
    alignItems: "center",
  },
  sponsoredBanner: {
    padding: SPACING.md,
    borderRadius: RADII.md,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.38)",
    gap: 2,
  },
  sponsoredTitle: {
    color: COLORS.emerald,
    fontSize: 13,
    fontWeight: "800",
  },
  claimBtn: {
    minHeight: TOUCH.minHeight,
    paddingHorizontal: 16,
    borderRadius: RADII.sm + 2,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  claimBtnText: {
    color: "#032219",
    fontSize: 13,
    fontWeight: "800",
  },
  disabledOpacity: {
    opacity: 0.58,
  },
});
