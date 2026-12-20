import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Line } from "react-chartjs-2";
import { ArrowRight, TrendingUp } from "lucide-react";
import StatCard from "../components/StatCard.jsx";
import api, { errMsg } from "../services/api.js";
import { chartOptions, COLORS, shortDate } from "../services/charts.js";

const EX = {
  squat: "Squat", situp: "Sit-up", jump: "Vertical jump", run: "Short run",
  pushup: "Push-up", plank: "Plank", balance: "Balance",
  flexibility: "Flexibility", agility: "Agility", cardio: "Cardio",
};

export default function AssessmentHistory() {
  const [list, setList] = useState(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/assessments", { params: filter ? { exercise: filter } : {} })
      .then((r) => setList(r.data.assessments))
      .catch((e) => setError(errMsg(e)));
  }, [filter]);

  if (error) return <div className="container section"><div className="alert error">{error}</div></div>;
  if (!list) return <div className="center-note"><div className="spinner" /><p className="mt-sm">Loading history…</p></div>;

  const asc = [...list].reverse();
  const latest = list[0]?.result?.final_score ?? null;
  const previous = list[1]?.result?.final_score ?? null;
  const delta = latest != null && previous != null ? +(latest - previous).toFixed(1) : null;

  return (
    <div className="container section stack">
      <div className="row between wrap gap">
        <div>
          <span className="chip green">Progress Tracking</span>
          <h1 className="editorial mt-sm">Assessment History</h1>
          <p className="muted">Compare previous and current assessment scores over time.</p>
        </div>
        <label className="field inline">Filter by test
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All assessments</option>
            {Object.entries(EX).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>

      <div className="grid g3">
        <StatCard label="Recorded Assessments" value={list.length} />
        <StatCard label="Latest Score" value={latest} />
        <StatCard
          label="Latest vs Previous"
          value={delta == null ? "–" : delta >= 0 ? `+${delta}` : `${delta}`}
          icon={TrendingUp}
          hint={previous != null ? `Previous: ${previous}` : "Need 2+ tests to compare"}
        />
      </div>

      {list.length === 0 ? (
        <div className="card center">
          <h2>No assessments recorded yet</h2>
          <Link className="btn btn-primary mt-sm" to="/tests">Start an assessment <ArrowRight size={16} /></Link>
        </div>
      ) : (
        <>
          <div className="card">
            <h2>Score Improvement Chart</h2>
            <div className="chart">
              <Line
                options={chartOptions()}
                data={{
                  labels: asc.map((a) => shortDate(a.assessment_date)),
                  datasets: [{
                    label: "Final Score",
                    data: asc.map((a) => a.result.final_score),
                    borderColor: COLORS.green,
                    backgroundColor: "rgba(183, 243, 74, 0.14)",
                    fill: true,
                    tension: 0.35,
                  }],
                }}
              />
            </div>
          </div>

          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Assessment</th><th>Valid / Metric</th><th>Form</th><th>Score</th><th /></tr></thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id}>
                    <td>{new Date(a.assessment_date).toLocaleString()}</td>
                    <td><b>{EX[a.exercise_type] || a.exercise_type}</b></td>
                    <td>{a.result.valid_reps}</td>
                    <td>{a.result.form_score}</td>
                    <td><b>{a.result.final_score}</b></td>
                    <td><Link to={`/reports/${a.id}`}>View report</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
