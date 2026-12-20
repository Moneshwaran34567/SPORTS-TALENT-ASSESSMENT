// Short Run (High-Knee Sprint): tracks alternating left/right knee drives in front of the camera.
// Implements the same interface as RepAnalyzer.
import { calculateAngle, toPixel } from "./angleCalculator.js";
import { LM } from "./repAnalyzer.js";

export const RUN_CONFIG = {
  id: "run",
  label: "Short Run",
  joints: {
    left: [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE],
    right: [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
  },
  extendedAngle: 155,  // stance leg extended
  flexedAngle: 105,    // high-knee drive target
  attemptAngle: 130,   // partial knee lift counts as incomplete
  startDelta: 10,
  hysteresis: 8,
  minVisibility: 0.5,
  cooldownMs: 60,
  minCycleSec: 0.25,
  lostFrameLimit: 15,
  smoothing: 0.5,
  stateNames: { waiting: "Waiting", up: "Stance", down: "Driving", bottom: "High knee", rising: "Foot strike" },
  cues: {
    start: "Stand tall facing the camera",
    ready: "Ready. Sprint with high knees",
    drive: "Drive knee higher",
    high: "Good knee drive!",
    strike: "Switch legs!",
    counted: "Valid stride counted",
    half: "Drive knee higher. Not counted",
    fast: "Too fast. Full stride needed",
  },
};

export class RunAnalyzer {
  constructor(config = RUN_CONFIG) {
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
    this.minAngle = 180;
    this.lockUntil = 0;
    this.feedback = "Position yourself in the frame";
    this.formStatus = "Waiting";
    this.eventId = 0;
    this.lastEvent = null;
  }

  _measureSide(lms, w, h, side) {
    const idx = this.cfg.joints[side];
    let vis = 1;
    for (const i of idx) {
      const p = lms[i];
      if (!p) return null;
      vis = Math.min(vis, p.visibility ?? 0);
      if (p.x < -0.02 || p.x > 1.02 || p.y < -0.02 || p.y > 1.02) return null;
    }
    if (vis < this.cfg.minVisibility) return null;
    const [A, B, C] = idx.map((i) => toPixel(lms[i], w, h));
    const angle = calculateAngle(A, B, C);
    return angle == null ? null : { side, angle, vis };
  }

  _measureBoth(lms, w, h) {
    if (!lms) return null;
    const left = this._measureSide(lms, w, h, "left");
    const right = this._measureSide(lms, w, h, "right");
    if (!left && !right) return null;
    return { left, right };
  }

  peek(lms, w, h) {
    const b = this._measureBoth(lms, w, h);
    if (!b) return { visible: false, angle: null };
    const pick = b.left && b.right ? (b.left.angle <= b.right.angle ? b.left : b.right) : (b.left || b.right);
    return { visible: true, angle: Math.round(pick.angle) };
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
    const both = this._measureBoth(lms, w, h);
    if (!both) return this._lost(lms ? "Full body not visible" : "Body not detected");
    this.lostFrames = 0;
    this.visible = true;

    const c = this.cfg;
    const cue = c.cues;

    // Pick which leg to track: while in a stride, stay on the active leg if visible; otherwise pick the more flexed leg.
    let active = null;
    if (this.phase !== "waiting" && this.phase !== "up" && this.side && both[this.side]) {
      active = both[this.side];
    } else {
      active = both.left && both.right
        ? (both.left.angle <= both.right.angle ? both.left : both.right)
        : (both.left || both.right);
      if (active.side !== this.side) {
        this.side = active.side;
        this.smoothed = null;
      }
    }

    this.smoothed = this.smoothed == null
      ? active.angle
      : c.smoothing * active.angle + (1 - c.smoothing) * this.smoothed;
    const angle = this.smoothed;

    switch (this.phase) {
      case "waiting":
        if (angle >= c.extendedAngle) {
          this.phase = "up";
          this.feedback = cue.ready;
          this.formStatus = "Ready";
        } else {
          this.feedback = cue.start;
        }
        break;

      case "up":
        if (now < this.lockUntil) break;
        if (angle < c.extendedAngle - c.startDelta) {
          this.phase = "down";
          this.cycleStart = now;
          this.minAngle = angle;
          this.feedback = cue.drive;
          this.formStatus = "In progress";
        } else if (this.formStatus !== "Valid rep" && this.formStatus !== "Incomplete") {
          this.feedback = cue.ready;
        }
        break;

      case "down":
        this.minAngle = Math.min(this.minAngle, angle);
        if (angle <= c.flexedAngle) {
          this.phase = "bottom";
          this.feedback = cue.high;
          this.formStatus = "High knee";
        } else if (angle >= c.extendedAngle) {
          if (this.minAngle <= c.attemptAngle) {
            this.invalid++;
            this._event("half", cue.half, "Incomplete", now);
          } else {
            this.phase = "up";
          }
        } else {
          this.feedback = cue.drive;
        }
        break;

      case "bottom":
        this.minAngle = Math.min(this.minAngle, angle);
        if (angle > c.flexedAngle + c.hysteresis) {
          this.phase = "rising";
          this.feedback = cue.strike;
        }
        break;

      case "rising":
        if (angle <= c.flexedAngle) {
          this.phase = "bottom";
          this.feedback = cue.high;
        } else if (angle >= c.extendedAngle) {
          const seconds = (now - this.cycleStart) / 1000;
          if (seconds < c.minCycleSec) {
            this.invalid++;
            this._event("fast", cue.fast, "Incomplete", now);
          } else {
            this.valid++;
            this.reps.push({ depth: +this.minAngle.toFixed(1), duration: +seconds.toFixed(2) });
            this._event("valid", cue.counted, "Valid rep", now);
          }
        } else {
          this.feedback = cue.strike;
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

export const createRunAnalyzer = (overrides = {}) => new RunAnalyzer({ ...RUN_CONFIG, ...overrides });
