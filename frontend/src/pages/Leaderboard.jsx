import { useEffect, useState } from "react";
import { Medal, Trophy } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { errMsg } from "../services/api.js";

const initials = (name) =>
  name.replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

export default function Leaderboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState("athletes");
  const [college, setCollege] = useState("");
  const [district, setDistrict] = useState("");
  const [data, setData] = useState(null);
  const [filters, setFilters] = useState({ colleges: [], districts: [] });
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    const path = tab === "athletes" ? "/leaderboard" : `/leaderboard/${tab === "colleges" ? "college" : "district"}`;
    const params = tab === "athletes" ? { college, district } : tab === "colleges" ? { district } : {};
    api.get(path, { params })
      .then((r) => { setData(r.data); if (r.data.filters) setFilters(r.data.filters); })
      .catch((e) => setError(errMsg(e)));
  }, [tab, college, district]);

  const rows = data?.entries || [];
  const topThree = tab === "athletes" ? rows.slice(0, 3) : [];

  return (
    <div className="container section stack">
      <div className="row between wrap gap">
        <div>
          <h1>Leaderboard</h1>
          <p className="muted">Compare verified best scores across athletes, colleges, and districts.</p>
        </div>
        <div className="tabs" role="tablist">
          {[["athletes", "Athletes"], ["colleges", "Colleges"], ["districts", "Districts"]].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "tab on" : "tab"} onClick={() => setTab(k)}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {(tab === "athletes" || tab === "colleges") && (
        <div className="row gap wrap">
          {tab === "athletes" && (
            <label className="field inline">College
              <select value={college} onChange={(e) => setCollege(e.target.value)}>
                <option value="">All colleges</option>
                {filters.colleges.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          )}
          <label className="field inline">District
            <select value={district} onChange={(e) => setDistrict(e.target.value)}>
              <option value="">All districts</option>
              {filters.districts.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
      )}

      {error && <div className="alert error">{error}</div>}

      {topThree.length > 0 && (
        <div className="podium">
          {topThree.map((r) => (
            <div key={r.user_id} className={`card podium-card interactive rank-${r.rank}`}>
              <div className="podium-rank row gap" style={{ justifyContent: "center" }}>
                {r.rank === 1 ? <Trophy size={20} /> : <Medal size={18} />} #{r.rank}
              </div>
              <div className="avatar" style={{ margin: "0 auto .65rem" }}>{initials(r.name)}</div>
              <h3>{r.name} {r.user_id === user.id && <span className="chip green">You</span>}</h3>
              <p className="muted small">{r.college} · {r.district}</p>
              <div className="podium-score">{r.best_score}</div>
              <span className="muted small">{r.assessments} assessments</span>
            </div>
          ))}
        </div>
      )}

      <div className="card table-wrap">
        {!data ? (
          <div className="center-note"><div className="spinner" /></div>
        ) : rows.length === 0 ? (
          <p className="muted">No results for this filter yet. Save an assessment to appear here.</p>
        ) : tab === "athletes" ? (
          <table className="table">
            <thead>
              <tr><th>Rank</th><th>Athlete</th><th>College</th><th>District</th><th>Best score</th><th>Assessments</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.user_id} className={r.user_id === user.id ? "me" : ""}>
                  <td><b>#{r.rank}</b></td>
                  <td>
                    <div className="row gap">
                      <div className="sidebar-avatar" style={{ width: 28, height: 28, fontSize: ".75rem" }}>{initials(r.name)}</div>
                      <span>{r.name}</span>
                      {r.user_id === user.id && <span className="chip green">You</span>}
                    </div>
                  </td>
                  <td>{r.college}</td>
                  <td>{r.district}</td>
                  <td><b>{r.best_score}</b></td>
                  <td>{r.assessments}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Rank</th><th>{tab === "colleges" ? "College" : "District"}</th><th>Athletes</th><th>Average best</th><th>Top score</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.college || r.district}>
                  <td><b>#{r.rank}</b></td>
                  <td>{r.college || r.district}</td>
                  <td>{r.athletes}</td>
                  <td><b>{r.average_best}</b></td>
                  <td>{r.top_score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {data && <p className="small muted">Ranking rule: {data.rule}</p>}

      {tab === "athletes" && rows.length > 0 && (() => {
        const me = rows.find((r) => r.user_id === user.id);
        return (
          <div className="card">
            <h2>Milestone targets</h2>
            <div className="grid g3">
              <div className="card">
                <span className={`chip ${me && me.assessments >= 1 ? "green" : ""}`}>{me && me.assessments >= 1 ? "Unlocked" : "Locked"}</span>
                <h3 className="mt-sm">First Assessment</h3>
                <p className="muted small">Complete and save your first AI-verified fitness test.</p>
              </div>
              <div className="card">
                <span className={`chip ${me && me.best_score >= 70 ? "green" : ""}`}>{me && me.best_score >= 70 ? "Unlocked" : "Locked"}</span>
                <h3 className="mt-sm">Strong Performer (70+)</h3>
                <p className="muted small">Achieve a verified fitness score of 70 or higher.</p>
              </div>
              <div className="card">
                <span className={`chip ${me && me.best_score >= 85 ? "green" : ""}`}>{me && me.best_score >= 85 ? "Unlocked" : "Locked"}</span>
                <h3 className="mt-sm">Elite Tier (85+)</h3>
                <p className="muted small">Reach the Excellent performance category (85+).</p>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
