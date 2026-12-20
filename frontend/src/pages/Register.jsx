import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { errMsg, fieldErrors } from "../services/api.js";

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "", college: "", district: "", age: "" });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setFields({});
    if (form.password !== form.confirmPassword) {
      setFields({ confirmPassword: "Passwords do not match." });
      return;
    }
    setBusy(true);
    try {
      const { confirmPassword: _, ...payload } = form;
      await register({ ...payload, age: Number(payload.age) });
      nav("/tests", { replace: true });
    } catch (err) {
      setError(errMsg(err));
      setFields(fieldErrors(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-split">
      <div className="auth-visual">
        <img src="/images/test-jump.jpg" alt="Athlete performing vertical jump" />
        <div className="auth-visual-overlay" />
        <div className="auth-visual-copy">
          <span className="chip green">Get Started</span>
          <h2 className="mt-sm">Build your verified athletic profile.</h2>
          <p className="muted">Track your reps, form quality, and consistency across four AI-guided fitness tests. Video never leaves your device.</p>
        </div>
      </div>

      <div className="auth-pane">
        <div className="auth-box">
          <h1>Create athlete account</h1>
          <p className="muted">Start your AI fitness assessment in under a minute.</p>
          <form className="card form mt-md" onSubmit={submit} noValidate>
            {error && <div className="alert error" role="alert">{error}</div>}
            <label className="field">Full name
              <input type="text" placeholder="Priya Sharma" value={form.name} aria-invalid={!!fields.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
              {fields.name && <span className="field-error">{fields.name}</span>}
            </label>
            <label className="field">Email
              <input type="email" placeholder="athlete@example.com" value={form.email} aria-invalid={!!fields.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
              {fields.email && <span className="field-error">{fields.email}</span>}
            </label>
            <div className="grid g2" style={{ gridTemplateColumns: "1fr 1fr", gap: ".75rem" }}>
              <label className="field">Password
                <div className="input-wrap">
                  <input type={showPw ? "text" : "password"} autoComplete="new-password" placeholder="8+ chars, letter & number"
                    value={form.password} aria-invalid={!!fields.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  <button type="button" className="input-eye" onClick={() => setShowPw(!showPw)} aria-label={showPw ? "Hide password" : "Show password"}>
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {fields.password && <span className="field-error">{fields.password}</span>}
              </label>
              <label className="field">Confirm password
                <input type={showPw ? "text" : "password"} autoComplete="new-password" placeholder="Repeat password"
                  value={form.confirmPassword} aria-invalid={!!fields.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
                {fields.confirmPassword && <span className="field-error">{fields.confirmPassword}</span>}
              </label>
            </div>
            <div className="grid g2" style={{ gridTemplateColumns: "1fr 1fr", gap: ".75rem" }}>
              <label className="field">College / Club
                <input type="text" placeholder="PSG Tech" value={form.college} aria-invalid={!!fields.college}
                  onChange={(e) => setForm({ ...form, college: e.target.value })} />
                {fields.college && <span className="field-error">{fields.college}</span>}
              </label>
              <label className="field">District
                <input type="text" placeholder="Coimbatore" value={form.district} aria-invalid={!!fields.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })} />
                {fields.district && <span className="field-error">{fields.district}</span>}
              </label>
            </div>
            <label className="field">Age
              <input type="number" placeholder="20" value={form.age} aria-invalid={!!fields.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })} />
              {fields.age && <span className="field-error">{fields.age}</span>}
            </label>
            <button className="btn btn-primary btn-lg" disabled={busy}>
              <UserPlus size={18} /> {busy ? "Creating account…" : "Create account"}
            </button>
            <p className="small muted center">Already registered? <Link to="/login">Log in</Link></p>
          </form>
        </div>
      </div>
    </div>
  );
}
