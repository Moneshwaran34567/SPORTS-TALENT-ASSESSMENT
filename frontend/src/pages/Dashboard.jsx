import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, Line } from "react-chartjs-2";
import { Activity, ArrowRight, Award, Calendar, CheckCircle2, Dumbbell, Repeat, Trophy } from "lucide-react";
import StatCard from "../components/StatCard.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import api, { errMsg } from "../services/api.js";
import { chartOptions, COLORS, shortDate } from "../services/charts.js";

const EX = {
  squat: "Squat", situp: "Sit-up", jump: "Vertical jump", run: "Short run",
  pushup: "Push-up", plank: "Plank", balance: "Balance",
  flexibility: "Flexibility", agility: "Agility", cardio: "Cardio",
};

function CircularGauge({ score, category }) {
  const radius = 64;
  const circ = 2 * Math.PI * radius;
  const val = score == null ? 0 : Math.max(0, Math.min(100, Number(score)));
  const offset = circ - (val / 100) * circ;
  return (
    <div className="ring-wrap" aria-label={`Overall score ${score ?? "none"}`}>
      <svg className="ring-svg" viewBox="0 0 156 156">
        <circle cx="78" cy="78" r={radius} fill="none" stroke="rgba(156,163,175,0.16)" strokeWidth="12" />
        <circle
          cx="78" cy="78" r={radius} fill="none"
          stroke="url(#dashGrad)" strokeWidth="12" strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
        />
        <defs>
          <linearGradient id="dashGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#397BFF" />
            <stop offset="100%" stopColor="#B7F34A" />
          </linearGradient>
        </defs>
      </svg>
      <div className="ring-label">
        <b>{score ?? "–"}</b>
        <span>{category || "No data"}</span>
      </div>
    </div>
  );
}

