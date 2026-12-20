import { Link, Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Profile from "./pages/Profile.jsx";
import SportSelection from "./pages/SportSelection.jsx";
import FitnessTests from "./pages/FitnessTests.jsx";
import Assessment from "./pages/Assessment.jsx";
import FitnessAnalysis from "./pages/FitnessAnalysis.jsx";
import WorkoutPlan from "./pages/WorkoutPlan.jsx";
import LiveWorkout from "./pages/LiveWorkout.jsx";
import AssessmentHistory from "./pages/AssessmentHistory.jsx";
import Results from "./pages/Results.jsx";
import Leaderboard from "./pages/Leaderboard.jsx";
import Reports from "./pages/Reports.jsx";

const guard = (el) => <ProtectedRoute>{el}</ProtectedRoute>;

export default function App() {
  const { user } = useAuth();
  const loc = useLocation();
  const hasSidebar = !!user && loc.pathname !== "/";

  return (
    <div className={hasSidebar ? "app-shell" : "app-content"}>
      <Navbar />
      <div className="app-content">
        <main className="app-main page-enter" key={loc.pathname}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/dashboard" element={guard(<Dashboard />)} />
            <Route path="/profile" element={guard(<Profile />)} />
            <Route path="/sports" element={guard(<SportSelection />)} />
            <Route path="/tests" element={guard(<FitnessTests />)} />
            <Route path="/assessment" element={guard(<Assessment />)} />
            <Route path="/analysis" element={guard(<FitnessAnalysis />)} />
            <Route path="/workouts" element={guard(<WorkoutPlan />)} />
            <Route path="/workout-session" element={guard(<LiveWorkout />)} />
            <Route path="/history" element={guard(<AssessmentHistory />)} />
            <Route path="/results/:id" element={guard(<Results />)} />
            <Route path="/leaderboard" element={guard(<Leaderboard />)} />
            <Route path="/reports" element={guard(<Reports />)} />
            <Route path="/reports/:id" element={guard(<Reports />)} />
            <Route path="*" element={<div className="container section"><h1>Page not found</h1><Link to="/">Back to home</Link></div>} />
          </Routes>
        </main>
        <footer className="footer no-print">
          <div className="container footer-inner">
            <div>
              <strong className="logo">SPORTIQ <span>AI</span></strong>
              <p className="small muted">AI-Powered Sports Talent Assessment · MediaPipe Pose · Flask & React · © {new Date().getFullYear()} SPORTIQ AI</p>
            </div>
            <div className="footer-links small">
              <Link to="/">Home</Link>
              <a href="/#features">Features</a>
              <Link to="/tests">Fitness Tests</Link>
              <Link to="/leaderboard">Leaderboard</Link>
              <Link to="/dashboard">Dashboard</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
