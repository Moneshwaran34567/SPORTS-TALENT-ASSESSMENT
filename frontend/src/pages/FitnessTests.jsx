import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Camera, CheckCircle2, Clock, Compass, Ruler } from "lucide-react";
import { EXERCISES } from "../ai/exercises.js";
import api, { errMsg } from "../services/api.js";

const IMAGES = {
  squat: "/images/test-squat.jpg",
  situp: "/images/test-situp.jpg",
  jump: "/images/test-jump.jpg",
  run: "/images/test-run.jpg",
  pushup: "/images/test-squat.jpg",
  plank: "/images/test-situp.jpg",
  balance: "/images/test-jump.jpg",
  flexibility: "/images/test-situp.jpg",
  agility: "/images/test-run.jpg",
  cardio: "/images/hero-athlete.jpg",
};

export default function FitnessTests() {
  const [cat, setCat] = useState("All");
  const [sport, setSport] = useState(null);
  const [allowedIds, setAllowedIds] = useState(null);
  const [completedMap, setCompletedMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/assessments/recommended"), api.get("/analysis")])
      .then(([rec, an]) => {
        setSport(rec.data.selected_sport);
        setAllowedIds(rec.data.assessments || []);
        const map = {};
        (an.data.assessment_breakdown || []).forEach((item) => {
          if (item.completed) map[item.exercise_type] = item.best_score;
        });
        setCompletedMap(map);
      })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="center-note"><div className="spinner" /><p className="mt-sm">Loading sport-specific assessments…</p></div>;
  }

  if (error) {
    return <div className="container section"><div className="alert error">{error}</div></div>;
  }

  if (!sport) {
    return (
      <div className="container section stack">
        <h1>Fitness Tests</h1>
        <div className="card center" style={{ padding: "2.5rem" }}>
          <Compass size={40} color="#B7F34A" style={{ margin: "0 auto .75rem" }} />
          <h2>Select Your Sport First</h2>
          <p className="muted narrow" style={{ marginInline: "auto" }}>
            SPORTIQ AI displays only the fitness assessments relevant to your chosen sport. Select your interested sport to load your personalized test suite.
          </p>
          <Link className="btn btn-accent btn-lg mt-md" to="/sports">
            Select Your Sport <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    );
  }

  const sportExercises = allowedIds.map((id) => EXERCISES[id]).filter(Boolean);
  if (sportExercises.length === 0) {
    return (
      <div className="container section stack">
        <h1>{sport.name} Assessments</h1>
        <div className="alert info">No assessments are currently available for {sport.name}. <Link to="/sports">Change sport</Link></div>
      </div>
    );
  }

  const categories = ["All", ...new Set(sportExercises.map((ex) => ex.category))];
  const completedCount = sportExercises.filter((ex) => completedMap[ex.id] != null).length;
  const nextPending = sportExercises.find((ex) => completedMap[ex.id] == null);
  const list = sportExercises.filter((ex) => cat === "All" || ex.category === cat);

  return (
    <div className="container section stack">
      <div className="row between wrap gap">
        <div>
          <div className="chips">
            <span className="chip green">{sport.name} · {completedCount} / {sportExercises.length} Completed</span>
            <Link to="/sports" className="chip" style={{ textDecoration: "none" }}>Change Sport</Link>
          </div>
          <h1 className="editorial mt-sm">{sport.name} Fitness Tests</h1>
          <p className="muted narrow">
            Showing only the {sportExercises.length} assessments tailored for {sport.name}. Unrelated tests are hidden.
          </p>
        </div>
        {nextPending ? (
          <Link className="btn btn-accent btn-lg" to={`/assessment?type=${nextPending.id}`}>
            Next: {nextPending.name} <ArrowRight size={18} />
          </Link>
        ) : (
          <Link className="btn btn-accent btn-lg" to="/analysis">
            View {sport.name} Analysis <ArrowRight size={18} />
          </Link>
        )}
      </div>

      <div className="tabs" role="tablist" aria-label="Filter by category">
        {categories.map((c) => (
          <button key={c} type="button" className={cat === c ? "tab on" : "tab"} onClick={() => setCat(c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="grid g2">
        {list.map((ex, idx) => {
          const score = completedMap[ex.id];
          const done = score != null;
          return (
            <article className="test-hero-card" key={ex.id} style={{ minHeight: 325 }}>
              <img src={IMAGES[ex.id] || "/images/hero-athlete.jpg"} alt={ex.name} />
              <div className="test-hero-overlay" />
              <div className="test-hero-content">
                <div className="chips">
                  <span className="chip">#{idx + 1} · {ex.category}</span>
                  <span className="chip">{ex.difficulty}</span>
                  <span className="chip">
                    {ex.mode === "measurement" ? <><Ruler size={12} /> Measurement</> : <><Camera size={12} /> AI Camera</>}
                  </span>
                  {done && <span className="chip green"><CheckCircle2 size={12} /> Score: {score}</span>}
                </div>
                <h2 style={{ margin: ".15rem 0 0" }}>{ex.name}</h2>
                <p style={{ margin: 0, color: "#E2E8F0" }}>{ex.instructions}</p>
                <p className="muted small" style={{ margin: ".2rem 0" }}>{ex.camera}</p>
                <div className="row between wrap gap mt-sm" style={{ paddingTop: ".75rem", borderTop: "1px solid var(--line)" }}>
                  <span className="muted small row gap"><Clock size={14} /> {ex.duration >= 60 ? `${Math.round(ex.duration / 60)} min` : `${ex.duration}s`}</span>
                  <Link className={`btn ${done ? "btn-ghost" : "btn-accent"}`} to={`/assessment?type=${ex.id}`}>
                    {done ? "Reassess" : "Start Assessment"} <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
