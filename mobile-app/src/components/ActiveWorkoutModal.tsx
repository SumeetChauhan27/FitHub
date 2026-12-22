import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, RADII, SPACING, TOUCH } from "../theme/tokens";
import { kgToLb, lbToKg, parseFiniteNumber, roundTo } from "../utils/units";
import { computeReducedSetWeightKg } from "../utils/workoutRunner";
import { PersonalRecordItem, findPersonalRecordLabel } from "../utils/exerciseGuidance";
import { AnimatedProgressBar, MetricTile } from "./DesignSystem";
import { ExerciseVisualSvg } from "./ExerciseVisualSvg";

const DRAFT_KEY = "fithub_active_workout_draft";
const SORE_MUSCLES = ["Chest", "Back", "Shoulders", "Quads", "Hamstrings", "Glutes", "Arms"];

type Phase = "warmup" | "working" | "cooldown" | "complete";
type AdaptOption = "standard" | "no_equipment" | "express_15m" | "lower_intensity";

interface LoggedSetDraft {
  weightKg: number;
  reps: number;
  done: boolean;
}

interface Props {
  visible: boolean;
  session: any | null;
  weightUnit: "kg" | "lb";
  personalRecords?: PersonalRecordItem[];
  busy?: boolean;
  onAdaptSession: (sessionId: string, mode: AdaptOption, excludedMuscles: string[]) => Promise<any>;
  onCompleteWorkout: (payload: {
    routine_title: string;
    duration_min: number;
    sets: { exercise_name: string; muscle_group: string; weight_kg: number; reps: number; rpe: number }[];
    client_event_id: string;
    planned_session_id: string;
    completion_status: "completed" | "partial";
    difficulty_rating: "too_easy" | "appropriate" | "too_difficult";
    pain_flagged: boolean;
    flagged_exercise_id?: string;
    feedback_notes: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function ActiveWorkoutModal({
  visible,
  session: initialSession,
  weightUnit,
  personalRecords = [],
  busy = false,
  onAdaptSession,
  onCompleteWorkout,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, 16) + 8;
  const bottomInset = Math.max(insets.bottom, 16) + 12;

  const [session, setSession] = useState<any | null>(initialSession);
  const [phase, setPhase] = useState<Phase>("warmup");
  const [exIdx, setExIdx] = useState(0);
  const [showFormGuide, setShowFormGuide] = useState(false);
  const [setLogs, setSetLogs] = useState<Record<string, LoggedSetDraft[]>>({});
  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [restTotal, setRestTotal] = useState<number>(75);

  // Pre-workout Adapt Session state
  const [adaptMode, setAdaptMode] = useState<AdaptOption>("standard");
  const [excludedMuscles, setExcludedMuscles] = useState<string[]>([]);
  const [adapting, setAdapting] = useState(false);

  // Completion & Feedback state
  const [completionStatus, setCompletionStatus] = useState<"completed" | "partial">("completed");
  const [difficulty, setDifficulty] = useState<"too_easy" | "appropriate" | "too_difficult">("appropriate");
  const [painFlagged, setPainFlagged] = useState(false);
  const [flaggedExId, setFlaggedExId] = useState<string | undefined>(undefined);
  const [notes, setNotes] = useState("");
  const [errorText, setErrorText] = useState("");
  const [eventId, setEventId] = useState<string>("");

  function buildInitialSetsMap(sessObj: any): Record<string, LoggedSetDraft[]> {
    const out: Record<string, LoggedSetDraft[]> = {};
    for (const ex of sessObj?.prescribed_exercises || []) {
      const count = Math.max(1, Number(ex.sets || 3));
      const baseKg = Number(ex.suggested_weight_kg || 0);
      const baseReps = Number(ex.reps || 10);
      out[ex.exercise_id] = Array.from({ length: count }, () => ({
        weightKg: baseKg,
        reps: baseReps,
        done: false,
      }));
    }
    return out;
  }

  useEffect(() => {
    if (!visible || !initialSession) return;
    setSession(initialSession);
    setPhase("warmup");
    setExIdx(0);
    setShowFormGuide(false);
    setRestRemaining(0);
    setAdaptMode("standard");
    setExcludedMuscles([]);
    setCompletionStatus("completed");
    setDifficulty("appropriate");
    setPainFlagged(false);
    setFlaggedExId(undefined);
    setNotes("");
    setErrorText("");
    setEventId(`wk-guided-${initialSession.id}-${Date.now()}`);

    AsyncStorage.getItem(DRAFT_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.sessionId === initialSession.id && parsed?.setLogs) {
            setSetLogs(parsed.setLogs);
            return;
          }
        }
        setSetLogs(buildInitialSetsMap(initialSession));
      })
      .catch(() => setSetLogs(buildInitialSetsMap(initialSession)));
  }, [visible, initialSession]);

