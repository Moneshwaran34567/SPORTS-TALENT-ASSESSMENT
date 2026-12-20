import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Camera, CheckCircle2, Dumbbell, Play, RefreshCw, Timer } from "lucide-react";
import api, { errMsg } from "../services/api.js";

export default function WorkoutPlan() {
  const [plan, setPlan] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [selectedDay, setSelectedDay] = useState("Monday");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    api.get("/workouts/plan")
      .then((r) => {
        setPlan(r.data.plan);
        setSessions(r.data.sessions || []);
      })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const generate = async () => {
    setGenerating(true);
    setError("");
    try {
      const r = await api.post("/workouts/generate");
      setPlan(r.data.plan);
      setSessions(r.data.sessions || []);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return <div className="center-note"><div className="spinner" /><p className="mt-sm">Loading workout plan…</p></div>;

  if (!plan) {
    return (
      <div className="container section stack">
        <h1>Personalized Workout Plan</h1>
        {error && <div className="alert error">{error}</div>}
        <div className="card center">
          <Dumbbell size={36} color="#B7F34A" style={{ margin: "0 auto .75rem" }} />
          <h2>No workout plan generated yet</h2>
          <p className="muted narrow" style={{ marginInline: "auto" }}>
            Select your sport and complete your fitness assessments, then generate a personalized 7-day schedule with live camera workout verification.
          </p>
          <div className="row gap wrap mt-md" style={{ justifyContent: "center" }}>
            <button className="btn btn-accent" onClick={generate} disabled={generating}>
              {generating ? "Generating…" : "Generate Personalized Plan"}
            </button>
            <Link className="btn btn-ghost" to="/sports">Select Sport</Link>
          </div>
        </div>
      </div>
    );
  }

  const schedule = plan.weekly_schedule || [];
  const activeDay = schedule.find((d) => d.day === selectedDay) || schedule[0];
  const sessionMap = new Map();
  sessions.forEach((s) => sessionMap.set(`${s.day_name}::${s.exercise_name}`, s));

  const totalExercises = schedule.reduce((s, d) => s + d.exercises.length, 0);
  const verifiedCount = new Set(sessions.map((s) => `${s.day_name}::${s.exercise_name}`)).size;
  const progressPct = totalExercises ? Math.round((100 * verifiedCount) / totalExercises) : 0;

  return (
    <div className="container section stack">
      <div className="row between wrap gap">
        <div>
          <span className="chip green">{plan.sport.toUpperCase()} · Live-Verified Schedule</span>
          <h1 className="editorial mt-sm">Daily & Weekly Workout Plan</h1>
          <p className="muted">{plan.recovery_notes}</p>
        </div>
        <button className="btn btn-primary" onClick={generate} disabled={generating}>
          <RefreshCw size={16} /> {generating ? "Updating…" : "Regenerate Plan"}
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        <div className="row between wrap gap" style={{ marginBottom: ".5rem" }}>
          <b>Verified Weekly Progress</b>
          <span className="chip green">{verifiedCount} / {totalExercises} exercises verified ({progressPct}%)</span>
        </div>
        <div className="bar"><i style={{ width: `${progressPct}%` }} /></div>
        {plan.focus_areas?.length > 0 && (
          <p className="small muted mt-sm" style={{ marginBottom: 0 }}>
            Priority focus areas: <b>{plan.focus_areas.join(", ")}</b>
          </p>
        )}
      </div>

      <div className="tabs" role="tablist">
        {schedule.map((d) => (
          <button
            key={d.day}
            type="button"
            className={activeDay?.day === d.day ? "tab on" : "tab"}
            onClick={() => setSelectedDay(d.day)}
          >
            {d.day.slice(0, 3)}
          </button>
        ))}
      </div>

      {activeDay && (
        <div className="card stack">
          <div className="row between wrap gap">
            <div className="row gap">
              <Calendar size={20} color="#B7F34A" />
              <h2 style={{ margin: 0 }}>{activeDay.day} — {activeDay.focus}</h2>
            </div>
            <span className={`chip ${activeDay.is_rest ? "amber" : "green"}`}>
              {activeDay.is_rest ? "Recovery" : `${activeDay.exercises.length} exercises`}
            </span>
          </div>

          {activeDay.exercises.length === 0 ? (
            <p className="muted">Full rest day. Focus on hydration, nutrition, and sleep recovery.</p>
          ) : (
            <div className="grid g2">
              {activeDay.exercises.map((ex) => {
                const verified = sessionMap.get(`${activeDay.day}::${ex.name}`);
                const isCam = ex.verification_type === "camera";
                const sessionUrl = `/workout-session?planId=${plan.id}&day=${encodeURIComponent(activeDay.day)}&exercise=${encodeURIComponent(ex.name)}`;
                return (
                  <div
                    key={`${activeDay.day}-${ex.name}`}
                    className="card"
                    style={{
                      borderColor: verified ? "rgba(183,243,74,0.45)" : undefined,
                      background: verified ? "rgba(183,243,74,0.06)" : "var(--bg-2)",
                    }}
                  >
                    <div className="row between wrap gap">
                      <span className="chip">{ex.phase.toUpperCase()} · {ex.target_area}</span>
                      {verified ? (
                        <span className={`chip ${verified.verification_mode === "camera_verified" ? "green" : ""}`}>
                          <CheckCircle2 size={13} />
                          {verified.verification_mode === "camera_verified" ? "Camera Verified" : "Manual Verified"}
                        </span>
                      ) : (
                        <span className="chip amber">
                          {isCam ? <><Camera size={12} /> Live Camera Required</> : <><Timer size={12} /> Guided Timer</>}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-sm">{ex.name}</h3>
                    <p className="muted small">{ex.purpose || ex.description}</p>

                    <div className="chips mt-sm">
                      <span className="chip green">{ex.sets} × {ex.duration_or_reps}</span>
                      <span className="chip">Rest: {ex.rest}</span>
                      <span className="chip">{ex.difficulty}</span>
                    </div>

                    <p className="small muted mt-sm" style={{ marginBottom: ".4rem" }}>
                      <b>Instructions:</b> {ex.instructions}
                    </p>
                    {ex.safety_guidance && (
                      <p className="small muted" style={{ marginBottom: ".75rem" }}>
                        <b>Safety:</b> {ex.safety_guidance}
                      </p>
                    )}

                    {verified ? (
                      <div className="row between wrap gap" style={{ paddingTop: ".65rem", borderTop: "1px solid var(--line)" }}>
                        <span className="small" style={{ color: "var(--green)" }}>
                          Verified: {verified.completed_sets} sets · {verified.verified_reps} reps/hold · {verified.verified_duration}s
                        </span>
                        <Link className="btn btn-ghost" to={sessionUrl} style={{ padding: ".35rem .8rem", fontSize: ".85rem" }}>
                          Repeat Session
                        </Link>
                      </div>
                    ) : (
                      <Link className="btn btn-accent" to={sessionUrl}>
                        <Play size={16} /> Start Live Workout
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
