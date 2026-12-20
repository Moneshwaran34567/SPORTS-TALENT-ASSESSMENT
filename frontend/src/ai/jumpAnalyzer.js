// Vertical Jump: combines knee-angle countermovement with scale-invariant vertical lift
// (hip & ankle rise relative to standing body height). Implements the same interface as RepAnalyzer.
import { calculateAngle, toPixel } from "./angleCalculator.js";
import { LM } from "./repAnalyzer.js";

export const JUMP_CONFIG = {
  id: "jump",
  label: "Vertical Jump",
  joints: {
    left: [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE],
    right: [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
  },
  extendedAngle: 160,
  flexedAngle: 115,
  attemptAngle: 135,
  minLiftRatio: 0.055,  // minimum upward displacement as a fraction of body height to count as airborne
  landLiftRatio: 0.025, // return within 2.5% of baseline to register landing
  minVisibility: 0.5,
  cooldownMs: 400,
  minCycleSec: 0.6,
  lostFrameLimit: 15,
  smoothing: 0.5,
  stateNames: { waiting: "Waiting", up: "Standing", down: "Loading", bottom: "Airborne", rising: "Landing" },
  cues: {
    start: "Stand straight in full view",
    ready: "Ready. Bend knees and jump",
    load: "Explode upward!",
    air: "Airborne!",
    land: "Stick the landing",
    counted: "Valid jump counted",
    half: "Jump higher — leave the ground",
    fast: "Too fast. Control your landing",
  },
};

export class JumpAnalyzer {
  constructor(config = JUMP_CONFIG) {
    this.cfg = { ...config };
    this.reset();
  }

  reset() {
    this.phase = "waiting";
    this.valid = 0;
    this.invalid = 0;
    this.reps = [];
    this.smoothed = null;
    this.side = null;
    this.visible = false;
    this.lostFrames = 0;
    this.cycleStart = 0;
    this.minKnee = 180;
    this.maxLift = 0;
    this.lockUntil = 0;
    this.baseAnkleY = null;
    this.baseHipY = null;
    this.baseHeight = null;
    this.feedback = "Position yourself in the frame";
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
      if (inFrame && vis >= this.cfg.minVisibility && (!best || vis > best.vis)) {
        best = { side, idx, vis };
      }
    }
    return best;
  }

  _measure(lms, w, h) {
    if (!lms) return null;
    const s = this._pickSide(lms);
    if (!s) return null;
    const [A, B, C] = s.idx.map((i) => toPixel(lms[i], w, h));
    const angle = calculateAngle(A, B, C);
    if (angle == null) return null;

    const hip = lms[s.idx[0]];
    const ankle = lms[s.idx[2]];
    const shIdx = s.side === "left" ? LM.LEFT_SHOULDER : LM.RIGHT_SHOULDER;
    const shoulder = lms[shIdx];
    const bodyHeight = shoulder && (shoulder.visibility ?? 0) >= 0.3
      ? Math.max(0.25, ankle.y - shoulder.y)
      : Math.max(0.25, (ankle.y - hip.y) * 2);

    return { angle, side: s.side, ankleY: ankle.y, hipY: hip.y, bodyHeight };
  }

  peek(lms, w, h) {
    const m = this._measure(lms, w, h);
    return { visible: !!m, angle: m ? Math.round(m.angle) : null };
  }

  _lost(message) {
    this.visible = false;
    this.feedback = message;
    if (++this.lostFrames > this.cfg.lostFrameLimit) {
      if (this.phase !== "waiting") {
        this.lastEvent = { type: "lost" };
        this.eventId++;
      }
      this.phase = "waiting";
      this.smoothed = null;
      this.formStatus = "Tracking lost";
    }
    return this.snapshot();
  }

  _event(type, message, status, now) {
    this.lastEvent = { type };
    this.eventId++;
    this.feedback = message;
    this.formStatus = status;
    this.lockUntil = now + this.cfg.cooldownMs;
    this.phase = "up";
  }

  update(lms, w, h, now) {
    const m = this._measure(lms, w, h);
    if (!m) return this._lost(lms ? "Full body not visible" : "Body not detected");
    this.lostFrames = 0;
    this.visible = true;
    if (m.side !== this.side) {
      this.side = m.side;
      this.smoothed = null;
    }
    this.smoothed = this.smoothed == null
      ? m.angle
      : this.cfg.smoothing * m.angle + (1 - this.cfg.smoothing) * this.smoothed;

    const c = this.cfg;
    const cue = c.cues;
    const angle = this.smoothed;

    if (this.baseAnkleY == null) {
      this.baseAnkleY = m.ankleY;
      this.baseHipY = m.hipY;
      this.baseHeight = m.bodyHeight;
    }

    const liftRatio = ((this.baseAnkleY - m.ankleY) * 0.6 + (this.baseHipY - m.hipY) * 0.4) / this.baseHeight;

    switch (this.phase) {
      case "waiting":
        if (angle >= c.extendedAngle) {
          this.baseAnkleY = m.ankleY;
          this.baseHipY = m.hipY;
          this.baseHeight = m.bodyHeight;
          this.phase = "up";
          this.feedback = cue.ready;
          this.formStatus = "Ready";
        } else {
          this.feedback = cue.start;
        }
        break;

      case "up":
        if (angle >= c.extendedAngle && Math.abs(liftRatio) < 0.03) {
          // Gently adapt baseline while standing still
          this.baseAnkleY = 0.05 * m.ankleY + 0.95 * this.baseAnkleY;
          this.baseHipY = 0.05 * m.hipY + 0.95 * this.baseHipY;
          this.baseHeight = 0.05 * m.bodyHeight + 0.95 * this.baseHeight;
        }
        if (now < this.lockUntil) break;
        if (angle < c.extendedAngle - 10) {
          this.phase = "down";
          this.cycleStart = now;
          this.minKnee = angle;
          this.maxLift = Math.max(0, liftRatio);
          this.feedback = cue.load;
          this.formStatus = "Loading";
        } else if (liftRatio >= c.minLiftRatio) {
          this.phase = "bottom";
          this.cycleStart = now;
          this.minKnee = angle;
          this.maxLift = liftRatio;
          this.feedback = cue.air;
          this.formStatus = "Airborne";
        } else if (this.formStatus !== "Valid rep" && this.formStatus !== "Incomplete") {
          this.feedback = cue.ready;
        }
        break;

      case "down":
        this.minKnee = Math.min(this.minKnee, angle);
        this.maxLift = Math.max(this.maxLift, liftRatio);
        if (liftRatio >= c.minLiftRatio) {
          this.phase = "bottom";
          this.feedback = cue.air;
          this.formStatus = "Airborne";
        } else if (angle >= c.extendedAngle && now - this.cycleStart > 250) {
          if (this.minKnee <= c.attemptAngle) {
            this.invalid++;
            this._event("half", cue.half, "Incomplete", now);
          } else {
            this.phase = "up";
          }
        }
        break;

      case "bottom":
        this.maxLift = Math.max(this.maxLift, liftRatio);
        if (liftRatio < c.landLiftRatio) {
          this.phase = "rising";
          this.feedback = cue.land;
          this.formStatus = "Landing";
        }
        break;

      case "rising":
        if (liftRatio >= c.minLiftRatio) {
          this.phase = "bottom";
          this.maxLift = Math.max(this.maxLift, liftRatio);
        } else if (angle >= c.extendedAngle - 10) {
          const seconds = (now - this.cycleStart) / 1000;
          if (seconds < c.minCycleSec) {
            this.invalid++;
            this._event("fast", cue.fast, "Incomplete", now);
          } else {
            const liftPct = this.maxLift * 100;
            const depth = Math.max(20, Math.min(180, +(105 - liftPct * 1.5).toFixed(1)));
            this.valid++;
            this.reps.push({ depth, duration: +seconds.toFixed(2) });
            this._event("valid", cue.counted, "Valid rep", now);
          }
        }
        break;

      default:
        break;
    }

    return this.snapshot();
  }

  snapshot() {
    const names = this.cfg.stateNames;
    return {
      phase: this.phase,
      stateName: names[this.phase] ?? this.phase,
      angle: this.smoothed == null ? null : Math.round(this.smoothed),
      valid: this.valid,
      invalid: this.invalid,
      total: this.valid + this.invalid,
      feedback: this.feedback,
      formStatus: this.formStatus,
      visible: this.visible,
      side: this.side,
      eventId: this.eventId,
      lastEvent: this.lastEvent,
      reps: this.reps.slice(),
    };
  }
}

export const createJumpAnalyzer = (overrides = {}) => new JumpAnalyzer({ ...JUMP_CONFIG, ...overrides });