  useEffect(() => {
    if (!visible || !session) return;
    AsyncStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ sessionId: session.id, setLogs })
    ).catch(() => null);
  }, [visible, session, setLogs]);

  useEffect(() => {
    if (restRemaining <= 0) return;
    const t = setInterval(() => {
      setRestRemaining((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [restRemaining > 0]);

  const exercises: any[] = session?.prescribed_exercises || [];
  const currentEx = exercises[exIdx] || null;
  const currentExSets: LoggedSetDraft[] = currentEx ? setLogs[currentEx.exercise_id] || [] : [];

  const totalCompletedSets = useMemo(
    () => Object.values(setLogs).reduce((acc, rows) => acc + rows.filter((r) => r.done).length, 0),
    [setLogs]
  );

  const totalVolumeKg = useMemo(
    () =>
      Object.values(setLogs).reduce(
        (acc, rows) => acc + rows.filter((r) => r.done).reduce((s, r) => s + r.weightKg * r.reps, 0),
        0
      ),
    [setLogs]
  );

  async function applyAdapt(nextMode: AdaptOption, nextExcl: string[]) {
    if (!session || adapting) return;
    setAdaptMode(nextMode);
    setExcludedMuscles(nextExcl);
    setErrorText("");
    try {
      setAdapting(true);
      const adapted = await onAdaptSession(session.id, nextMode, nextExcl);
      setSession(adapted);
      setExIdx(0);
      setSetLogs(buildInitialSetsMap(adapted));
    } catch (e: any) {
      setErrorText(e?.message || "Could not adapt session.");
    } finally {
      setAdapting(false);
    }
  }

  function updateSetField(exId: string, setIdx: number, patch: Partial<LoggedSetDraft>) {
    setSetLogs((prev) => {
      const list = [...(prev[exId] || [])];
      if (!list[setIdx]) return prev;
      list[setIdx] = { ...list[setIdx], ...patch };
      return { ...prev, [exId]: list };
    });
  }

  function toggleSetDone(exObj: any, setIdx: number) {
    const exId = exObj.exercise_id;
    const cur = (setLogs[exId] || [])[setIdx];
    const nextDone = !cur?.done;
    updateSetField(exId, setIdx, { done: nextDone });
    if (nextDone) {
      const restSec = Math.max(30, Number(exObj.rest_seconds || 75));
      setRestTotal(restSec);
      setRestRemaining(restSec);
    }
  }

  function handleLightenRemainingSets(exId: string) {
    setSetLogs((prev) => {
      const list = (prev[exId] || []).map((row) =>
        row.done ? row : { ...row, weightKg: computeReducedSetWeightKg(row.weightKg) }
      );
      return { ...prev, [exId]: list };
    });
  }

  async function submitGuidedSession() {
    if (!session || busy) return;
    setErrorText("");
    const setsPayload: { exercise_name: string; muscle_group: string; weight_kg: number; reps: number; rpe: number }[] = [];
    for (const ex of exercises) {
      const rows = setLogs[ex.exercise_id] || [];
      const completedRows = rows.filter((r) => r.done);
      const chosenRows = completedRows.length > 0 ? completedRows : rows.slice(0, 1);
      for (const r of chosenRows) {
        setsPayload.push({
          exercise_name: ex.name,
          muscle_group: ex.primary_muscle || "Chest",
          weight_kg: Math.max(0, Number(r.weightKg || 0)),
          reps: Math.max(1, Number(r.reps || ex.reps || 10)),
          rpe: difficulty === "too_easy" ? 6 : difficulty === "too_difficult" ? 9.5 : 8,
        });
      }
    }
    try {
      await onCompleteWorkout({
        routine_title: session.focus_title || "Weight Training Session",
        duration_min: Number(session.session_duration_min || 35),
        sets: setsPayload,
        client_event_id: eventId || `wk-guided-${session.id}-${Date.now()}`,
        planned_session_id: session.id,
        completion_status: completionStatus,
        difficulty_rating: difficulty,
        pain_flagged: painFlagged,
        flagged_exercise_id: painFlagged ? flaggedExId || exercises[0]?.exercise_id : undefined,
        feedback_notes: notes.trim(),
      });
      await AsyncStorage.removeItem(DRAFT_KEY).catch(() => null);
    } catch (e: any) {
      setErrorText(e?.message || "Could not save workout.");
    }
  }

  if (!session) return null;

  const phaseOrder: Phase[] = ["warmup", "working", "cooldown", "complete"];
  const phaseNum = phaseOrder.indexOf(phase) + 1;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: topInset }]}>
        {/* Top Guided Player Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={onClose}
            disabled={busy}
            hitSlop={TOUCH.a11yHitSlop}
            accessibilityRole="button"
            accessibilityLabel="Close workout session"
            style={styles.closeBtn}
          >
            <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>
              PHASE {phaseNum} OF 4 · {phase === "warmup" ? "DYNAMIC WARMUP" : phase === "working" ? "WORKING SETS (UN-TIMED FORM)" : phase === "cooldown" ? "ACTIVE COOLDOWN" : "COMPLETE & ADAPT"}
            </Text>
            <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{session.focus_title}</Text>
          </View>
        </View>

        <AnimatedProgressBar
          valuePct={(phaseNum / 4) * 100}
          color={COLORS.emerald}
          height={4}
          label={`Workout phase ${phaseNum} of 4`}
        />

        <ScrollView contentContainerStyle={[styles.scrollBody, { paddingBottom: bottomInset + 24 }]}>
          {!!errorText && (
            <View style={styles.errorBox}>
              <Text style={{ color: COLORS.rose, fontWeight: "700", fontSize: 12 }}>{errorText}</Text>
            </View>
          )}

          {/* PHASE 1: PRE-WORKOUT ADAPT & DYNAMIC WARMUP */}
          {phase === "warmup" && (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Adapt Today's Session (Temporary)</Text>
                <Text style={styles.muted}>Adjust today's session without altering your saved weekly plan.</Text>
                <View style={styles.chipRow}>
                  {([
                    ["standard", "Standard"],
                    ["no_equipment", "No Gear"],
                    ["express_15m", "15–20m Express"],
                    ["lower_intensity", "Gentle"],
                  ] as [AdaptOption, string][]).map(([id, lbl]) => (
                    <TouchableOpacity
                      key={id}
                      disabled={adapting}
                      onPress={() => applyAdapt(id, excludedMuscles)}
                      style={[styles.chip, adaptMode === id && styles.chipActive]}
                    >
                      <Text style={{ color: adaptMode === id ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 11 }}>{lbl}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={[styles.muted, { marginTop: 4 }]}>Exclude up to 2 sore muscle groups today:</Text>
                <View style={styles.chipRow}>
                  {SORE_MUSCLES.map((m) => {
                    const active = excludedMuscles.includes(m);
                    return (
                      <TouchableOpacity
                        key={m}
                        disabled={adapting}
                        onPress={() => {
                          const next = active
                            ? excludedMuscles.filter((x) => x !== m)
                            : excludedMuscles.length >= 2
                            ? [...excludedMuscles.slice(1), m]
                            : [...excludedMuscles, m];
                          applyAdapt(adaptMode, next);
                        }}
                        style={[styles.chip, active && { borderColor: COLORS.amber, backgroundColor: "rgba(245,158,11,0.16)" }]}
                      >
                        <Text style={{ color: active ? COLORS.amber : COLORS.muted, fontWeight: "700", fontSize: 11 }}>{m}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {!!session.adaptation_note && <Text style={{ color: COLORS.emerald, fontSize: 12, fontWeight: "700" }}>{session.adaptation_note}</Text>}
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Phase 1 · Dynamic Warmup (4 min)</Text>
                {(session.warmup_steps || ["90s brisk marching", "12 shoulder circles", "1 light practice set"]).map((step: string, idx: number) => (
                  <View key={idx} style={styles.bulletRow}>
                    <Text style={{ color: COLORS.primary, fontWeight: "900" }}>{idx + 1}.</Text>
                    <Text style={{ color: COLORS.text, flex: 1, fontSize: 13 }}>{step}</Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity style={styles.primaryBtn} onPress={() => setPhase("working")}>
                <Text style={styles.primaryBtnText}>Start Working Sets ({exercises.length} exercises) →</Text>
              </TouchableOpacity>
            </>
          )}

          {/* PHASE 2: ACTIVE WORKING SETS PLAYER */}
          {phase === "working" && currentEx && (
            <>
              {/* Exercise Selector Pills */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {exercises.map((ex, i) => {
                  const rows = setLogs[ex.exercise_id] || [];
                  const allDone = rows.length > 0 && rows.every((r) => r.done);
                  return (
                    <TouchableOpacity
                      key={ex.exercise_id}
                      onPress={() => setExIdx(i)}
                      style={[
                        styles.chip,
                        exIdx === i && { borderColor: COLORS.primary, backgroundColor: "rgba(10,132,255,0.15)" },
                        allDone && exIdx !== i && styles.chipActive,
                      ]}
                    >
                      <Text style={{ color: allDone && exIdx !== i ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 11 }}>
                        {i + 1}. {ex.name.split(" ")[0]} {allDone ? "✓" : ""}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {restRemaining > 0 && (
                <View style={styles.restBanner}>
                  <View style={styles.restTopLine}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.amber, fontSize: 10, fontWeight: "800", letterSpacing: 0.7 }}>
                        REST TIMER · FORM RECOVERY
                      </Text>
                      <Text style={[styles.statNum, { color: COLORS.text, fontSize: 24 }]} accessibilityLiveRegion="polite">
                        {restRemaining}s
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.chip}
                      hitSlop={TOUCH.a11yHitSlop}
                      accessibilityRole="button"
                      accessibilityLabel="Subtract 15 seconds rest"
                      onPress={() => setRestRemaining((r) => Math.max(5, r - 15))}
                    >
                      <Text style={[styles.statNum, { color: COLORS.text, fontSize: 11 }]}>-15s</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.chip}
                      hitSlop={TOUCH.a11yHitSlop}
                      accessibilityRole="button"
                      accessibilityLabel="Add 15 seconds rest"
                      onPress={() => {
                        setRestTotal((t) => Math.max(t, restRemaining + 15));
                        setRestRemaining((r) => r + 15);
                      }}
                    >
                      <Text style={[styles.statNum, { color: COLORS.text, fontSize: 11 }]}>+15s</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.chip}
                      hitSlop={TOUCH.a11yHitSlop}
                      accessibilityRole="button"
                      accessibilityLabel="Skip rest timer"
                      onPress={() => setRestRemaining(0)}
                    >
                      <Text style={{ color: COLORS.emerald, fontWeight: "800", fontSize: 11 }}>Skip</Text>
                    </TouchableOpacity>
                  </View>
                  <AnimatedProgressBar
                    valuePct={Math.min(100, Math.round((restRemaining / Math.max(1, restTotal)) * 100))}
                    color={COLORS.amber}
                    height={4}
                    label={`Rest timer ${restRemaining} seconds remaining`}
                  />
                </View>
              )}

              <View style={styles.card}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <ExerciseVisualSvg
                    animationType={currentEx.animation_type}
                    equipment={currentEx.equipment}
                    primaryMuscle={currentEx.primary_muscle}
                    size="lg"
                  />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={{ color: COLORS.sky, fontSize: 10, fontWeight: "800", letterSpacing: 0.6 }}>
                      {currentEx.primary_muscle?.toUpperCase()} · {String(currentEx.equipment || "WEIGHT").toUpperCase()}
                    </Text>
                    <Text style={styles.sectionTitle}>{currentEx.name}</Text>
                    {(() => {
                      const prTxt = findPersonalRecordLabel(currentEx.name, personalRecords, weightUnit);
                      return prTxt ? (
                        <Text style={{ color: COLORS.amber, fontSize: 11, fontWeight: "800" }}>★ {prTxt}</Text>
                      ) : null;
                    })()}
                  </View>
                  <TouchableOpacity
                    style={styles.chip}
                    hitSlop={TOUCH.a11yHitSlop}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: showFormGuide }}
                    accessibilityLabel={showFormGuide ? "Hide form demonstration" : "Show form demonstration"}
                    onPress={() => setShowFormGuide((v) => !v)}
                  >
                    <Text style={{ color: COLORS.primary, fontWeight: "800", fontSize: 11 }}>
                      {showFormGuide ? "Hide Form" : "Form Demo"}
                    </Text>
                  </TouchableOpacity>
                </View>
                {!!currentEx.load_guidance && (
                  <Text style={styles.muted}>{currentEx.load_guidance}</Text>
                )}

                {showFormGuide && (
                  <View style={styles.formGuideBox}>
                    <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 12 }}>How to Perform</Text>
                    {Array.from(
                      new Set<string>(
                        (currentEx.how_to_perform || currentEx.form_cues || []).map((line: string) => line.trim()).filter(Boolean)
                      )
                    ).map((line, i) => (
                      <Text key={i} style={styles.muted}>• {line}</Text>
                    ))}
                    {(currentEx.common_mistakes || []).slice(0, 2).map((m: any, i: number) => (
                      <Text key={i} style={{ color: COLORS.amber, fontSize: 11 }}>
                        Form check: {m.mistake} → {m.fix}
                      </Text>
                    ))}
                  </View>
                )}

                {/* Progressive Warm-Up Sets (compound lifts) */}
                {(currentEx.warmup_sets || []).length > 0 && (
                  <View style={styles.warmupSubBox}>
                    <Text style={{ color: COLORS.amber, fontSize: 11, fontWeight: "800" }}>PROGRESSIVE WARM-UP SETS</Text>
                    {(currentEx.warmup_sets || []).map((wu: any, wi: number) => (
                      <Text key={wi} style={styles.muted}>• {wu.label} · {wu.reps} reps — {wu.note}</Text>
                    ))}
                  </View>
                )}

                {/* Working Sets Logger (No Countdown Timer During Sets!) */}
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                  <Text style={{ color: COLORS.text, fontWeight: "800", fontSize: 13 }}>
                    Working Sets (Un-timed · Focus on Technique)
                  </Text>
                  <TouchableOpacity onPress={() => handleLightenRemainingSets(currentEx.exercise_id)}>
                    <Text style={{ color: COLORS.amber, fontWeight: "800", fontSize: 11 }}>Too Heavy? Lighten</Text>
                  </TouchableOpacity>
                </View>

                {currentExSets.map((row, sIdx) => {
                  const dispWeight =
                    weightUnit === "kg" ? String(roundTo(row.weightKg, 1)) : String(roundTo(kgToLb(row.weightKg), 1));
                  return (
                    <View key={sIdx} style={[styles.setRow, row.done && styles.setRowDone]}>
                      <Text style={[styles.statNum, { width: 42, color: COLORS.muted, fontSize: 12 }]}>Set {sIdx + 1}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.miniLbl}>{weightUnit.toUpperCase()}</Text>
                        <TextInput
                          value={dispWeight}
                          keyboardType="decimal-pad"
                          onChangeText={(txt) => {
                            const n = parseFiniteNumber(txt);
                            if (n !== null && n >= 0) {
                              updateSetField(currentEx.exercise_id, sIdx, {
                                weightKg: weightUnit === "kg" ? n : roundTo(lbToKg(n), 2),
                              });
                            }
                          }}
                          style={styles.numInput}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.miniLbl}>REPS</Text>
                        <TextInput
                          value={String(row.reps)}
                          keyboardType="number-pad"
                          onChangeText={(txt) => {
                            const n = parseFiniteNumber(txt);
                            if (n !== null && n >= 1) {
                              updateSetField(currentEx.exercise_id, sIdx, { reps: Math.round(n) });
                            }
                          }}
                          style={styles.numInput}
                        />
                      </View>
                      <TouchableOpacity
                        onPress={() => toggleSetDone(currentEx, sIdx)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: row.done }}
                        accessibilityLabel={`Set ${sIdx + 1}, ${dispWeight} ${weightUnit}, ${row.reps} reps`}
                        style={[styles.checkBtn, row.done && styles.checkBtnDone]}
                      >
                        <Text style={{ color: row.done ? "#032219" : COLORS.text, fontWeight: "900", fontSize: 13 }}>
                          {row.done ? "✓" : "Done"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>

              {exIdx < exercises.length - 1 && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setExIdx((i) => i + 1)}
                  style={styles.upNextBar}
                >
                  <Text style={styles.upNextKicker}>UP NEXT</Text>
                  <Text style={styles.upNextName} numberOfLines={1}>
                    {exercises[exIdx + 1]?.name} · {exercises[exIdx + 1]?.sets} × {exercises[exIdx + 1]?.reps}
                  </Text>
                </TouchableOpacity>
              )}

              <View style={{ flexDirection: "row", gap: 10 }}>
                {exIdx > 0 && (
                  <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setExIdx((i) => i - 1)}>
                    <Text style={{ color: COLORS.text, fontWeight: "700" }}>‹ Previous</Text>
                  </TouchableOpacity>
                )}
                {exIdx < exercises.length - 1 ? (
                  <TouchableOpacity style={[styles.primaryBtn, { flex: 2 }]} onPress={() => setExIdx((i) => i + 1)}>
                    <Text style={styles.primaryBtnText}>Next Exercise →</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={[styles.primaryBtn, { flex: 2 }]} onPress={() => setPhase("cooldown")}>
                    <Text style={styles.primaryBtnText}>Proceed to Cooldown →</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}

          {/* PHASE 3: ACTIVE COOLDOWN */}
          {phase === "cooldown" && (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Phase 3 · Active Cooldown (3–5 min)</Text>
                {(session.cooldown_steps || ["60s slow nasal breathing", "45s static stretch per worked muscle"]).map((step: string, i: number) => (
                  <View key={i} style={styles.bulletRow}>
                    <Text style={{ color: COLORS.emerald, fontWeight: "900" }}>{i + 1}.</Text>
                    <Text style={{ color: COLORS.text, flex: 1, fontSize: 13 }}>{step}</Text>
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TouchableOpacity style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setPhase("working")}>
                  <Text style={{ color: COLORS.text, fontWeight: "700" }}>‹ Back</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.primaryBtn, { flex: 2 }]} onPress={() => setPhase("complete")}>
                  <Text style={styles.primaryBtnText}>Finish & Rate Session →</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* PHASE 4: COMPLETION & ADAPTIVE FEEDBACK */}
          {phase === "complete" && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Session Summary & Feedback</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <MetricTile label="Sets Done" value={String(totalCompletedSets)} accentColor={COLORS.emerald} />
                <MetricTile
                  label={`Vol (${weightUnit})`}
                  value={String(Math.round(weightUnit === "kg" ? totalVolumeKg : kgToLb(totalVolumeKg)))}
                  accentColor={COLORS.sky}
                />
                <MetricTile label="Duration" value={`${session.session_duration_min || 35}m`} accentColor={COLORS.text} />
              </View>

              <Text style={styles.miniLbl}>COMPLETION STATUS</Text>
              <View style={styles.chipRow}>
                {(["completed", "partial"] as const).map((st) => (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setCompletionStatus(st)}
                    style={[styles.chip, completionStatus === st && styles.chipActive]}
                  >
                    <Text style={{ color: completionStatus === st ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 12 }}>
                      {st === "completed" ? "Completed" : "Partial Session"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.miniLbl}>HOW DID IT FEEL?</Text>
              <View style={styles.chipRow}>
                {([
                  ["too_easy", "Too Easy"],
                  ["appropriate", "Just Right"],
                  ["too_difficult", "Too Difficult"],
                ] as const).map(([val, lbl]) => (
                  <TouchableOpacity
                    key={val}
                    onPress={() => setDifficulty(val)}
                    style={[styles.chip, difficulty === val && styles.chipActive]}
                  >
                    <Text style={{ color: difficulty === val ? "#032219" : COLORS.text, fontWeight: "800", fontSize: 12 }}>{lbl}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                onPress={() => setPainFlagged((v) => !v)}
                style={[styles.chip, { alignSelf: "flex-start" }, painFlagged && { borderColor: COLORS.amber, backgroundColor: COLORS.amberSoft }]}
              >
                <Text style={{ color: painFlagged ? COLORS.amber : COLORS.text, fontWeight: "700", fontSize: 12 }}>
                  {painFlagged ? "✓ Joint discomfort flagged (will swap)" : "Flag exercise pain / discomfort"}
                </Text>
              </TouchableOpacity>

              {painFlagged && exercises.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {exercises.map((ex) => {
                    const sel = (flaggedExId || exercises[0]?.exercise_id) === ex.exercise_id;
                    return (
                      <TouchableOpacity key={ex.exercise_id} onPress={() => setFlaggedExId(ex.exercise_id)} style={[styles.chip, sel && styles.chipActive]}>
                        <Text style={{ color: sel ? "#032219" : COLORS.text, fontSize: 11, fontWeight: "700" }}>{ex.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Optional note (equipment, energy, form)..."
                placeholderTextColor={COLORS.muted}
                maxLength={200}
                style={styles.textInput}
              />

              <TouchableOpacity
                style={[styles.primaryBtn, { opacity: busy ? 0.6 : 1 }]}
                disabled={busy}
                onPress={submitGuidedSession}
              >
                <Text style={styles.primaryBtnText}>{busy ? "Saving workout..." : "Save Workout & Update Plan"}</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 10 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.glassSurface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: { color: COLORS.sky, fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  title: { color: COLORS.text, fontSize: 17, fontWeight: "800" },
  progressTrack: { height: 4, backgroundColor: COLORS.surface },
  progressFill: { height: 4, backgroundColor: COLORS.emerald },
  scrollBody: { padding: 16, gap: 14 },
  errorBox: { backgroundColor: COLORS.roseSoft, borderWidth: 1, borderColor: "rgba(225, 29, 72, 0.35)", borderRadius: 12, padding: 10 },
  card: { backgroundColor: COLORS.glassSurface, borderWidth: 1, borderColor: COLORS.glassBorder, borderRadius: 18, padding: 16, gap: 10 },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  muted: { color: COLORS.muted, fontSize: 12, lineHeight: 18 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, paddingVertical: 6, paddingHorizontal: 11 },
  chipActive: { backgroundColor: COLORS.emerald, borderColor: COLORS.emerald },
  bulletRow: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  restBanner: {
    gap: 8,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.amber,
    borderRadius: 14,
    padding: 12,
  },
  restTopLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  restTrack: {
    height: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    overflow: "hidden",
  },
  restFill: {
    height: 4,
    borderRadius: 999,
    backgroundColor: COLORS.amber,
  },
  upNextBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.glassSurface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  upNextKicker: {
    color: COLORS.sky,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  upNextName: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  statNum: { fontWeight: "800", fontVariant: ["tabular-nums"] },
  formGuideBox: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 10, gap: 4, borderWidth: 1, borderColor: COLORS.border },
  warmupSubBox: { backgroundColor: "rgba(245,158,11,0.08)", borderRadius: 10, padding: 10, gap: 3, borderWidth: 1, borderColor: "rgba(245,158,11,0.25)" },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  setRowDone: { borderColor: COLORS.emerald, backgroundColor: "rgba(16,185,129,0.08)" },
  miniLbl: { color: COLORS.muted, fontSize: 10, fontWeight: "800" },
  numInput: {
    color: COLORS.text,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontWeight: "700",
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  checkBtn: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card },
  checkBtnDone: { backgroundColor: COLORS.emerald, borderColor: COLORS.emerald },
  textInput: { color: COLORS.text, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 10, fontSize: 13 },
  outlineBtn: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, paddingVertical: 13, alignItems: "center", justifyContent: "center" },
  primaryBtn: { backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 14, alignItems: "center", justifyContent: "center" },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
});
