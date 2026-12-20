import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Trophy } from "lucide-react";
import api, { errMsg } from "../services/api.js";

const SPORT_ACCENTS = {
  cricket: "🏏",
  football: "⚽",
  basketball: "🏀",
  volleyball: "🏐",
  sprinting: "⚡",
  badminton: "🏸",
  athletics: "🏃",
  tennis: "🎾",
  hockey: "🏑",
};

export default function SportSelection() {
  const nav = useNavigate();
  const [sports, setSports] = useState([]);
  const [selected, setSelected] = useState("");
  const [exp, setExp] = useState("beginner");
  const [goal, setGoal] = useState("general_fitness");
  const [days, setDays] = useState(5);
  const [limitations, setLimitations] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    api.get("/sports")
      .then((r) => {
        setSports(r.data.sports || []);
        const p = r.data.preference;
        if (p) {
          setSelected(p.selected_sport);
          setExp(p.experience_level || "beginner");
          setGoal(p.fitness_goal || "general_fitness");
          setDays(p.training_days_per_week || 5);
          setLimitations(p.limitations || "");
        }
      })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!selected) {
      setError("Please select your primary sport.");
      return;
    }
    setError("");
    setSavedMsg("");
    setSaving(true);
    try {
      await api.post("/sports/select", {
        selected_sport: selected,
        experience_level: exp,
        fitness_goal: goal,
        training_days_per_week: Number(days),
        limitations,
      });
      setSavedMsg("Sport preference saved! Proceeding to fitness assessments…");
      setTimeout(() => nav("/tests"), 600);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="center-note"><div className="spinner" /><p className="mt-sm">Loading sports…</p></div>;

  return (
    <div className="container section stack">
      <div>
        <span className="chip green">Step 1 · Sport Selection</span>
        <h1 className="editorial mt-sm">Choose Your Sport</h1>
        <p className="muted narrow">
          Select the sport you are training for. SPORTIQ AI weights your fitness assessments and builds your personalized daily & weekly workout plan around this sport.
        </p>
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}
      {savedMsg && <div className="alert success">{savedMsg}</div>}

      <div className="grid g4">
        {sports.map((sp) => {
          const active = selected === sp.id;
          return (
            <button
              type="button"
              key={sp.id}
              onClick={() => setSelected(sp.id)}
              className="card interactive"
              style={{
                textAlign: "left",
                cursor: "pointer",
                borderColor: active ? "var(--green)" : undefined,
                background: active ? "linear-gradient(155deg, rgba(183,243,74,0.12), var(--surface-solid))" : undefined,
              }}
            >
              <div className="row between">
                <span style={{ fontSize: "1.9rem" }} aria-hidden="true">{SPORT_ACCENTS[sp.id] || "🏅"}</span>
                {active ? <CheckCircle2 size={20} color="#B7F34A" /> : <Trophy size={16} color="#9CA3AF" />}
              </div>
              <h3 className="mt-sm">{sp.name}</h3>
              <p className="muted small">{sp.description}</p>
              <div className="chips mt-sm">
                {sp.priorities.map((p) => (
                  <span className={`chip ${active ? "green" : ""}`} key={p}>{p}</span>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      <form className="card form" onSubmit={submit}>
        <h2>Training Profile & Preferences</h2>
        <div className="grid g3">
          <label className="field">Experience Level
            <select value={exp} onChange={(e) => setExp(e.target.value)}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
          <label className="field">Primary Fitness Goal
            <select value={goal} onChange={(e) => setGoal(e.target.value)}>
              <option value="general_fitness">General Athletic Fitness</option>
              <option value="strength">Build Strength</option>
              <option value="speed_agility">Speed & Agility</option>
              <option value="endurance">Stamina & Endurance</option>
              <option value="explosive_power">Explosive Power</option>
            </select>
          </label>
          <label className="field">Training Days per Week
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[2, 3, 4, 5, 6, 7].map((d) => <option key={d} value={d}>{d} days / week</option>)}
            </select>
          </label>
        </div>
        <label className="field">Physical Limitations or Injuries (optional)
          <input
            type="text"
            placeholder="e.g. knee discomfort, lower back stiffness, shoulder soreness (leave blank if none)"
            value={limitations}
            onChange={(e) => setLimitations(e.target.value)}
          />
        </label>
        <div className="row between wrap gap">
          <span className="small muted">Your workout generator filters unsafe movements automatically if limitations are entered.</span>
          <button className="btn btn-accent btn-lg" disabled={saving}>
            {saving ? "Saving…" : "Save Sport & Continue"} <ArrowRight size={18} />
          </button>
        </div>
      </form>
    </div>
  );
}
