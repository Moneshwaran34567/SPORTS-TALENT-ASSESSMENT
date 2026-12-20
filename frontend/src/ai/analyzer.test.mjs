// Run: npm run test:ai   (simulates pose data, no camera needed)
import assert from "node:assert/strict";
import { calculateAngle } from "./angleCalculator.js";
import { createSquatAnalyzer } from "./squatAnalyzer.js";
import { createJumpAnalyzer } from "./jumpAnalyzer.js";
import { createRunAnalyzer } from "./runAnalyzer.js";

const W = 1000, H = 1000;
function frame(kneeAngle, vis = 0.95) {
  const t = (kneeAngle * Math.PI) / 180, L = 0.2, knee = { x: 0.5, y: 0.6 };
  const lms = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: vis }));
  for (const [h, k, a] of [[23, 25, 27], [24, 26, 28]]) {
    lms[k] = { ...knee, visibility: vis };
    lms[h] = { x: knee.x, y: knee.y - L, visibility: vis };            // hip straight above knee
    lms[a] = { x: knee.x + L * Math.sin(t), y: knee.y - L * Math.cos(t), visibility: vis };
  }
  return lms;
}
// Plays a list of [targetAngle, seconds] segments at 30 fps; returns the final snapshot.
function play(an, segs, start = 170, t0 = 0) {
  let now = t0, cur = start, snap;
  for (const [target, secs] of segs) {
    const n = Math.max(1, Math.round(secs * 30));
    for (let i = 1; i <= n; i++) { snap = an.update(frame(cur + ((target - cur) * i) / n), W, H, (now += 1000 / 30)); }
    cur = target;
  }
  return snap;
}

assert.ok(Math.abs(calculateAngle({ x: 0, y: -1 }, { x: 0, y: 0 }, { x: 1, y: 0 }) - 90) < 1e-9);
assert.equal(calculateAngle({ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 2 }), null); // zero-length vector
assert.equal(calculateAngle({ x: NaN, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }), null);

let an = createSquatAnalyzer(), s;
s = play(an, [[170, 0.5], [80, 1.5], [80, 0.3], [170, 1.5], [170, 0.7]]);
assert.equal(s.valid, 1, "full squat counts"); assert.equal(s.invalid, 0);

an = createSquatAnalyzer();
s = play(an, [[170, 0.5], [115, 1.2], [170, 1.2], [170, 0.7]]);
assert.equal(s.valid, 0, "half squat is not counted"); assert.equal(s.invalid, 1, "half squat is an invalid attempt");
assert.equal(s.lastEvent.type, "half");

an = createSquatAnalyzer();
s = play(an, [[170, 0.5], [80, 0.25], [170, 0.25], [170, 0.7]]);
assert.equal(s.valid, 0, "very fast squat is not valid"); assert.equal(s.invalid, 1);

an = createSquatAnalyzer();
s = play(an, [[170, 0.5], [80, 1.2], [140, 1.0], [140, 1.0], [80, 1.0], [170, 1.5], [170, 0.7]]);
assert.equal(s.valid, 1, "bobbing without standing counts once, after the final stand"); assert.equal(s.invalid, 0);

an = createSquatAnalyzer();
s = play(an, [[170, 0.5], [160, 0.5], [145, 0.5], [170, 0.5], [170, 0.7]]);
assert.equal(s.total, 0, "small wobble is ignored");

an = createSquatAnalyzer();
for (let i = 0; i < 60; i++) s = an.update(frame(80, 0.1), W, H, i * 33); // low visibility
assert.equal(s.valid + s.invalid, 0, "nothing counted when landmarks are not visible");
assert.equal(s.visible, false); assert.equal(s.feedback, "Full body not visible");

an = createSquatAnalyzer();
play(an, [[170, 0.5], [100, 0.8]]);
for (let i = 0; i < 40; i++) s = an.update(null, W, H, 5000 + i * 33); // person leaves the frame mid-squat
assert.equal(s.phase, "waiting"); assert.equal(s.total, 0, "tracking lost mid-rep counts nothing");

