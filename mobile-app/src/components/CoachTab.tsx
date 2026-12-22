import React from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { COLORS, RADII, SPACING, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { GlassPanel, LoadingSkeleton } from "./DesignSystem";
import { FadeSlideIn, PressableScale } from "./MotionPrimitives";

interface CoachMessage {
  sender: string;
  message: string;
  suggested_action?: string;
}

interface Props {
  coachQuota: any | null;
  messages: CoachMessage[];
  coachInput: string;
  busyAction?: boolean;
  onChangeCoachInput: (text: string) => void;
  onSendCoachMessage: (promptOverride?: string) => void;
  onOpenTrain?: () => void;
  onOpenDiet?: () => void;
}

const SUGGESTED_PROMPTS = [
  { label: "15-min workout today", tag: "WORKOUT" },
  { label: "High-protein veg meal", tag: "NUTRITION" },
  { label: "Yoga & recovery", tag: "RECOVERY" },
];

function renderFormattedMessage(text: string, isUser: boolean) {
  const lines = String(text || "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length <= 1) {
    return (
      <Text style={[styles.bubbleText, isUser && { color: "#FFFFFF" }]}>
        {text}
      </Text>
    );
  }

  return (
    <View style={{ gap: 5 }}>
      {lines.map((line, i) => {
        const isBullet = /^[-•*]\s+/.test(line);
        const clean = line.replace(/^[-•*]\s+/, "");
        const colonIdx = clean.indexOf(":");
        const hasLeadLabel = !isUser && colonIdx > 0 && colonIdx <= 26;

        return (
          <View key={i} style={styles.formattedLineRow}>
            {isBullet && <View style={styles.bulletDot} />}
            <Text style={[styles.bubbleText, isUser && { color: "#FFFFFF" }, { flex: 1 }]}>
              {hasLeadLabel ? (
                <>
                  <Text style={styles.leadLabel}>{clean.slice(0, colonIdx + 1)}</Text>
                  {clean.slice(colonIdx + 1)}
                </>
              ) : (
                clean
              )}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export const CoachTab: React.FC<Props> = ({
  coachQuota,
  messages,
  coachInput,
  busyAction = false,
  onChangeCoachInput,
  onSendCoachMessage,
  onOpenTrain,
  onOpenDiet,
}) => {
  return (
    <View style={styles.container}>
      <FadeSlideIn delayMs={0}>
        <GlassPanel ambientGlow highlighted>
          <View style={styles.headerRow}>
            <View style={styles.coachIdentity}>
              <View style={styles.coachAvatar}>
                <Svg width={18} height={18} viewBox="0 0 24 24">
                  <Path
                    d="M12 3l1.9 5.2L19 10l-5.1 1.8L12 17l-1.9-5.2L5 10l5.1-1.8L12 3z"
                    stroke={COLORS.sky}
                    strokeWidth={1.8}
                    fill={COLORS.primarySoft}
                  />
                </Svg>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={TYPOGRAPHY.microLabel}>INTELLIGENT TRAINING ASSISTANT</Text>
                <Text style={TYPOGRAPHY.sectionHeading}>FitHub AI Coach</Text>
              </View>
            </View>

            {coachQuota && (
              <View
                style={[
                  styles.quotaBadge,
                  coachQuota.unlimited && styles.quotaBadgePro,
                ]}
              >
                <Text
                  style={[
                    styles.quotaText,
                    TYPOGRAPHY.numericStat,
                    coachQuota.unlimited && { color: COLORS.emerald },
                  ]}
                >
                  {coachQuota.unlimited
                    ? "PRO UNLIMITED"
                    : `${coachQuota.remaining}/${coachQuota.limit} LEFT`}
                </Text>
              </View>
            )}
          </View>

          {/* Suggested Prompts */}
          <View style={styles.suggestionsRow}>
            {SUGGESTED_PROMPTS.map((q) => (
              <TouchableOpacity
                key={q.label}
                style={styles.suggestionPill}
                hitSlop={TOUCH.a11yHitSlop}
                accessibilityRole="button"
                accessibilityLabel={`${q.tag}: ${q.label}`}
                disabled={busyAction}
                onPress={() => onSendCoachMessage(q.label)}
              >
                <Text style={styles.suggestionTag}>{q.tag}</Text>
                <Text style={styles.suggestionText}>{q.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.hairline} />

          {/* Conversation Stream */}
          {messages.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={TYPOGRAPHY.body}>
                Ask your FitHub AI Coach about daily Weight Training adaptations, progressive overload, or high-protein Indian & global meals.
              </Text>
            </View>
          ) : (
            <View style={styles.messagesList}>
              {messages.map((m, idx) => {
                const isUser = m.sender === "user";
                const showDietJump =
                  !isUser &&
                  onOpenDiet &&
                  (m.suggested_action === "open_diet" || /\b(diet|meal|protein|kcal|macro)\b/i.test(m.message));
                const showTrainJump =
                  !isUser &&
                  onOpenTrain &&
                  (m.suggested_action === "open_train" || /\b(workout|sets|reps|lift|split)\b/i.test(m.message));

                return (
                  <View
                    key={idx}
                    style={[
                      styles.bubbleWrapper,
                      isUser ? styles.bubbleWrapperUser : styles.bubbleWrapperCoach,
                    ]}
                  >
                    {!isUser && <Text style={styles.senderTag}>FITHUB COACH</Text>}
                    <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleCoach]}>
                      {renderFormattedMessage(m.message, isUser)}

                      {(showTrainJump || showDietJump) && (
                        <View style={styles.actionLinksRow}>
                          {showTrainJump && (
                            <TouchableOpacity
                              onPress={onOpenTrain}
                              hitSlop={TOUCH.a11yHitSlop}
                              accessibilityRole="button"
                              accessibilityLabel="Open Training tab"
                              style={styles.deepJumpPill}
                            >
                              <Text style={styles.deepJumpText}>Open Train ›</Text>
                            </TouchableOpacity>
                          )}
                          {showDietJump && (
                            <TouchableOpacity
                              onPress={onOpenDiet}
                              hitSlop={TOUCH.a11yHitSlop}
                              accessibilityRole="button"
                              accessibilityLabel="Open Diet tab"
                              style={styles.deepJumpPill}
                            >
                              <Text style={styles.deepJumpText}>Open Diet ›</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}

              {busyAction && (
                <View style={[styles.bubbleWrapper, styles.bubbleWrapperCoach]} accessibilityLiveRegion="polite">
                  <Text style={styles.senderTag}>THINKING</Text>
                  <View style={[styles.bubble, styles.bubbleCoach, { width: 170, gap: 6 }]}>
                    <LoadingSkeleton height={10} width="85%" />
                    <LoadingSkeleton height={10} width="60%" />
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Voice Note & Modern Composer */}
          <View style={styles.composerBlock}>
            <View style={styles.composerRow}>
              <TextInput
                value={coachInput}
                onChangeText={onChangeCoachInput}
                accessibilityLabel="Ask FitHub AI Coach"
                placeholder="Ask FitHub Coach (or tap keyboard mic)..."
                placeholderTextColor={COLORS.muted}
                style={styles.composerInput}
              />
              <PressableScale
                onPress={() => onSendCoachMessage()}
                disabled={busyAction}
                style={styles.sendBtn}
                accessibilityLabel="Send message to FitHub Coach"
              >
                <Svg width={17} height={17} viewBox="0 0 24 24">
                  <Path
                    d="M4 12l16-8-4 8 4 8-16-8z"
                    stroke="#FFFFFF"
                    strokeWidth={1.8}
                    strokeLinejoin="round"
                    fill="#FFFFFF"
                  />
                </Svg>
              </PressableScale>
            </View>
          </View>
        </GlassPanel>
      </FadeSlideIn>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: SPACING.sm,
  },
  coachIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm + 2,
    flex: 1,
  },
  coachAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.heroBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  quotaBadge: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  quotaBadgePro: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  quotaText: {
    color: COLORS.sky,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  suggestionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  suggestionPill: {
    minHeight: 36,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    gap: 1,
  },
  suggestionTag: {
    color: COLORS.sky,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  suggestionText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  hairline: {
    height: 1,
    backgroundColor: COLORS.divider,
  },
  emptyState: {
    paddingVertical: SPACING.md,
  },
  messagesList: {
    gap: SPACING.sm + 2,
  },
  bubbleWrapper: {
    gap: 3,
    maxWidth: "88%",
  },
  bubbleWrapperUser: {
    alignSelf: "flex-end",
  },
  bubbleWrapperCoach: {
    alignSelf: "flex-start",
  },
  senderTag: {
    color: COLORS.sky,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.6,
    marginLeft: 4,
  },
  bubble: {
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.sm + 3,
    gap: 8,
  },
  bubbleCoach: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderTopLeftRadius: RADII.xs,
  },
  bubbleUser: {
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: RADII.xs,
  },
  formattedLineRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.sky,
    marginTop: 7,
  },
  leadLabel: {
    color: COLORS.sky,
    fontWeight: "700",
  },
  bubbleText: {
    color: COLORS.text,
    fontSize: 13.5,
    lineHeight: 19,
  },
  actionLinksRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  deepJumpPill: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.heroBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  deepJumpText: {
    color: COLORS.sky,
    fontSize: 11,
    fontWeight: "700",
  },
  composerBlock: {
    gap: 6,
    marginTop: 2,
  },
  composerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  composerInput: {
    flex: 1,
    minHeight: TOUCH.minHeight + 2,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 14,
  },
  sendBtn: {
    width: TOUCH.minHeight + 2,
    height: TOUCH.minHeight + 2,
    borderRadius: (TOUCH.minHeight + 2) / 2,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
