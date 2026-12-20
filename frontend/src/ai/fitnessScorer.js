// Browser-side PREVIEW of the score. The server recalculates the official score with the same formulas
// (backend/services/scoring.py), so keep the two files in step.
// Test Score = 0.40 * Repetition + 0.30 * Form + 0.30 * Consistency. Illustrative only, not medically validated.
const TARGETS = { squat: 15, situp: 15, jump: 12, run: 45, pushup: 15 };
const FLEXED = { squat: 90, situp: 75, jump: 80, run: 105, pushup: 95 };
const clamp = (x, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const std = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };

export function scorePreview(exercise, durationSec, valid, invalid, reps) {
  const baseTarget = TARGETS[exercise] ?? 15;
  const target = Math.max(1, Math.round((baseTarget * durationSec) / 60));
  const depths = reps.map((r) => r.depth), times = reps.map((r) => r.duration);
  const rep = clamp((100 * valid) / target);
  let form = 0;
  if (valid > 0) {
    const ideal = FLEXED[exercise] - 10;
    const quality = mean(depths.map((d) => clamp(100 - Math.max(0, d - ideal) * 3)));
    form = clamp(0.6 * ((100 * valid) / (valid + invalid)) + 0.4 * quality);
  }
  const cons = valid >= 3 ? clamp(100 - (std(times) / mean(times)) * 80 - (std(depths) / mean(depths)) * 150) : 0;
  const final = clamp(0.4 * rep + 0.3 * form + 0.3 * cons);
  return { target, repetition: +rep.toFixed(1), form: +form.toFixed(1), consistency: +cons.toFixed(1), final: +final.toFixed(1) };
}