an = createSquatAnalyzer();
s = play(an, [[170, 0.5], [80, 1.5], [170, 1.5], [170, 0.7], [80, 1.5], [170, 1.5], [170, 0.7], [115, 1.2], [170, 1.2], [170, 0.5]]);
assert.equal(s.valid, 2); assert.equal(s.invalid, 1);

// --- Jump analyzer tests ---
function jumpFrame(kneeAngle, lift = 0, vis = 0.95) {
  const lms = frame(kneeAngle, vis);
  // Shift shoulder, hip, knee, ankle vertically by lift (smaller y = higher in frame)
  for (const idx of [11, 12, 23, 24, 25, 26, 27, 28]) {
    lms[idx] = { ...lms[idx], y: lms[idx].y - lift };
  }
  lms[11] = { x: 0.5, y: 0.2 - lift, visibility: vis };
  lms[12] = { x: 0.5, y: 0.2 - lift, visibility: vis };
  return lms;
}

function playJump(anJ, segs, startA = 170, startL = 0) {
  let now = 0, curA = startA, curL = startL, snap;
  for (const [targetA, targetL, secs] of segs) {
    const n = Math.max(1, Math.round(secs * 30));
    for (let i = 1; i <= n; i++) {
      const a = curA + ((targetA - curA) * i) / n;
      const l = curL + ((targetL - curL) * i) / n;
      snap = anJ.update(jumpFrame(a, l), W, H, (now += 1000 / 30));
    }
    curA = targetA; curL = targetL;
  }
  return snap;
}

let jAn = createJumpAnalyzer();
s = playJump(jAn, [[170, 0, 0.4], [115, -0.04, 0.3], [170, 0.14, 0.25], [135, 0, 0.2], [170, 0, 0.2]]);
assert.equal(s.valid, 1, "full jump counts"); assert.equal(s.invalid, 0);

jAn = createJumpAnalyzer();
s = playJump(jAn, [[170, 0, 0.4], [115, -0.04, 0.3], [170, 0, 0.3], [170, 0, 0.2]]);
assert.equal(s.valid, 0, "crouch without jumping is not valid"); assert.equal(s.invalid, 1);
assert.equal(s.lastEvent.type, "half");

// --- Run analyzer tests ---
function runFrame(leftAngle, rightAngle, vis = 0.95) {
  const lms = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: vis }));
  const L = 0.2, knee = { x: 0.5, y: 0.6 };
  for (const [ang, h, k, a] of [[leftAngle, 23, 25, 27], [rightAngle, 24, 26, 28]]) {
    const t = (ang * Math.PI) / 180;
    lms[k] = { ...knee, visibility: vis };
    lms[h] = { x: knee.x, y: knee.y - L, visibility: vis };
    lms[a] = { x: knee.x + L * Math.sin(t), y: knee.y - L * Math.cos(t), visibility: vis };
  }
  return lms;
}

function playRun(anR, segs, startL = 170, startR = 170) {
  let now = 0, curL = startL, curR = startR, snap;
  for (const [tL, tR, secs] of segs) {
    const n = Math.max(1, Math.round(secs * 30));
    for (let i = 1; i <= n; i++) {
      const l = curL + ((tL - curL) * i) / n;
      const r = curR + ((tR - curR) * i) / n;
      snap = anR.update(runFrame(l, r), W, H, (now += 1000 / 30));
    }
    curL = tL; curR = tR;
  }
  return snap;
}

let rAn = createRunAnalyzer();
s = playRun(rAn, [[170, 170, 0.3], [90, 170, 0.25], [170, 170, 0.25], [170, 170, 0.1], [170, 95, 0.25], [170, 170, 0.25]]);
assert.equal(s.valid, 2, "alternating high knees count"); assert.equal(s.invalid, 0);

rAn = createRunAnalyzer();
s = playRun(rAn, [[170, 170, 0.3], [120, 170, 0.25], [170, 170, 0.25]]);
assert.equal(s.valid, 0, "partial knee lift is incomplete"); assert.equal(s.invalid, 1);
assert.equal(s.lastEvent.type, "half");

console.log("All analyzer tests passed (squat, jump, run).");
