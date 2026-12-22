export const COLORS = {
  // Layered dark athletic surfaces
  bg: "#0B1117",
  surface: "#121A23",
  card: "#17212C",
  cardElevated: "#1F2B38",
  glassSurface: "rgba(21, 30, 41, 0.88)",
  glassElevated: "rgba(30, 42, 56, 0.78)",
  glassBorder: "rgba(148, 163, 184, 0.16)",
  heroBorder: "rgba(10, 132, 255, 0.30)",
  blueGlow: "rgba(10, 132, 255, 0.24)",
  violetGlow: "rgba(139, 92, 246, 0.20)",
  border: "#263445",
  divider: "rgba(148, 163, 184, 0.14)",

  // Typography hierarchy
  text: "#F8FAFC",
  textSecondary: "#CBD5E1",
  muted: "#8FA1B5",

  // Brand & semantic accents (restrained contrast)
  primary: "#0A84FF",
  primaryDark: "#0066CC",
  primarySoft: "rgba(10, 132, 255, 0.14)",
  emerald: "#10B981",
  emeraldSoft: "rgba(16, 185, 129, 0.14)",
  coral: "#F97316",
  amber: "#F59E0B",
  amberSoft: "rgba(245, 158, 11, 0.12)",
  violet: "#8B5CF6",
  violetSoft: "rgba(139, 92, 246, 0.14)",
  sky: "#38BDF8",
  rose: "#E11D48",
  roseSoft: "rgba(225, 29, 72, 0.12)",
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADII = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  pill: 999,
} as const;

export const TOUCH = {
  minHeight: 44,
  compactHeight: 36,
  buttonHeight: 48,
  a11yHitSlop: { top: 8, bottom: 8, left: 8, right: 8 },
} as const;

export const TYPOGRAPHY = {
  screenTitle: {
    fontSize: 22,
    fontWeight: "800" as const,
    letterSpacing: -0.3,
    color: COLORS.text,
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: "700" as const,
    letterSpacing: -0.2,
    color: COLORS.text,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700" as const,
    color: COLORS.text,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: "600" as const,
    lineHeight: 20,
    color: COLORS.text,
  },
  body: {
    fontSize: 13,
    fontWeight: "400" as const,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  meta: {
    fontSize: 12,
    fontWeight: "500" as const,
    lineHeight: 17,
    color: COLORS.muted,
  },
  microLabel: {
    fontSize: 10,
    fontWeight: "700" as const,
    letterSpacing: 0.7,
    textTransform: "uppercase" as const,
    color: COLORS.muted,
  },
  numericStat: {
    fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  },
};
