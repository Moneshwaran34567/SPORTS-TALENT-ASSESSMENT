// Camera-based Hold & Alignment Analyzer for Plank (shoulder-hip-ankle) and Balance (hip-knee-ankle).
// Tracks valid hold duration (seconds) and alignment stability percentage.
import { calculateAngle, toPixel } from "./angleCalculator.js";
import { LM } from "./repAnalyzer.js";

export const PLANK_CONFIG = {
  id: "plank",
  label: "Plank",
  joints: {
    left: [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_ANKLE],
    right: [LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_ANKLE],
  },
  extendedAngle: 175,
  flexedAngle: 155, // minimum straight-body alignment angle
  minVisibility: 0.45,
  lostFrameLimit: 15,
  smoothing: 0.4,
  stateNames: { waiting: "Waiting", holding: "Holding Plank", off: "Adjust Form" },
  cues: {
    start: "Get into forearm plank from the side",
    good: "Great alignment! Keep holding",
    adjust: "Keep hips level with shoulders and ankles",
  },
};

export const BALANCE_CONFIG = {
  id: "balance",
  label: "Balance",
  joints: {
    left: [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE],
    right: [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
  },
  extendedAngle: 175,
  flexedAngle: 150, // standing leg stability angle
  minVisibility: 0.45,
  lostFrameLimit: 15,
  smoothing: 0.4,
  stateNames: { waiting: "Waiting", holding: "Balanced Hold", off: "Stabilize" },
  cues: {
    start: "Stand tall on one leg facing the camera",
    good: "Steady balance! Keep holding",
    adjust: "Keep standing leg steady and upright",
  },
};

export class HoldAnalyzer {
  constructor(config) {
    this.cfg = { ...config };
    this.reset();
  }

  reset() {
    this.phase = "waiting";
    this.smoothed = null;
    this.side = null;
    this.visible = false;
    this.lostFrames = 0;
    this.holdMs = 0;
    this.totalFrames = 0;
    this.goodFrames = 0;
    this.lastNow = null;
    this.feedback = this.cfg.cues.start;
    this.formStatus = "Waiting";
    this.eventId = 0;
    this.lastEvent = null;
  }

  _pickSide(lms) {
    let best = null;
    for (const side of ["left", "right"]) {
      const idx = this.cfg.joints[side];
      let vis = 1;
      let inFrame = true;
      for (const i of idx) {
        const p = lms[i];
        if (!p) { vis = 0; break; }
        vis = Math.min(vis, p.visibility ?? 0);
        if (p.x < -0.02 || p.x > 1.02 || p.y < -0.02 || p.y > 1.02) inFrame = false;
      }
      if (inFrame && vis >= this.cfg.minVisibility && (!best || vis > best.vis)) best = { side, idx, vis };
    }
    return best;
  }

  _measure(lms, w, h) {
    if (!lms) return null;
    const s = this._pickSide(lms);
    if (!s) return null;
    const [A, B, C] = s.idx.map((i) => toPixel(lms[i], w, h));
    const angle = calculateAngle(A, B, C);
    return angle == null ? null : { angle, side: s.side };
  }

  peek(lms, w, h) {
    const m = this._measure(lms, w, h);
    return { visible: !!m, angle: m ? Math.round(m.angle) : null };
  }

  update(lms, w, h, now) {
    const m = this._measure(lms, w, h);
    const dt = this.lastNow ? Math.min(200, Math.max(0, now - this.lastNow)) : 0;
    this.lastNow = now;

    if (!m) {
      this.visible = false;
      this.feedback = lms ? "Full body not visible" : "Body not detected";
      if (++this.lostFrames > this.cfg.lostFrameLimit) {
        this.phase = "waiting";
        this.formStatus = "Tracking lost";
      }
      return this.snapshot();
    }

    this.lostFrames = 0;
    this.visible = true;
    if (m.side !== this.side) { this.side = m.side; this.smoothed = null; }
    this.smoothed = this.smoothed == null ? m.angle : this.cfg.smoothing * m.angle + (1 - this.cfg.smoothing) * this.smoothed;

    this.totalFrames++;
    if (this.smoothed >= this.cfg.flexedAngle) {
      this.phase = "holding";
      this.goodFrames++;
      this.holdMs += dt;
      this.feedback = this.cfg.cues.good;
      this.formStatus = "Aligned";
    } else {
      this.phase = "off";
      this.feedback = this.cfg.cues.adjust;
      this.formStatus = "Adjust form";
    }
    return this.snapshot();
  }

  snapshot() {
    const holdSec = Math.round(this.holdMs / 1000);
    const stability = this.totalFrames ? Math.round((100 * this.goodFrames) / this.totalFrames) : 0;
    return {
      phase: this.phase,
      stateName: this.cfg.stateNames[this.phase] ?? this.phase,
      angle: this.smoothed == null ? null : Math.round(this.smoothed),
      valid: holdSec,
      invalid: Math.max(0, 100 - stability),
      total: holdSec,
      holdSeconds: +(this.holdMs / 1000).toFixed(1),
      stabilityScore: stability,
      feedback: this.feedback,
      formStatus: this.formStatus,
      visible: this.visible,
      side: this.side,
      eventId: this.eventId,
      lastEvent: this.lastEvent,
      reps: [],
    };
  }
}

export const createPlankAnalyzer = (overrides = {}) => new HoldAnalyzer({ ...PLANK_CONFIG, ...overrides });
export const createBalanceAnalyzer = (overrides = {}) => new HoldAnalyzer({ ...BALANCE_CONFIG, ...overrides });