function Admin() {
  const [d, setD] = useState(null);
  useEffect(() => { api.get("/admin/overview").then((r) => setD(r.data)).catch(() => {}); }, []);
  if (!d) return null;
  return (
    <section className="card">
      <h2>Administrator overview</h2>
      <p className="muted">{d.athlete_count} athletes · {d.assessment_count} assessments</p>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Athlete</th><th>Test</th><th>Date</th><th>Valid</th><th>Score</th></tr></thead>
          <tbody>
            {d.recent_assessments.map((a) => (
              <tr key={a.id}>
                <td>{a.athlete}</td>
                <td>{EX[a.exercise_type] || a.exercise_type}</td>
                <td>{new Date(a.assessment_date).toLocaleDateString()}</td>
                <td>{a.result.valid_reps}</td>
                <td>{a.result.final_score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [plan, setPlan] = useState(null);
  const [workoutStats, setWorkoutStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api.get("/dashboard"),
      api.get("/workouts/plan").catch(() => ({ data: { plan: null } })),
      api.get("/workouts/history").catch(() => ({ data: { summary: null } })),
    ])
      .then(([dash, wk, wh]) => {
        setD(dash.data);
        setPlan(wk.data?.plan || null);
        setWorkoutStats(wh.data?.summary || null);
      })
      .catch((e) => setError(errMsg(e)));
  }, []);

  if (error) return <div className="container section"><div className="alert error">{error}</div></div>;
  if (!d) {
    return (
      <div className="container section stack">
        <div className="skeleton" style={{ height: 140 }} />
        <div className="grid g4">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ height: 110 }} />)}</div>
        <div className="skeleton" style={{ height: 280 }} />
      </div>
    );
  }

  const t = d.totals;
  const analysis = d.analysis || {};
  const sport = analysis.selected_sport;
  const byExercise = Object.keys(EX)
    .map((k) => {
      const items = d.history.filter((h) => h.exercise_type === k);
      return items.length ? [EX[k], +(items.reduce((s, x) => s + x.result.final_score, 0) / items.length).toFixed(1)] : null;
    })
    .filter(Boolean);

  return (
    <div className="container section stack">
      <div className="card row between wrap gap" style={{ padding: "1.75rem" }}>
        <div className="row gap wrap">
          <CircularGauge score={analysis.overall_score ?? t.best_score} category={analysis.category} />
          <div>
            <span className="chip green">{sport ? `${sport.name} Athlete` : "Select Your Sport"}</span>
            <h1 className="mt-sm" style={{ fontSize: "2.15rem" }}>Welcome back, {user.name.split(" ")[0]}!</h1>
            <p className="muted" style={{ margin: 0 }}>
              {t.assessments > 0
                ? `${analysis.completed_tests || 0} of ${analysis.total_tests || 10} assessments completed · ${d.leaderboard_rank ? `Rank #${d.leaderboard_rank}` : "Unranked"}`
                : "Select your sport and complete assessments to unlock your personalized workout plan."}
            </p>
          </div>
        </div>
        <div className="row gap wrap">
          <Link className="btn btn-ghost" to="/sports">{sport ? "Change Sport" : "Select Sport"}</Link>
          <Link className="btn btn-accent" to="/tests">Start Assessment <ArrowRight size={16} /></Link>
        </div>
      </div>

      <div className="grid g4">
        <StatCard label="Total Assessments" value={t.assessments} icon={Activity} hint={t.latest_score != null ? `Latest: ${t.latest_score}` : "No tests yet"} />
        <StatCard label="Overall Fitness Score" value={analysis.overall_score ?? t.best_score} icon={Trophy} hint={sport ? `Weighted for ${sport.name}` : "Average best score"} />
        <StatCard label="Completion" value={`${analysis.completion_pct ?? 0}%`} icon={CheckCircle2} hint={`${analysis.completed_tests ?? 0} / ${analysis.total_tests ?? 10} tests`} />
        <StatCard label="Total Repetitions" value={t.total_valid_reps} icon={Repeat} hint="Verified reps & holds" />
      </div>

      <div className="grid g2">
        <div className="card stack">
          <div className="row between wrap gap">
            <h2 style={{ margin: 0 }}>Strengths & Areas to Improve</h2>
            <Link to="/analysis" className="small">Full Analysis →</Link>
          </div>
          <div>
            <div className="small muted" style={{ marginBottom: ".35rem" }}>Fitness Strengths</div>
            {analysis.strengths?.length ? (
              <div className="chips">{analysis.strengths.map((s) => <span className="chip green" key={s.key}>{s.label}: {s.score}</span>)}</div>
            ) : <p className="muted small">Complete assessments to identify strong areas (70+).</p>}
          </div>
          <div>
            <div className="small muted" style={{ marginBottom: ".35rem" }}>Areas to Improve</div>
            {analysis.areas_to_improve?.length ? (
              <div className="chips">{analysis.areas_to_improve.map((a) => <span className="chip amber" key={a.key}>{a.label}: {a.score}</span>)}</div>
            ) : <p className="muted small">No weak areas flagged yet.</p>}
          </div>
        </div>

        <div className="card stack">
          <div className="row between wrap gap">
            <h2 className="row gap" style={{ margin: 0 }}><Dumbbell size={20} color="#B7F34A" /> Personalized Workout Plan</h2>
            <Link to="/workouts" className="small">Open Schedule →</Link>
          </div>
          {plan ? (
            <>
              <p className="muted small" style={{ margin: 0 }}>{plan.recovery_notes}</p>
              <div className="row gap wrap">
                <span className="chip green"><Calendar size={13} /> 7-Day Schedule Active</span>
                <span className="chip">{plan.sport.toUpperCase()}</span>
                {workoutStats && (
                  <span className="chip green">
                    {workoutStats.total_sessions} verified ({workoutStats.camera_verified_count} camera)
                  </span>
                )}
              </div>
              <Link className="btn btn-primary" to="/workouts">View Today's Workout</Link>
            </>
          ) : (
            <>
              <p className="muted small">Generate a 7-day personalized workout plan from your sport preference and assessment scores.</p>
              <Link className="btn btn-primary" to={sport ? "/workouts" : "/sports"}>
                {sport ? "Generate Workout Plan" : "Select Sport First"}
              </Link>
            </>
          )}
        </div>
      </div>

      {t.assessments > 0 && (
        <div className="grid g2">
          <div className="card">
            <h2>Fitness improvement trend</h2>
            <div className="chart">
              <Line
                options={chartOptions()}
                data={{
                  labels: d.history.map((h) => shortDate(h.assessment_date)),
                  datasets: [{
                    label: "Final score",
                    data: d.history.map((h) => h.result.final_score),
                    borderColor: COLORS.green,
                    backgroundColor: "rgba(183, 243, 74, 0.14)",
                    fill: true,
                    tension: 0.35,
                  }],
                }}
              />
            </div>
          </div>
          <div className="card">
            <h2>Exercise performance comparison</h2>
            <div className="chart">
              <Bar
                options={chartOptions()}
                data={{
                  labels: byExercise.map((x) => x[0]),
                  datasets: [{ label: "Average score", data: byExercise.map((x) => x[1]), backgroundColor: COLORS.blue, borderRadius: 8 }],
                }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="row between wrap gap" style={{ marginBottom: ".75rem" }}>
          <h2 style={{ margin: 0 }}>Recent assessment history</h2>
          <Link to="/history" className="small">Full history →</Link>
        </div>
        {d.recent.length === 0 ? (
          <p className="muted">Nothing here yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Test</th><th>Valid / Metric</th><th>Score</th><th /></tr></thead>
              <tbody>
                {d.recent.map((a) => (
                  <tr key={a.id}>
                    <td>{new Date(a.assessment_date).toLocaleDateString()}</td>
                    <td>{EX[a.exercise_type] || a.exercise_type}</td>
                    <td>{a.result.valid_reps}</td>
                    <td><b>{a.result.final_score}</b></td>
                    <td><Link to={`/reports/${a.id}`}>Report</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {user.role === "admin" && <Admin />}
    </div>
  );
}
