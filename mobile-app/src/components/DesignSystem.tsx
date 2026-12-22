import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { COLORS, RADII, SPACING, TYPOGRAPHY } from "../theme/tokens";
import { useReducedMotion } from "./MotionPrimitives";

interface GlassPanelProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  highlighted?: boolean;
  ambientGlow?: boolean;
}

export const GlassPanel: React.FC<GlassPanelProps> = ({
  children,
  style,
  highlighted = false,
  ambientGlow = false,
}) => {
  return (
    <View
      style={[
        styles.glassPanel,
        highlighted && styles.glassPanelHighlighted,
        style,
      ]}
    >
      {ambientGlow && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 180">
            <Defs>
              <RadialGradient id="dsAmbientBlue" cx="88%" cy="15%" r="70%">
                <Stop offset="0%" stopColor={COLORS.primary} stopOpacity="0.18" />
                <Stop offset="65%" stopColor={COLORS.violet} stopOpacity="0.06" />
                <Stop offset="100%" stopColor={COLORS.card} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="180" fill="url(#dsAmbientBlue)" />
          </Svg>
        </View>
      )}
      {children}
    </View>
  );
};

interface SectionHeaderProps {
  kicker?: string;
  title: string;
  subtitle?: string;
  rightElement?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  kicker,
  title,
  subtitle,
  rightElement,
}) => {
  return (
    <View style={styles.sectionHeaderRow}>
      <View style={styles.sectionHeaderText}>
        {!!kicker && <Text style={TYPOGRAPHY.microLabel}>{kicker}</Text>}
        <Text style={TYPOGRAPHY.sectionHeading} numberOfLines={2}>
          {title}
        </Text>
        {!!subtitle && <Text style={TYPOGRAPHY.meta}>{subtitle}</Text>}
      </View>
      {!!rightElement && <View>{rightElement}</View>}
    </View>
  );
};

interface MetricTileProps {
  label: string;
  value: string;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
}

export const MetricTile: React.FC<MetricTileProps> = ({
  label,
  value,
  accentColor = COLORS.text,
  style,
}) => {
  return (
    <View style={[styles.metricTile, style]}>
      <Text style={styles.metricLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.metricValue, TYPOGRAPHY.numericStat, { color: accentColor }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
};

interface LoadingSkeletonProps {
  height?: number;
  width?: number | string;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  height = 16,
  width = "100%",
  borderRadius = RADII.sm,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (reducedMotion) {
      pulse.setValue(0.55);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.85,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reducedMotion]);

  return (
    <Animated.View
      style={[
        {
          height,
          width: width as any,
          borderRadius,
          backgroundColor: COLORS.cardElevated,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  glassPanel: {
    backgroundColor: COLORS.glassSurface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: SPACING.lg,
    gap: SPACING.md,
    overflow: "hidden",
  },
  glassPanelHighlighted: {
    borderColor: COLORS.heroBorder,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: SPACING.sm,
  },
  sectionHeaderText: {
    flex: 1,
    gap: 2,
  },
  metricTile: {
    flex: 1,
    minWidth: 74,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.sm,
    gap: 2,
  },
  metricLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: "800",
  },
});
