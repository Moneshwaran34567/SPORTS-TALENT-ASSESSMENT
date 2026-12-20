import { useEffect, useState } from "react";
import { Award, Edit3, Save, X } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import StatCard from "../components/StatCard.jsx";
import api, { errMsg, fieldErrors } from "../services/api.js";

const initials = (name) =>
  name.replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

export default function Profile() {
  const { refresh } = useAuth();
  const [data, setData] = useState(null);
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({});
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});
  const [saved, setSaved] = useState(false);

  const load = () => api.get("/profile").then((r) => setData(r.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, []);

  if (!data) {
    return <div className="center-note">{error || <><div className="spinner" /><p className="mt-sm">Loading profile…</p></>}</div>;
  }

  const u = data.user;
  const p = u.profile;

  const startEdit = () => {
    setForm({ name: u.name, age: p?.age ?? "", college: p?.college ?? "", district: p?.district ?? "" });
    setEdit(true);
    setSaved(false);
  };

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setFields({});
    try {
      const r = await api.put("/profile", { ...form, age: Number(form.age) });
      setData(r.data);
      await refresh();
      setEdit(false);
      setSaved(true);
    } catch (err) {
      setError(errMsg(err));
      setFields(fieldErrors(err));
    }
  };

  return (
    <div className="container section stack">
      <div className="card row between wrap gap">
        <div className="row gap">
          <div className="avatar" style={{ width: 68, height: 68, fontSize: "1.6rem" }}>{initials(u.name)}</div>
          <div>
            <h1 style={{ fontSize: "2rem", marginBottom: ".15rem" }}>{u.name}</h1>
            <p className="muted small" style={{ margin: 0 }}>{u.email}</p>
            {p && <p className="muted small" style={{ margin: ".2rem 0 0" }}>{p.college} · {p.district} · Age {p.age}</p>}
          </div>
        </div>
        {p && !edit && (
          <button className="btn btn-ghost" onClick={startEdit}><Edit3 size={16} /> Edit profile</button>
        )}
      </div>

      {saved && <div className="alert success">Profile updated successfully.</div>}

      <div className="grid g3">
        <StatCard label="Assessments completed" value={data.assessment_count} />
        <StatCard label="Best fitness score" value={data.best_score} />
        <StatCard label="Badges earned" value={data.achievements.length} />
      </div>

      <div className="card">
        <h2>Personal information</h2>
        {!edit ? (
          <dl className="kv">
            <div><dt>Full Name</dt><dd>{u.name}</dd></div>
            <div><dt>Email</dt><dd>{u.email}</dd></div>
            {p && (
              <>
                <div><dt>College / Club</dt><dd>{p.college}</dd></div>
                <div><dt>District</dt><dd>{p.district}</dd></div>
                <div><dt>Age</dt><dd>{p.age}</dd></div>
              </>
            )}
          </dl>
        ) : (
          <form className="form" onSubmit={save} noValidate>
            {error && <div className="alert error" role="alert">{error}</div>}
            <div className="grid g2">
              {[["name", "Full name"], ["college", "College / Club"], ["district", "District"], ["age", "Age"]].map(([k, l]) => (
                <label className="field" key={k}>{l}
                  <input value={form[k]} type={k === "age" ? "number" : "text"} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                  {fields[k] && <span className="field-error">{fields[k]}</span>}
                </label>
              ))}
            </div>
            <div className="row gap">
              <button className="btn btn-primary"><Save size={16} /> Save changes</button>
              <button type="button" className="btn btn-ghost" onClick={() => setEdit(false)}><X size={16} /> Cancel</button>
            </div>
          </form>
        )}
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="row gap" style={{ marginBottom: ".75rem" }}>
            <Award size={20} color="#A3E635" />
            <h2 style={{ margin: 0 }}>Earned badges</h2>
          </div>
          {data.achievements.length ? (
            <div className="chips">
              {data.achievements.map((a) => <span className="chip green" key={a.badge_name}>{a.badge_name}</span>)}
            </div>
          ) : (
            <p className="muted">Complete a test to earn your first badge.</p>
          )}
        </div>

        <div className="card">
          <h2>Recent fitness history</h2>
          {data.recent.length ? (
            <ul className="plain">
              {data.recent.map((a) => (
                <li key={a.id} className="row between">
                  <span>{new Date(a.assessment_date).toLocaleDateString()} · <b>{a.exercise_type}</b></span>
                  <span className="muted small">{a.result.valid_reps} reps · score <b>{a.result.final_score}</b></span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No assessments yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
