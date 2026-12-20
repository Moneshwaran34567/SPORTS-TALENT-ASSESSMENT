const initials = (name) => name.replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
const EX = {
  squat: "Squat", situp: "Sit-up", jump: "Vertical jump", run: "Short run",
  pushup: "Push-up", plank: "Plank", balance: "Balance",
  flexibility: "Flexibility", agility: "Agility", cardio: "Cardio",
};

export default function ScoreCard({ athlete, assessment, category, best, sports = [], badges = [] }) {
  const r = assessment.result;
  const bars = [["Repetition", r.repetition_score, "40%"], ["Form", r.form_score, "30%"], ["Consistency", r.consistency_score, "30%"]];
  return (
    <article className="scorecard" aria-label="Athlete scorecard">
      <div className="sc-head">
        <div className="avatar">{initials(athlete.name)}</div>
        <div>
          <h2>{athlete.name}</h2>
          <div className="muted">{athlete.profile?.college} · {athlete.profile?.district}</div>
        </div>
        <div className="sc-score"><span>{r.final_score}</span><small>{category}</small></div>
      </div>
      <div className="sc-meta muted">
        {EX[assessment.exercise_type] || assessment.exercise_type} test · {new Date(assessment.assessment_date).toLocaleString()} · {assessment.duration}s
        {best != null && <> · Best score {best}</>}
      </div>
      <div className="sc-stats">
        <div><b>{r.total_attempts}</b><span>Attempts</span></div>
        <div className="good"><b>{r.valid_reps}</b><span>Valid reps</span></div>
        <div className="bad"><b>{r.invalid_reps}</b><span>Invalid</span></div>
      </div>
      <div className="sc-bars">
        {bars.map(([label, v, w]) => (
          <div key={label}>
            <div className="row between small"><span>{label} <span className="muted">({w})</span></span><b>{v}</b></div>
            <div className="bar"><i style={{ width: `${v}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="sc-foot">
        <div><div className="small muted">Suggested sports</div>
          <div>{sports.length ? sports.join(", ") : "Not enough tests completed yet"}</div></div>
        <div><div className="small muted">Badges</div>
          <div className="chips">{badges.length ? badges.map((b) => <span className="chip" key={b}>{b}</span>) : "None yet"}</div></div>
      </div>
      <p className="small muted">Illustrative application score. Not a medical measurement and not a verdict on athletic talent.</p>
    </article>
  );
}
