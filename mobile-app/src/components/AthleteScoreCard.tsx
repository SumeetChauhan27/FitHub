import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { COLORS, RADII, SPACING, TYPOGRAPHY } from "../theme/tokens";
import { AnimatedProgressBar, GlassPanel } from "./DesignSystem";

export interface AthleteScorePillar {
  id: string;
  label: string;
  score: number;
  weight_pct: number;
}

export interface AthleteScoreSummary {
  athlete_score: number;
  athlete_tier: string;
  athlete_level: number;
  total_xp: number;
  xp_to_next_level: number;
  workouts_90d: number;
  prs_tracked: number;
  pillars: AthleteScorePillar[];
  weekly_digest: {
    period_start: string;
    period_end: string;
    workouts_completed_7d: number;
    planned_days_this_week: number;
    weekly_target_days: number;
    weekly_adherence_pct: number;
    minutes_trained_7d: number;
    total_volume_kg_7d: number;
    prs_earned_7d: number;
    meals_logged_7d: number;
    current_streak_days: number;
    headline: string;
  };
}

interface AthleteScoreCardProps {
  data: AthleteScoreSummary;
  titleLabel?: string;
  digestTitleLabel?: string;
}

export const AthleteScoreCard: React.FC<AthleteScoreCardProps> = ({
  data,
  titleLabel = "FitHub Athlete Score (90d)",
  digestTitleLabel = "Weekly Training Digest",
}) => {
  const digest = data.weekly_digest;

  return (
    <GlassPanel ambientGlow highlighted>
      <View style={styles.topRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={TYPOGRAPHY.microLabel}>ATHLETE RATING</Text>
          <Text style={styles.title}>{titleLabel}</Text>
          <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat]}>
            Level {data.athlete_level} · {data.athlete_tier} · {data.xp_to_next_level} XP to next level
          </Text>
        </View>
        <View style={styles.scoreBadge}>
          <Text style={[styles.scoreNum, TYPOGRAPHY.numericStat]}>{data.athlete_score}</Text>
          <Text style={styles.scoreDenom}>/100</Text>
        </View>
      </View>

      {/* 5 Rolling 90-Day Pillars */}
      <View style={styles.pillarsWrap}>
        {(data.pillars || []).map((pillar) => {
          const pct = Math.max(0, Math.min(100, Number(pillar.score || 0)));
          const barColor =
            pct >= 75
              ? COLORS.emerald
              : pct >= 45
              ? COLORS.primary
              : pct > 0
              ? COLORS.amber
              : COLORS.border;
          return (
            <View key={pillar.id} style={styles.pillarRow}>
              <View style={styles.pillarTop}>
                <Text style={styles.pillarLabel}>{pillar.label}</Text>
                <Text style={[styles.pillarVal, TYPOGRAPHY.numericStat]}>{pct}</Text>
              </View>
              <AnimatedProgressBar
                valuePct={pct}
                color={barColor}
                trackColor={COLORS.surface}
                height={5}
                label={`${pillar.label} score ${pct} out of 100`}
              />
            </View>
          );
        })}
      </View>

      {/* 7-Day Weekly Training Digest */}
      {digest && (
        <View style={styles.digestBox}>
          <View style={styles.digestHeader}>
            <Text style={styles.digestTitle}>{digestTitleLabel}</Text>
            <Text style={[TYPOGRAPHY.meta, TYPOGRAPHY.numericStat]}>
              {digest.workouts_completed_7d}/{digest.weekly_target_days} days (
              {digest.weekly_adherence_pct}%)
            </Text>
          </View>
          <Text style={styles.digestHeadline}>{digest.headline}</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statChip}>
              <Text style={styles.statLabel}>Minutes</Text>
              <Text style={[styles.statValue, TYPOGRAPHY.numericStat]}>
                {digest.minutes_trained_7d}
              </Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statLabel}>Volume</Text>
              <Text style={[styles.statValue, TYPOGRAPHY.numericStat]}>
                {Math.round(digest.total_volume_kg_7d)} kg
              </Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statLabel}>PRs</Text>
              <Text style={[styles.statValue, TYPOGRAPHY.numericStat]}>
                {digest.prs_earned_7d}
              </Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statLabel}>Meals</Text>
              <Text style={[styles.statValue, TYPOGRAPHY.numericStat]}>
                {digest.meals_logged_7d}
              </Text>
            </View>
          </View>
        </View>
      )}
    </GlassPanel>
  );
};

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: SPACING.sm + 2,
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  scoreBadge: {
    flexDirection: "row",
    alignItems: "baseline",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.heroBorder,
  },
  scoreNum: {
    color: COLORS.sky,
    fontSize: 22,
    fontWeight: "900",
  },
  scoreDenom: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    marginLeft: 2,
  },
  pillarsWrap: {
    gap: 8,
  },
  pillarRow: {
    gap: 4,
  },
  pillarTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  pillarLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  pillarVal: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
  },
  track: {
    height: 5,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: RADII.pill,
  },
  digestBox: {
    padding: SPACING.md,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    gap: 6,
  },
  digestHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  digestTitle: {
    color: COLORS.emerald,
    fontWeight: "800",
    fontSize: 12,
  },
  digestHeadline: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  statChip: {
    flex: 1,
    minWidth: 64,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: RADII.xs + 2,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  statLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
  },
  statValue: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 1,
  },
});
