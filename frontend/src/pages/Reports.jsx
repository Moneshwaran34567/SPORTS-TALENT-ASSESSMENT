import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bar, Line } from "react-chartjs-2";
import ScoreCard from "../components/ScoreCard.jsx";
import api, { errMsg } from "../services/api.js";
import { chartOptions, COLORS, shortDate } from "../services/charts.js";

const EX = {
  squat: "Squat", situp: "Sit-up", jump: "Vertical jump", run: "Short run",
  pushup: "Push-up", plank: "Plank", balance: "Balance",
  flexibility: "Flexibility", agility: "Agility", cardio: "Cardio",
};

function downloadCsv(filename, rows) {
  const esc = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = rows.map((row) => row.map(esc).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function Detail({ id }) {
  const [r, setR] = useState(null), [error, setError] = useState("");
  useEffect(() => { api.get(`/reports/${id}`).then((x) => setR(x.data)).catch((e) => setError(errMsg(e))); }, [id]);
  if (error) return <div className="container section"><div className="alert error">{error}</div></div>;
  if (!r) return <div className="center-note">Loading…</div>;
  const exportOne = () => {
    const a = r.assessment, res = a.result, ath = r.athlete;
    downloadCsv(`sportiq-report-${a.id}.csv`, [
      ["Field", "Value"],
      ["Assessment ID", a.id],
      ["Athlete", ath.name],
      ["College", ath.profile?.college || ""],
      ["District", ath.profile?.district || ""],
      ["Exercise", EX[a.exercise_type] || a.exercise_type],
      ["Date", new Date(a.assessment_date).toISOString()],
      ["Duration (s)", a.duration],
      ["Category", r.category],
      ["Target Reps", r.target_reps],
      ["Total Attempts", res.total_attempts],
      ["Valid Reps", res.valid_reps],
      ["Invalid Reps", res.invalid_reps],
      ["Repetition Score", res.repetition_score],
      ["Form Score", res.form_score],
      ["Consistency Score", res.consistency_score],
      ["Final Score", res.final_score],
    ]);
  };
  return (
    <div className="container section stack">
      <div className="row between wrap gap no-print">
        <Link to="/reports">← All reports</Link>
        <div className="row gap">
          <button className="btn btn-primary" onClick={exportOne}>Download CSV</button>
          <button className="btn btn-ghost" onClick={() => window.print()}>Print report</button>
        </div>
      </div>
      <h1>Assessment report</h1>
      <ScoreCard athlete={r.athlete} assessment={r.assessment} category={r.category} />
      <div className="card"><h2>How the score was calculated</h2><p>{r.formula}</p>
        <ul className="plain">{r.breakdown.map((b) => <li key={b.component}><b>{b.component}</b> ({b.weight * 100}%): {b.value}. <span className="muted">{b.how}</span></li>)}</ul></div>
      <div className="card"><h2>Limitations</h2><ul>{r.limitations.map((l) => <li key={l}>{l}</li>)}</ul></div>
    </div>
  );
}

export default function Reports() {
  const { id } = useParams();
  const [list, setList] = useState(null), [error, setError] = useState("");
  useEffect(() => { if (!id) api.get("/assessments").then((r) => setList(r.data.assessments)).catch((e) => setError(errMsg(e))); }, [id]);
  if (id) return <Detail id={id} />;
  if (error) return <div className="container section"><div className="alert error">{error}</div></div>;
  if (!list) return <div className="center-note">Loading…</div>;
  if (!list.length) return <div className="container section"><h1>Reports</h1><div className="card center"><h2>No assessments yet</h2><Link className="btn btn-primary" to="/tests">Start an assessment</Link></div></div>;

  const asc = [...list].reverse(), labels = asc.map((a) => shortDate(a.assessment_date));
  const byEx = Object.keys(EX).map((k) => { const x = list.filter((a) => a.exercise_type === k); return x.length ? [EX[k], x.reduce((s, a) => s + a.result.final_score, 0) / x.length] : null; }).filter(Boolean);
  const exportAll = () => {
    downloadCsv("sportiq-reports-history.csv", [
      ["ID", "Date", "Exercise", "Duration (s)", "Total Attempts", "Valid Reps", "Invalid Reps", "Repetition Score", "Form Score", "Consistency Score", "Final Score"],
      ...list.map((a) => [
        a.id,
        new Date(a.assessment_date).toISOString(),
        EX[a.exercise_type] || a.exercise_type,
        a.duration,
        a.result.total_attempts,
        a.result.valid_reps,
        a.result.invalid_reps,
        a.result.repetition_score,
        a.result.form_score,
        a.result.consistency_score,
        a.result.final_score,
      ]),
    ]);
  };
  return (
    <div className="container section stack">
      <div className="row between wrap gap">
        <h1>Performance history</h1>
        <button className="btn btn-primary no-print" onClick={exportAll}>Download CSV</button>
      </div>
      <div className="grid g2">
        <div className="card"><h2>Fitness score</h2><div className="chart"><Line options={chartOptions()} data={{ labels, datasets: [{ label: "Score", data: asc.map((a) => a.result.final_score), borderColor: COLORS.green, tension: 0.3 }] }} /></div></div>
        <div className="card"><h2>Form score</h2><div className="chart"><Line options={chartOptions()} data={{ labels, datasets: [{ label: "Form", data: asc.map((a) => a.result.form_score), borderColor: COLORS.blue, tension: 0.3 }] }} /></div></div>
        <div className="card"><h2>Valid repetitions</h2><div className="chart"><Line options={chartOptions(Math.max(10, ...asc.map((a) => a.result.valid_reps)) + 2)} data={{ labels, datasets: [{ label: "Valid reps", data: asc.map((a) => a.result.valid_reps), borderColor: COLORS.amber, tension: 0.3 }] }} /></div></div>
        <div className="card"><h2>Average score by exercise</h2><div className="chart"><Bar options={chartOptions()} data={{ labels: byEx.map((e) => e[0]), datasets: [{ label: "Average score", data: byEx.map((e) => +e[1].toFixed(1)), backgroundColor: COLORS.blue }] }} /></div></div>
      </div>
      <div className="card table-wrap"><table className="table"><thead><tr><th>Date</th><th>Exercise</th><th>Valid reps</th><th>Form</th><th>Score</th><th /></tr></thead>
        <tbody>{list.map((a) => <tr key={a.id}><td>{new Date(a.assessment_date).toLocaleString()}</td><td>{EX[a.exercise_type]}</td><td>{a.result.valid_reps}</td><td>{a.result.form_score}</td><td>{a.result.final_score}</td><td><Link to={`/reports/${a.id}`}>Open report</Link></td></tr>)}</tbody></table></div>
    </div>
  );
}
