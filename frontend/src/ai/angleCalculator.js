// Joint-angle maths. All inputs are points {x, y} in PIXELS (not 0-1 values),
// otherwise a non-square video would distort the angle.

export function toPixel(lm, width, height) {
  return { x: lm.x * width, y: lm.y * height, v: lm.visibility ?? 0 };
}

/** Angle at B (degrees) formed by A-B-C:  cos(theta) = ((A-B).(C-B)) / (|A-B| |C-B|).
 *  Returns null for invalid points or zero-length vectors. */
export function calculateAngle(a, b, c) {
  for (const p of [a, b, c]) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  }
  const abx = a.x - b.x, aby = a.y - b.y;
  const cbx = c.x - b.x, cby = c.y - b.y;
  const magAB = Math.hypot(abx, aby), magCB = Math.hypot(cbx, cby);
  if (magAB < 1e-6 || magCB < 1e-6) return null;
  const cos = (abx * cbx + aby * cby) / (magAB * magCB);
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI; // clamp guards rounding errors
}
