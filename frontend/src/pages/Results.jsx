import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bar } from "react-chartjs-2";
import { ArrowLeft, Download, Printer, RotateCcw } from "lucide-react";
import ScoreCard from "../components/ScoreCard.jsx";
import StatCard from "../components/StatCard.jsx";
import api, { errMsg } from "../services/api.js";
import { chartOptions, COLORS } from "../services/charts.js";

const EX = {
  squat: "Squat", situp: "Sit-up", jump: "Vertical jump", run: "Short run",
  pushup: "Push-up", plank: "Plank", balance: "Balance",
  flexibility: "Flexibility", agility: "Agility", cardio: "Cardio",
};

function ScoreGauge({ score, category }) {
  const radius = 64;
  const circ = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, Number(score) || 0));
  const offset = circ - (pct / 100) * circ;
  return (
    <div className="ring-wrap" aria-label={`Overall score ${pct} out of 100`}>
      <svg className="ring-svg" viewBox="0 0 156 156">
        <circle cx="78" cy="78" r={radius} fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="12" />
        <circle
          cx="78" cy="78" r={radius} fill="none"
          stroke="url(#scoreGrad)" strokeWidth="12" strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
        />
        <defs>
          <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#A3E635" />
          </linearGradient>
        </defs>
      </svg>
      <div className="ring-label">
        <b>{pct}</b>
        <span>{category}</span>
      </div>
    </div>
  );
}

export default function Results() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get(`/assessments/${id}`), api.get("/profile"), api.get("/recommendations"), api.get(`/reports/${id}`)])
      .then(([a, p, r, rep]) => setData({ a: a.data, p: p.data, r: r.data, rep: rep.data }))
      .catch((e) => setError(errMsg(e)));
  }, [id]);

  if (error) return <div className="container section"><div className="alert error">{error}</div></div>;
  if (!data) return <div className="center-note"><div className="spinner" /><p className="mt-sm">Generating performance report…</p></div>;

  const { a, p, r, rep } = data;
  const assess = a.assessment;
  const res = assess.result;

  const downloadCsv = () => {
    const rows = [
      ["Field", "Value"],
      ["Assessment ID", assess.id],
      ["Athlete", a.athlete.name],
      ["Exercise", EX[assess.exercise_type] || assess.exercise_type],
      ["Date", new Date(assess.assessment_date).toISOString()],
      ["Duration (s)", assess.duration],
      ["Category", rep.category],
      ["Total Attempts", res.total_attempts],
      ["Valid Reps", res.valid_reps],
      ["Invalid Reps", res.invalid_reps],
      ["Repetition Score", res.repetition_score],
      ["Form Score", res.form_score],
      ["Consistency Score", res.consistency_score],
      ["Final Score", res.final_score],
    ];
    const csv = rows.map((row) => row.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sportiq-report-${assess.id}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container section stack">
      <div className="alert success">Assessment result saved and verified on the server.</div>

      <div className="card row between wrap gap" style={{ padding: "1.75rem" }}>
        <div className="row gap wrap">
          <ScoreGauge score={res.final_score} category={rep.category} />
          <div>
            <span className="chip green">{EX[assess.exercise_type] || assess.exercise_type} Assessment</span>
            <h1 className="mt-sm" style={{ fontSize: "2.2rem" }}>Performance Report</h1>
            <p className="muted">
              Completed in {assess.duration}s · Target {rep.target_reps} reps · Personal Best: <b>{p.best_score}</b>
            </p>
          </div>
        </div>
        <div className="row gap wrap no-print">
          <Link className="btn btn-primary" to={`/assessment?type=${assess.exercise_type}`}>
            <RotateCcw size={16} /> Retake Assessment
          </Link>
          <button className="btn btn-ghost" onClick={downloadCsv}>
            <Download size={16} /> Download Report
          </button>
          <button className="btn btn-ghost" onClick={() => window.print()}>
            <Printer size={16} /> Print
          </button>
        </div>
      </div>

      <div className="grid g4">
        <StatCard label="Total Attempts" value={res.total_attempts} />
        <StatCard label="Valid Repetitions" value={res.valid_reps} />
        <StatCard label="Incomplete Reps" value={res.invalid_reps} />
        <StatCard label="Form Score" value={res.form_score} hint="Completion & depth quality" />
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>Score breakdown</h2>
          <div className="chart">
            <Bar
              options={chartOptions()}
              data={{
                labels: ["Repetition (40%)", "Form (30%)", "Consistency (30%)"],
                datasets: [{
                  label: "Component score",
                  data: [res.repetition_score, res.form_score, res.consistency_score],
                  backgroundColor: [COLORS.blue, COLORS.green, COLORS.emerald],
                  borderRadius: 8,
                }],
              }}
            />
          </div>
        </div>
        <div className="card">
          <h2>Feedback & suggestions</h2>
          {r.items.length > 0 ? (
            r.items.map((it) => (
              <div className="rec" key={it.sport}>
                <div className="row between gap"><b>{it.sport}</b><span className="chip green">{it.suitability}</span></div>
                <p className="small">{it.reason}</p>
                <p className="small muted">{it.evidence}</p>
              </div>
            ))
          ) : (
            <p className="muted">{r.message}</p>
          )}
          <p className="small muted mt-sm">{r.disclaimer}</p>
        </div>
      </div>

      <ScoreCard
        athlete={a.athlete}
        assessment={assess}
        category={rep.category}
        best={p.best_score}
        sports={r.items.map((i) => i.sport)}
        badges={p.achievements.map((x) => x.badge_name)}
      />

      <div className="row gap wrap no-print">
        <Link className="btn btn-accent" to="/tests">Continue Assessments</Link>
        <Link className="btn btn-primary" to="/analysis">View Fitness Analysis</Link>
        <Link className="btn btn-ghost" to="/dashboard"><ArrowLeft size={16} /> Back to Dashboard</Link>
        <Link className="btn btn-ghost" to={`/reports/${id}`}>Full Detailed Report</Link>
      </div>
    </div>
  );
}
