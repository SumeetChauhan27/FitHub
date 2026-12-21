export interface PersonalRecordItem {
  exercise_name: string;
  best_weight_kg: number;
  best_reps: number;
  estimated_1rm_kg?: number;
}

export interface DeduplicatedGuidanceResult {
  sharedCues: string[];
  perExerciseCue: Record<string, string>;
  perExerciseCorrection: Record<string, string>;
}

function cleanSentence(raw: string | undefined | null): string {
  return String(raw || "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Separates repeated execution guidance from exercise-specific cues so
 * workouts stay scannable rather than repeating identical lines on every card.
 */
export function deduplicateSessionGuidance(exercises: any[] = []): DeduplicatedGuidanceResult {
  const cueCounts = new Map<string, number>();
  const correctionCounts = new Map<string, number>();
  const rawCues = new Map<string, string>();
  const rawCorrections = new Map<string, string>();

  for (const ex of exercises) {
    const exId = String(ex?.exercise_id || ex?.name || "");
    if (!exId) continue;

    const cueCandidate = cleanSentence(
      (ex?.how_to_perform || [])[1] ||
        (ex?.form_cues || [])[0] ||
        (ex?.how_to_perform || [])[0]
    );
    if (cueCandidate) {
      rawCues.set(exId, cueCandidate);
      const norm = cueCandidate.toLowerCase();
      cueCounts.set(norm, (cueCounts.get(norm) || 0) + 1);
    }

    const mistakeObj = (ex?.common_mistakes || [])[0];
    if (mistakeObj && (mistakeObj.mistake || mistakeObj.fix)) {
      const corrCandidate = mistakeObj.fix
        ? cleanSentence(`${mistakeObj.mistake ? `${mistakeObj.mistake}: ` : ""}${mistakeObj.fix}`)
        : cleanSentence(mistakeObj.mistake);
      if (corrCandidate) {
        rawCorrections.set(exId, corrCandidate);
        const norm = corrCandidate.toLowerCase();
        correctionCounts.set(norm, (correctionCounts.get(norm) || 0) + 1);
      }
    }
  }

  const sharedSet = new Set<string>();
  const sharedCues: string[] = [];

  for (const ex of exercises) {
    const exId = String(ex?.exercise_id || ex?.name || "");
    const cue = rawCues.get(exId);
    if (cue) {
      const norm = cue.toLowerCase();
      if ((cueCounts.get(norm) || 0) > 1 && !sharedSet.has(norm)) {
        sharedSet.add(norm);
        sharedCues.push(cue);
      }
    }
    const corr = rawCorrections.get(exId);
    if (corr) {
      const norm = corr.toLowerCase();
      if ((correctionCounts.get(norm) || 0) > 1 && !sharedSet.has(norm)) {
        sharedSet.add(norm);
        sharedCues.push(corr);
      }
    }
  }

  const perExerciseCue: Record<string, string> = {};
  const perExerciseCorrection: Record<string, string> = {};

  for (const ex of exercises) {
    const exId = String(ex?.exercise_id || ex?.name || "");
    if (!exId) continue;
    const cue = rawCues.get(exId);
    if (cue && !sharedSet.has(cue.toLowerCase())) {
      perExerciseCue[exId] = cue;
    }
    const corr = rawCorrections.get(exId);
    if (corr && !sharedSet.has(corr.toLowerCase())) {
      perExerciseCorrection[exId] = corr;
    }
  }

  return { sharedCues, perExerciseCue, perExerciseCorrection };
}

export function findPersonalRecordLabel(
  exerciseName: string,
  personalRecords: PersonalRecordItem[] = [],
  weightUnit: "kg" | "lb" = "kg"
): string | null {
  const target = cleanSentence(exerciseName).toLowerCase();
  if (!target || !Array.isArray(personalRecords) || personalRecords.length === 0) return null;

  const exact = personalRecords.find((pr) => cleanSentence(pr.exercise_name).toLowerCase() === target);
  const partial =
    exact ||
    personalRecords.find((pr) => {
      const prName = cleanSentence(pr.exercise_name).toLowerCase();
      return prName && (target.includes(prName) || prName.includes(target));
    });

  if (!partial || !partial.best_weight_kg || !partial.best_reps) return null;
  const rawWeight =
    weightUnit === "kg" ? partial.best_weight_kg : partial.best_weight_kg * 2.2046226218;
  const weightVal = Math.round(rawWeight * 10) / 10;
  return `PR ${weightVal} ${weightUnit} × ${partial.best_reps}`;
}
