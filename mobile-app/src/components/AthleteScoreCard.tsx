import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { COLORS } from "../theme/tokens";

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
    <View style={styles.card}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{titleLabel}</Text>
          <Text style={styles.muted}>
            Level {data.athlete_level} · {data.athlete_tier} · {data.xp_to_next_level} XP to next level
          </Text>
        </View>
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreNum}>{data.athlete_score}</Text>
          <Text style={styles.scoreDenom}>/100</Text>
        </View>
      </View>

      {/* 5 Rolling 90-Day Pillars */}
      <View style={{ gap: 7, marginTop: 10 }}>
        {(data.pillars || []).map((pillar) => {
          const pct = Math.max(0, Math.min(100, Number(pillar.score || 0)));
          const barColor =
            pct >= 75 ? COLORS.emerald : pct >= 45 ? COLORS.primary : pct > 0 ? COLORS.amber : COLORS.border;
          return (
            <View key={pillar.id} style={{ gap: 3 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: COLORS.text, fontSize: 12, fontWeight: "700" }}>{pillar.label}</Text>
                <Text style={styles.pillarVal}>{pct}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${pct}%`, backgroundColor: barColor }]} />
              </View>
            </View>
          );
        })}
      </View>

      {/* 7-Day Weekly Training Digest */}
      {digest && (
        <View style={styles.digestBox}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: COLORS.emerald, fontWeight: "800", fontSize: 12 }}>{digestTitleLabel}</Text>
            <Text style={styles.muted}>
              {digest.workouts_completed_7d}/{digest.weekly_target_days} days ({digest.weekly_adherence_pct}%)
            </Text>
          </View>
          <Text style={{ color: COLORS.text, fontSize: 12, marginTop: 4 }}>{digest.headline}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            <View style={styles.statChip}>
              <Text style={styles.statLabel}>Minutes</Text>
              <Text style={styles.statValue}>{digest.minutes_trained_7d}</Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statLabel}>Volume</Text>
              <Text style={styles.statValue}>{Math.round(digest.total_volume_kg_7d)} kg</Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statLabel}>PRs</Text>
              <Text style={styles.statValue}>{digest.prs_earned_7d}</Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statLabel}>Meals</Text>
              <Text style={styles.statValue}>{digest.meals_logged_7d}</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  muted: {
    color: COLORS.muted,
    fontSize: 12,
  },
  scoreBadge: {
    flexDirection: "row",
    alignItems: "baseline",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  scoreNum: {
    color: COLORS.primary,
    fontSize: 22,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  scoreDenom: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    marginLeft: 2,
  },
  pillarVal: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 999,
  },
  digestBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statChip: {
    minWidth: 68,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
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
    fontVariant: ["tabular-nums"],
  },
});
