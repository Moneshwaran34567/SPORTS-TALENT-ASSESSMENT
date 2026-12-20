// Squat: knee angle = hip - knee - ankle. Thresholds are starting values, tune them after camera testing.
import { LM, RepAnalyzer } from "./repAnalyzer.js";

export const SQUAT_CONFIG = {
  id: "squat", label: "Squat",
  joints: { left: [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE], right: [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE] },
  extendedAngle: 160,  // standing: knee angle above this
  flexedAngle: 90,     // squat depth reached: knee angle at or below this
  attemptAngle: 135,   // a dip below this that returns to standing counts as a (half) attempt
  startDelta: 10,      // leave "standing" once the angle drops this far below extendedAngle
  hysteresis: 10,      // must rise this far above flexedAngle before the "rising" phase starts
  minVisibility: 0.5, cooldownMs: 400, minCycleSec: 1.0, lostFrameLimit: 15, smoothing: 0.5,
  tracked: [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE, LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
  stateNames: { waiting: "Waiting", up: "Standing", down: "Lowering", bottom: "Bottom", rising: "Rising" },
  cues: {
    start: "Stand straight", ready: "Ready. Start your squat", lower: "Go lower", depth: "Squat depth achieved",
    rise: "Return to standing", counted: "Valid squat counted", half: "Half squat detected. Not counted",
    fast: "Too fast. Slow down. Not counted",
  },
};

export const createSquatAnalyzer = (overrides = {}) => new RepAnalyzer({ ...SQUAT_CONFIG, ...overrides });
