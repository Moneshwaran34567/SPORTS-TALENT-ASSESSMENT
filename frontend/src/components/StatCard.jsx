import { useEffect, useState } from "react";

export default function StatCard({ label, value, hint, icon: Icon }) {
  const isNum = typeof value === "number" && Number.isFinite(value);
  const [display, setDisplay] = useState(isNum ? 0 : value);

  useEffect(() => {
    if (!isNum) { setDisplay(value); return undefined; }
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced) { setDisplay(value); return undefined; }
    let raf;
    const start = performance.now();
    const duration = 450;
    const decimals = Number.isInteger(value) ? 0 : 1;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const cur = value * eased;
      setDisplay(decimals ? +cur.toFixed(1) : Math.round(cur));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, isNum]);

  return (
    <div className="card stat interactive">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {Icon && <Icon size={18} color="#3B82F6" />}
      </div>
      <div className="stat-value">{display ?? "–"}</div>
      {hint && <div className="muted small">{hint}</div>}
    </div>
  );
}
