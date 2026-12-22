import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { COLORS, RADII, SPACING, TOUCH, TYPOGRAPHY } from "../theme/tokens";
import { useReducedMotion } from "./MotionPrimitives";

interface AppModalShellProps {
  visible: boolean;
  variant?: "sheet" | "dialog";
  kicker?: string;
  title: string;
  subtitle?: string;
  accentColor?: string;
  maxHeightPct?: `${number}%`;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const AppModalShell: React.FC<AppModalShellProps> = ({
  visible,
  variant = "sheet",
  kicker,
  title,
  subtitle,
  accentColor = COLORS.primary,
  maxHeightPct = "86%",
  onClose,
  children,
  footer,
}) => {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 16) + 8;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={variant === "dialog" ? "fade" : "slide"}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[
          styles.backdrop,
          variant === "dialog" ? styles.backdropDialog : styles.backdropSheet,
        ]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          accessibilityViewIsModal
          style={[
            variant === "dialog" ? styles.dialogCard : styles.sheetCard,
            variant === "sheet" && {
              maxHeight: maxHeightPct as any,
              paddingBottom: bottomInset,
            },
          ]}
        >
          {/* Ambient Top Spotlight */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height={120} preserveAspectRatio="none" viewBox="0 0 400 120">
              <Defs>
                <RadialGradient id="modalTopGlow" cx="50%" cy="0%" r="80%">
                  <Stop offset="0%" stopColor={accentColor} stopOpacity="0.16" />
                  <Stop offset="100%" stopColor={COLORS.surface} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="120" fill="url(#modalTopGlow)" />
            </Svg>
          </View>

          {variant === "sheet" && <View style={styles.handleBar} />}

          <View style={styles.headerRow}>
            <View style={{ flex: 1, gap: 2 }}>
              {!!kicker && (
                <Text style={[TYPOGRAPHY.microLabel, { color: accentColor }]}>
                  {kicker}
                </Text>
              )}
              <Text style={styles.titleText} accessibilityRole="header">
                {title}
              </Text>
              {!!subtitle && <Text style={TYPOGRAPHY.meta}>{subtitle}</Text>}
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={TOUCH.a11yHitSlop}
              accessibilityRole="button"
              accessibilityLabel={`Close ${title}`}
              style={styles.closeBtn}
            >
              <Text style={styles.closeGlyph}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.bodyContent}
          >
            {children}
          </ScrollView>

          {!!footer && <View style={styles.footerWrap}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

interface ToggleSwitchProps {
  value: boolean;
  onToggle: () => void;
  disabled?: boolean;
  label?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  value,
  onToggle,
  disabled = false,
  label,
}) => {
  const reducedMotion = useReducedMotion();
  const knobX = useRef(new Animated.Value(value ? 18 : 2)).current;

  useEffect(() => {
    const target = value ? 18 : 2;
    if (reducedMotion) {
      knobX.setValue(target);
      return;
    }
    Animated.timing(knobX, {
      toValue: target,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [value, knobX, reducedMotion]);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled}
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      style={[
        styles.switchTrack,
        value ? styles.switchTrackOn : styles.switchTrackOff,
        disabled && { opacity: 0.55 },
      ]}
    >
      <Animated.View
        style={[
          styles.switchKnob,
          { transform: [{ translateX: knobX }] },
        ]}
      />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 9, 14, 0.80)",
  },
  backdropSheet: {
    justifyContent: "flex-end",
  },
  backdropDialog: {
    justifyContent: "center",
    paddingHorizontal: SPACING.lg,
  },
  sheetCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm + 2,
    overflow: "hidden",
    gap: SPACING.md,
  },
  dialogCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.lg + 2,
    maxHeight: "84%",
    overflow: "hidden",
    gap: SPACING.md,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.glassBorder,
    alignSelf: "center",
    marginBottom: 2,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm,
  },
  titleText: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  closeBtn: {
    width: TOUCH.compactHeight,
    height: TOUCH.compactHeight,
    borderRadius: TOUCH.compactHeight / 2,
    backgroundColor: COLORS.glassSurface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  closeGlyph: {
    color: COLORS.muted,
    fontSize: 15,
    fontWeight: "700",
  },
  bodyContent: {
    gap: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  footerWrap: {
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
    gap: SPACING.sm,
  },
  switchTrack: {
    width: 42,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    borderWidth: 1,
  },
  switchTrackOn: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  switchTrackOff: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.glassBorder,
  },
  switchKnob: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#FFFFFF",
  },
});
