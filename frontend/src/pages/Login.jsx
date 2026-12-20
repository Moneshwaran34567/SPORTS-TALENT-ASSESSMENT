import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { errMsg } from "../services/api.js";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(form);
      nav(loc.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-split">
      <div className="auth-visual">
        <img src="/images/hero-athlete.jpg" alt="Athlete training" />
        <div className="auth-visual-overlay" />
        <div className="auth-visual-copy">
          <span className="chip green">SPORTIQ AI Platform</span>
          <h2 className="mt-sm">Precision movement analytics from any camera.</h2>
          <p className="muted">Sign in to access your athlete dashboard, live AI assessments, scorecards, and leaderboards.</p>
        </div>
      </div>

      <div className="auth-pane">
        <div className="auth-box">
          <h1>Welcome back</h1>
          <p className="muted">Log in to your SPORTIQ AI athlete account.</p>
          <form className="card form mt-md" onSubmit={submit}>
            {error && <div className="alert error" role="alert">{error}</div>}
            <label className="field">Email
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="athlete@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label className="field">Password
              <div className="input-wrap">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button type="button" className="input-eye" onClick={() => setShowPw(!showPw)} aria-label={showPw ? "Hide password" : "Show password"}>
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            <button className="btn btn-primary btn-lg" disabled={busy}>
              <LogIn size={18} /> {busy ? "Logging in…" : "Log in"}
            </button>
            <p className="small muted center">
              New to SPORTIQ AI? <Link to="/register">Create an athlete account</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
