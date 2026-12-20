import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Activity, BarChart3, Calendar, Compass, Dumbbell, History,
  Home as HomeIcon, LayoutDashboard, LogOut, Menu, Sparkles, Trophy, User, X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

const SIDEBAR_LINKS = [
  ["/dashboard", "Overview", LayoutDashboard],
  ["/sports", "Select Sport", Compass],
  ["/tests", "Fitness Tests", Dumbbell],
  ["/assessment", "Live Assessment", Activity],
  ["/analysis", "Fitness Analysis", Sparkles],
  ["/workouts", "Workout Plan", Calendar],
  ["/history", "History", History],
  ["/reports", "Reports", BarChart3],
  ["/leaderboard", "Leaderboard", Trophy],
  ["/profile", "My Profile", User],
];

export function Logo() {
  return (
    <span className="logo">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <circle cx="13" cy="13" r="12" fill="none" stroke="#3B82F6" strokeWidth="2" />
        <path d="M7 19 L13 7 L19 19" fill="none" stroke="#A3E635" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      SPORTIQ <span>AI</span>
    </span>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  const close = () => setOpen(false);

  const isPublic = !user || loc.pathname === "/";

  if (isPublic) {
    return (
      <header className="topnav no-print">
        <div className="container topnav-inner">
          <Link to="/" onClick={close} aria-label="SPORTIQ AI home"><Logo /></Link>
          <button className="nav-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Toggle menu">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <nav className={open ? "topnav-links open" : "topnav-links"}>
            <NavLink to="/" end onClick={close}>Home</NavLink>
            <a href="/#platform" onClick={close}>Platform</a>
            <a href="/#fitness-tests" onClick={close}>Fitness Tests</a>
            <a href="/#technology" onClick={close}>Technology</a>
            <Link to="/leaderboard" onClick={close}>Leaderboard</Link>
            {user ? (
              <Link to="/dashboard" className="btn btn-primary" onClick={close}>Dashboard</Link>
            ) : (
              <>
                <NavLink to="/login" onClick={close}>Login</NavLink>
                <Link to="/register" className="btn btn-accent" onClick={close}>Get Started</Link>
              </>
            )}
          </nav>
        </div>
      </header>
    );
  }

  const initials = user.name
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <aside className="sidebar no-print">
      <div className="sidebar-head">
        <Link to="/dashboard" onClick={close} aria-label="SPORTIQ AI dashboard"><Logo /></Link>
        <button className="nav-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Toggle menu">
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      <nav className={open ? "sidebar-nav open" : "sidebar-nav"}>
        <div className="sidebar-links">
          <NavLink to="/" end onClick={close}><HomeIcon size={18} /> Home</NavLink>
          {SIDEBAR_LINKS.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} onClick={close}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </div>
        <div className="sidebar-foot">
          <div className="sidebar-user">
            <div className="sidebar-avatar">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div className="small" style={{ fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user.name}</div>
              <div className="muted" style={{ fontSize: "0.75rem" }}>{user.role === "admin" ? "Administrator" : "Athlete"}</div>
            </div>
          </div>
          <button className="btn btn-ghost sidebar-btn" onClick={() => { logout(); close(); nav("/"); }}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </nav>
    </aside>
  );
}
