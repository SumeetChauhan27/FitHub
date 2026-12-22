import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  AccessibilityState,
  Animated,
  AppState,
  Easing,
  Insets,
  StyleProp,
  TouchableOpacity,
  ViewStyle,
} from "react-native";

export function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === "active");

  useEffect(() => {
    const sub = AppState.addEventListener?.("change", (nextState) => {
      setActive(nextState === "active");
    });
    return () => {
      sub?.remove?.();
    };
  }, []);

  return active;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => {
        if (active) setReduced(Boolean(val));
      })
      .catch(() => null);
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", (val) => {
      setReduced(Boolean(val));
    });
    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
}

interface FadeSlideInProps {
  children: React.ReactNode;
  delayMs?: number;
  style?: StyleProp<ViewStyle>;
}

export const FadeSlideIn: React.FC<FadeSlideInProps> = ({
  children,
  delayMs = 0,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : 10)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        delay: delayMs,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 200,
        delay: delayMs,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delayMs, opacity, translateY, reducedMotion]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
};

interface PressableScaleProps {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityRole?: "button" | "tab" | "none";
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityState?: AccessibilityState;
  hitSlop?: Insets;
}

export const PressableScale: React.FC<PressableScaleProps> = ({
  children,
  onPress,
  disabled = false,
  style,
  accessibilityRole = "button",
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  hitSlop,
}) => {
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (target: number) => {
    if (reducedMotion) return;
    Animated.timing(scale, {
      toValue: target,
      duration: 140,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        activeOpacity={0.86}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => animateTo(0.98)}
        onPressOut={() => animateTo(1)}
        hitSlop={hitSlop}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled, ...accessibilityState }}
        style={style}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
};
