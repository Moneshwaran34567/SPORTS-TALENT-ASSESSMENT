import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bar } from "react-chartjs-2";
import { AlertTriangle, ArrowRight, CheckCircle2, Dumbbell, Sparkles } from "lucide-react";
import StatCard from "../components/StatCard.jsx";
import api, { errMsg } from "../services/api.js";
import { chartOptions, COLORS } from "../services/charts.js";

export default function FitnessAnalysis() {
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    api.get("/analysis").then((r) => setData(r.data)).catch((e) => setError(errMsg(e)));
  }, []);

  const generatePlan = async () => {
    setGenerating(true);
    setError("");
    try {
      await api.post("/workouts/generate");
      nav("/workouts");
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setGenerating(false);
    }
  };

  if (error && !data) return <div className="container section"><div className="alert error">{error}</div></div>;
  if (!data) return <div className="center-note"><div className="spinner" /><p className="mt-sm">Analyzing fitness profile…</p></div>;

  const measuredChars = data.characteristics.filter((c) => c.score !== null);

  return (
    <div className="container section stack">
      <div className="row between wrap gap">
        <div>
          <span className="chip green">AI Fitness Profile</span>
          <h1 className="editorial mt-sm">Fitness Analysis</h1>
          <p className="muted">
            {data.selected_sport
              ? `Weighted for ${data.selected_sport.name} · ${data.completed_tests} of ${data.total_tests} assessments completed`
              : "Select a sport to apply sport-specific characteristic weights."}
          </p>
        </div>
        <div className="row gap wrap">
          {!data.selected_sport && <Link className="btn btn-ghost" to="/sports">Select Sport</Link>}
          <button className="btn btn-accent btn-lg" onClick={generatePlan} disabled={generating || !data.selected_sport}>
            <Dumbbell size={18} /> {generating ? "Generating…" : "Generate Workout Plan"}
          </button>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="grid g4">
        <StatCard label="Overall Sport Score" value={data.overall_score} hint={data.category} />
        <StatCard label="Assessment Completion" value={`${data.completion_pct}%`} hint={`${data.completed_tests} / ${data.total_tests} tests`} />
        <StatCard label="Strong Areas" value={data.strengths.length} hint="Characteristics ≥ 70" />
        <StatCard label="Areas to Improve" value={data.areas_to_improve.length} hint="Priority training targets" />
      </div>

      {measuredChars.length === 0 ? (
        <div className="card center">
          <h2>No assessment data yet</h2>
          <p className="muted">Complete at least one fitness assessment to unlock your 9-characteristic AI fitness analysis.</p>
          <Link className="btn btn-primary mt-sm" to="/tests">Start First Assessment <ArrowRight size={16} /></Link>
        </div>
      ) : (
        <div className="grid g2">
          <div className="card">
            <h2>9-Characteristic Fitness Profile</h2>
            <div className="chart">
              <Bar
                options={chartOptions()}
                data={{
                  labels: data.characteristics.map((c) => c.label),
                  datasets: [{
                    label: "Measured score",
                    data: data.characteristics.map((c) => c.score ?? 0),
                    backgroundColor: data.characteristics.map((c) =>
                      c.score == null ? "rgba(156,163,175,0.2)" : c.score >= 70 ? COLORS.green : COLORS.blue
                    ),
                    borderRadius: 6,
                  }],
                }}
              />
            </div>
          </div>

          <div className="card stack">
            <div>
              <h2 className="row gap"><CheckCircle2 size={20} color="#B7F34A" /> Strong Fitness Areas</h2>
              {data.strengths.length ? (
                <div className="chips">
                  {data.strengths.map((s) => <span className="chip green" key={s.key}>{s.label}: {s.score}</span>)}
                </div>
              ) : <p className="muted small">Complete more tests to identify your strongest areas (70+).</p>}
            </div>

            <div>
              <h2 className="row gap"><AlertTriangle size={20} color="#F59E0B" /> Areas Needing Improvement</h2>
              {data.areas_to_improve.length ? (
                <div className="chips">
                  {data.areas_to_improve.map((a) => <span className="chip amber" key={a.key}>{a.label}: {a.score}</span>)}
                </div>
              ) : <p className="muted small">All measured areas are currently strong.</p>}
            </div>

            <div>
              <h2 className="row gap"><Sparkles size={20} color="#397BFF" /> Sport-Specific Recommendations</h2>
              <ul className="plain">
                {data.recommendations.map((r, i) => <li key={i} className="small">{r}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Assessment-Wise Performance</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Assessment</th><th>Status</th><th>Best Score</th><th>Category</th><th /></tr></thead>
            <tbody>
              {data.assessment_breakdown.map((a) => (
                <tr key={a.exercise_type}>
                  <td><b>{a.label}</b></td>
                  <td><span className={`chip ${a.completed ? "green" : ""}`}>{a.completed ? "Completed" : "Pending"}</span></td>
                  <td>{a.best_score ?? "–"}</td>
                  <td>{a.category}</td>
                  <td><Link to={`/assessment?type=${a.exercise_type}`}>{a.completed ? "Reassess" : "Start test"}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="small muted">{data.disclaimer}</p>
    </div>
  );
}
