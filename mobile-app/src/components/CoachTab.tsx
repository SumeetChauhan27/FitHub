import React from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { COLORS, RADII, SPACING, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { GlassPanel } from "./DesignSystem";
import { FadeSlideIn, PressableScale } from "./MotionPrimitives";

interface CoachMessage {
  sender: string;
  message: string;
}

interface Props {
  coachQuota: any | null;
  messages: CoachMessage[];
  coachInput: string;
  busyAction?: boolean;
  onChangeCoachInput: (text: string) => void;
  onSendCoachMessage: (promptOverride?: string) => void;
}

const SUGGESTED_PROMPTS = [
  "15-min workout today",
  "High-protein veg meal",
  "Yoga & recovery",
];

export const CoachTab: React.FC<Props> = ({
  coachQuota,
  messages,
  coachInput,
  busyAction = false,
  onChangeCoachInput,
  onSendCoachMessage,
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
                key={q}
                style={styles.suggestionPill}
                disabled={busyAction}
                onPress={() => onSendCoachMessage(q)}
              >
                <Text style={styles.suggestionText}>{q}</Text>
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
                return (
                  <View
                    key={idx}
                    style={[
                      styles.bubbleWrapper,
                      isUser ? styles.bubbleWrapperUser : styles.bubbleWrapperCoach,
                    ]}
                  >
                    {!isUser && <Text style={styles.senderTag}>COACH</Text>}
                    <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleCoach]}>
                      <Text style={[styles.bubbleText, isUser && { color: "#FFFFFF" }]}>
                        {m.message}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Modern Composer */}
          <View style={styles.composerRow}>
            <TextInput
              value={coachInput}
              onChangeText={onChangeCoachInput}
              placeholder="Ask FitHub Coach..."
              placeholderTextColor={COLORS.muted}
              style={styles.composerInput}
            />
            <PressableScale
              onPress={() => onSendCoachMessage()}
              disabled={busyAction}
              style={styles.sendBtn}
              accessibilityLabel="Send message to FitHub Coach"
            >
              <Text style={styles.sendBtnText}>Send</Text>
            </PressableScale>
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
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    justifyContent: "center",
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
  bubbleText: {
    color: COLORS.text,
    fontSize: 13.5,
    lineHeight: 19,
  },
  composerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginTop: 4,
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
    minHeight: TOUCH.minHeight + 2,
    paddingHorizontal: 18,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
});
