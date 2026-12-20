// Push-up: elbow angle = shoulder - elbow - wrist, filmed from the SIDE or 3/4 view.
import { LM, RepAnalyzer } from "./repAnalyzer.js";

export const PUSHUP_CONFIG = {
  id: "pushup",
  label: "Push-up",
  joints: {
    left: [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST],
    right: [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST],
  },
  extendedAngle: 155,
  flexedAngle: 95,
  attemptAngle: 125,
  startDelta: 10,
  hysteresis: 8,
  minVisibility: 0.5,
  cooldownMs: 350,
  minCycleSec: 0.7,
  lostFrameLimit: 15,
  smoothing: 0.5,
  stateNames: { waiting: "Waiting", up: "Plank Ready", down: "Lowering", bottom: "Bottom", rising: "Pushing up" },
  cues: {
    start: "Get into push-up plank position",
    ready: "Ready. Lower your chest",
    lower: "Go lower",
    depth: "Good depth!",
    rise: "Push back up",
    counted: "Valid push-up counted",
    half: "Half push-up. Not counted",
    fast: "Too fast. Control the rep",
  },
};

export const createPushupAnalyzer = (overrides = {}) => new RepAnalyzer({ ...PUSHUP_CONFIG, ...overrides });
