// Generic repetition state machine used by every exercise (squat, sit-up, ...).
// An exercise is described by three joints and angle thresholds (see squatAnalyzer.js).
//
// Phases:  waiting -> up -> down -> bottom -> rising -> (valid rep) -> up
//   waiting : no usable body yet / tracking was lost
//   up      : extended start position (e.g. standing, knee angle > 160)
//   down    : moving toward the target depth
//   bottom  : target depth reached (e.g. knee angle <= 90)
//   rising  : coming back; the rep is counted ONLY when the start position is reached again
// A dip that returns to the start without reaching depth is an INVALID attempt (half rep).
// Reps faster than minCycleSec are INVALID too, so speed is never rewarded over form.
import { calculateAngle, toPixel } from "./angleCalculator.js";

export const LM = {
  LEFT_SHOULDER: 11, RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13, RIGHT_ELBOW: 14,
  LEFT_WRIST: 15, RIGHT_WRIST: 16,
  LEFT_HIP: 23, RIGHT_HIP: 24,
  LEFT_KNEE: 25, RIGHT_KNEE: 26,
  LEFT_ANKLE: 27, RIGHT_ANKLE: 28,
};

export class RepAnalyzer {
  constructor(config) {
    this.cfg = { ...config };
    this.reset();
  }

  setConfig(partial) { this.cfg = { ...this.cfg, ...partial }; }

  reset() {
    this.phase = "waiting";
    this.valid = 0; this.invalid = 0; this.reps = [];
    this.smoothed = null; this.side = null; this.visible = false;
    this.lostFrames = 0; this.cycleStart = 0; this.minAngle = 180; this.lockUntil = 0;
    this.feedback = "Position yourself in the frame"; this.formStatus = "Waiting";
    this.eventId = 0; this.lastEvent = null;
  }

  // Choose the side (left/right) whose three joints are most visible and inside the frame.
  _pickSide(lms) {
    let best = null;
    for (const side of ["left", "right"]) {
      const idx = this.cfg.joints[side];
      let vis = 1, inFrame = true;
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

  /** Check the body without changing any counters (used before the test starts). */
  peek(lms, w, h) {
    const m = this._measure(lms, w, h);
    return { visible: !!m, angle: m ? Math.round(m.angle) : null };
  }

  _lost(message) {
    this.visible = false;
    this.feedback = message;
    if (++this.lostFrames > this.cfg.lostFrameLimit) {
      // Tracking lost for too long: abandon the movement in progress. It is NOT counted either way.
      if (this.phase !== "waiting") this.lastEvent = { type: "lost" }, this.eventId++;
      this.phase = "waiting"; this.smoothed = null; this.formStatus = "Tracking lost";
    }
    return this.snapshot();
  }

  update(lms, w, h, now) {
    const m = this._measure(lms, w, h);
    if (!m) return this._lost(lms ? "Full body not visible" : "Body not detected");
    this.lostFrames = 0; this.visible = true;
    if (m.side !== this.side) { this.side = m.side; this.smoothed = null; } // avoid angle jumps when the side switches
    this.smoothed = this.smoothed == null ? m.angle : this.cfg.smoothing * m.angle + (1 - this.cfg.smoothing) * this.smoothed;
    this._step(this.smoothed, now);
    return this.snapshot();
  }

  _event(type, message, status) {
    this.lastEvent = { type }; this.eventId++;
    this.feedback = message; this.formStatus = status;
    this.lockUntil = this._now + this.cfg.cooldownMs; // short lock against camera-noise double counts
    this.phase = "up";
  }

  _step(angle, now) {
    const c = this.cfg, cue = c.cues;
    this._now = now;
    switch (this.phase) {
      case "waiting":
        if (angle >= c.extendedAngle) { this.phase = "up"; this.feedback = cue.ready; this.formStatus = "Ready"; }
        else this.feedback = cue.start;
        break;
      case "up":
        if (now < this.lockUntil) break;
        if (angle < c.extendedAngle - c.startDelta) {
          this.phase = "down"; this.cycleStart = now; this.minAngle = angle; this.feedback = cue.lower; this.formStatus = "In progress";
        } else if (this.formStatus !== "Valid rep" && this.formStatus !== "Incomplete") this.feedback = cue.ready;
        break;
      case "down":
        this.minAngle = Math.min(this.minAngle, angle);
        if (angle <= c.flexedAngle) {
          this.phase = "bottom"; this.feedback = cue.depth; this.formStatus = "Good depth";
        } else if (angle >= c.extendedAngle) {
          if (this.minAngle <= c.attemptAngle) { this.invalid++; this._event("half", cue.half, "Incomplete"); }
          else this.phase = "up"; // tiny wobble, not an attempt
        } else this.feedback = cue.lower;
        break;
      case "bottom":
        this.minAngle = Math.min(this.minAngle, angle);
        if (angle > c.flexedAngle + c.hysteresis) { this.phase = "rising"; this.feedback = cue.rise; }
        break;
      case "rising":
        if (angle <= c.flexedAngle) { this.phase = "bottom"; this.feedback = cue.depth; }
        else if (angle >= c.extendedAngle) {
          const seconds = (now - this.cycleStart) / 1000;
          if (seconds < c.minCycleSec) { this.invalid++; this._event("fast", cue.fast, "Incomplete"); }
          else {
            this.valid++; this.reps.push({ depth: +this.minAngle.toFixed(1), duration: +seconds.toFixed(2) });
            this._event("valid", cue.counted, "Valid rep");
          }
        } else this.feedback = cue.rise;
        break;
      default: break;
    }
  }

  snapshot() {
    const names = this.cfg.stateNames;
    return {
      phase: this.phase, stateName: names[this.phase] ?? this.phase,
      angle: this.smoothed == null ? null : Math.round(this.smoothed),
      valid: this.valid, invalid: this.invalid, total: this.valid + this.invalid,
      feedback: this.feedback, formStatus: this.formStatus, visible: this.visible,
      side: this.side, eventId: this.eventId, lastEvent: this.lastEvent, reps: this.reps.slice(),
    };
  }
}
