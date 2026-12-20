// Sit-up (beta): hip angle = shoulder - hip - knee, filmed from the SIDE with the athlete's full body in frame.
// Lying with bent knees the angle is large; at the top it closes. Thresholds need more real-world calibration than the squat.
import { LM, RepAnalyzer } from "./repAnalyzer.js";

export const SITUP_CONFIG = {
  id: "situp", label: "Sit-up",
  joints: { left: [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_KNEE], right: [LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_KNEE] },
  extendedAngle: 115, flexedAngle: 75, attemptAngle: 100, startDelta: 8, hysteresis: 8,
  minVisibility: 0.5, cooldownMs: 400, minCycleSec: 1.0, lostFrameLimit: 15, smoothing: 0.5,
  tracked: [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_KNEE, LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_KNEE],
  stateNames: { waiting: "Waiting", up: "Lying", down: "Sitting up", bottom: "Top", rising: "Lowering" },
  cues: {
    start: "Lie back with knees bent", ready: "Ready. Start your sit-up", lower: "Sit up higher", depth: "Top position reached",
    rise: "Lower back down", counted: "Valid sit-up counted", half: "Incomplete sit-up. Not counted",
    fast: "Too fast. Slow down. Not counted",
  },
};

export const createSitupAnalyzer = (overrides = {}) => new RepAnalyzer({ ...SITUP_CONFIG, ...overrides });
