import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity, ArrowRight, Award, BarChart3, CheckCircle2, Cpu,
  Gauge, LineChart, ScanLine, ShieldCheck, Sparkles, TrendingUp, Zap,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { EXERCISES } from "../ai/exercises.js";

const REVEAL = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.45, ease: "easeOut" },
};

const STORY_STEPS = [
  ["01 · THE PROBLEM", "Traditional testing leaves talent unseen", "Manual fitness testing requires trained assessors and stopwatches. Athletes in smaller towns rarely get objective evaluation."],
  ["02 · THE TECHNOLOGY", "Computer vision in your browser", "MediaPipe Pose Landmarker extracts 33 skeletal coordinates in real time—no cloud video upload, no special hardware."],
  ["03 · THE PROCESS", "Guided capture & strict validation", "A live countdown, joint-angle gauge, and biomechanics state machine verify every repetition from start to finish."],
  ["04 · THE INTELLIGENCE", "Transparent 0–100 scoring", "The server recalculates Repetition (40%), Form (30%), and Consistency (30%) so every score is tamper-proof and repeatable."],
  ["05 · THE RESULTS", "Actionable athlete analytics", "Track personal trends, earn milestone badges, export CSV reports, and compare scores on college & district leaderboards."],
];

const FEATURES = [
  {
    id: "pose",
    icon: Cpu,
    title: "AI Pose Estimation",
    desc: "Extracts 33 full-body landmarks at live camera frame rates using MediaPipe Pose Landmarker.",
    metric: "33 Landmarks · Local WebGL/CPU",
    detail: "Pixel-space angle geometry adapts to any screen aspect ratio and camera distance without calibration markers.",
  },
  {
    id: "reps",
    icon: CheckCircle2,
    title: "Intelligent Repetition Counting",
    desc: "State machines verify full range of motion before counting—half reps and rushed reps are automatically flagged.",
    metric: "5-Phase Biomechanical State Machine",
    detail: "Waiting → Ready → Descent/Load → Target Depth → Recovery. A rep only counts after returning cleanly to start.",
  },
  {
    id: "tracking",
    icon: Activity,
    title: "Real-Time Movement Tracking",
    desc: "Instant skeleton overlay highlights the active joint chain in blue, amber, or neon lime as you hit target depth.",
    metric: "< 30ms Frame Feedback",
    detail: "Automatic left/right side selection picks the clearest visible limb profile and pauses safely if tracking is lost.",
  },
  {
    id: "form",
    icon: Gauge,
    title: "Exercise Form Analysis",
    desc: "Measures joint angles and vertical displacement to score movement quality alongside raw repetition counts.",
    metric: "60% Completion + 40% Depth Quality",
    detail: "Every valid repetition records its peak depth/lift and cycle duration for post-test biomechanical inspection.",
  },
  {
    id: "scoring",
    icon: Award,
    title: "Athlete Performance Scoring",
    desc: "Balanced scoring rewards volume, technique, and pacing consistency equally across all four standardized tests.",
    metric: "Server-Verified 0–100 Scale",
    detail: "Client previews match backend scoring formulas; official scores are always recalculated and stored by Flask.",
  },
  {
    id: "progress",
    icon: TrendingUp,
    title: "Fitness Progress Monitoring",
    desc: "Interactive trend charts, exercise comparisons, CSV report exports, and college/district leaderboards.",
    metric: "Full History & CSV Export",
    detail: "Rule-based sport suggestions unlock automatically as you complete assessments across strength, power, and speed.",
  },
];

const TEST_IMAGES = {
  squat: "/images/test-squat.jpg",
  situp: "/images/test-situp.jpg",
  jump: "/images/test-jump.jpg",
  run: "/images/test-run.jpg",
};

const TEST_LEVEL = {
  squat: "Lower Body · Beginner",
  situp: "Core · Beginner",
  jump: "Explosive Power · Intermediate",
  run: "Speed & Agility · Intermediate",
};

export default function Home() {
  const { user } = useAuth();
  const [activeFeat, setActiveFeat] = useState(0);
  const startTo = user ? "/tests" : "/register";
  const feat = FEATURES[activeFeat];
  const FeatIcon = feat.icon;

  return (
    <>
      {/* 1. CINEMATIC HERO */}
      <section className="hero-banner">
        <div className="hero-bg" style={{ backgroundImage: "url(/images/hero-athlete.jpg)" }} />
        <div className="hero-overlay" />
        <div className="container hero-grid">
          <motion.div
            className="hero-copy"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
          >
            <span className="eyebrow"><Sparkles size={14} /> AI Sports Performance Laboratory</span>
            <h1 className="editorial">
              YOUR BODY.<br />
              YOUR POWER.<br />
              <span className="text-gradient">YOUR DATA.</span>
            </h1>
            <p className="lead">
              Redefining athletic performance through artificial intelligence and intelligent movement analysis.
            </p>
            <div className="row gap wrap mt-sm">
              <Link className="btn btn-accent btn-lg" to={startTo}>
                START YOUR JOURNEY <ArrowRight size={18} />
              </Link>
              <a className="btn btn-ghost btn-lg" href="#platform">EXPLORE PLATFORM</a>
            </div>
          </motion.div>

          <motion.div
            className="hero-media"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <div className="hero-photo-frame">
              <img src="/images/hero-athlete.jpg" alt="Athlete sprinting in performance lab" />
            </div>
            <motion.div
              className="float-card tl"
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              <div className="icon-box green" style={{ marginBottom: 0 }}><ScanLine size={20} /></div>
              <div>
                <b>AI Motion Tracking</b>
                <span>33-point MediaPipe skeleton</span>
              </div>
            </motion.div>
            <motion.div
              className="float-card br"
              animate={{ y: [0, 6, 0] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
            >
              <div className="icon-box" style={{ marginBottom: 0 }}><LineChart size={20} /></div>
              <div>
                <b>Performance Intelligence</b>
                <span>Real-time assessment & scoring</span>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* 2. SCROLL-BASED STORYTELLING */}
      <section id="platform" className="container section">
        <motion.div className="section-head" {...REVEAL}>
          <span className="chip green">Platform Architecture</span>
          <h2 className="editorial mt-sm">From raw camera frames to verified intelligence</h2>
          <p className="muted narrow">Every stage is built for accuracy, transparency, and zero-setup accessibility.</p>
        </motion.div>
        <div className="grid g3">
          {STORY_STEPS.map(([kicker, title, desc], idx) => (
            <motion.div
              className="card interactive"
              key={kicker}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.38, delay: idx * 0.06 }}
            >
              <span className="small" style={{ color: "var(--green)", fontWeight: 700 }}>{kicker}</span>
              <h3 className="mt-sm">{title}</h3>
              <p className="muted small">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3. INTERACTIVE FEATURE SHOWCASE */}
      <section id="technology" className="container section">
        <motion.div className="section-head" {...REVEAL}>
          <span className="chip">Core Technology</span>
          <h2 className="editorial mt-sm">Interactive AI Motion Engine</h2>
          <p className="muted narrow">Explore how SPORTIQ AI measures, validates, and scores athletic movement.</p>
        </motion.div>
        <div className="feature-showcase">
          <div className="feature-tab-list">
            {FEATURES.map((f, idx) => {
              const Icon = f.icon;
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`feature-tab-btn${activeFeat === idx ? " active" : ""}`}
                  onClick={() => setActiveFeat(idx)}
                >
                  <div className={`icon-box${activeFeat === idx ? " green" : ""}`} style={{ marginBottom: 0, flexShrink: 0 }}>
                    <Icon size={18} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700 }}>{f.title}</div>
                    <div className="muted small">{f.metric}</div>
                  </div>
                </button>
              );
            })}
          </div>
          <motion.div
            key={feat.id}
            className="card"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "2rem" }}
          >
            <div>
              <div className="icon-box green"><FeatIcon size={22} /></div>
              <span className="chip green">{feat.metric}</span>
              <h2 className="mt-md">{feat.title}</h2>
              <p className="lead" style={{ fontSize: "1.08rem" }}>{feat.desc}</p>
              <p className="muted">{feat.detail}</p>
            </div>
            <div className="row between wrap gap mt-md" style={{ paddingTop: "1rem", borderTop: "1px solid var(--line)" }}>
              <span className="small muted row gap"><ShieldCheck size={16} color="#B7F34A" /> 100% On-device video privacy</span>
              <Link className="btn btn-primary" to={startTo}>Try Live Motion Lab <ArrowRight size={16} /></Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 4. FULL-IMAGE FITNESS TESTS */}
      <section id="fitness-tests" className="container section">
        <motion.div className="section-head row between wrap gap" {...REVEAL}>
          <div>
            <span className="chip green">Assessments</span>
            <h2 className="editorial mt-sm">Standardized Fitness Tests</h2>
            <p className="muted narrow">Four AI-powered movement assessments calibrated for laptops and smartphones.</p>
          </div>
          <Link className="btn btn-ghost" to={startTo}>Open Test Lab <ArrowRight size={16} /></Link>
        </motion.div>
        <div className="grid g4">
          {Object.values(EXERCISES).map((ex) => (
            <article className="test-hero-card" key={ex.id}>
              <img src={TEST_IMAGES[ex.id]} alt={ex.name} />
              <div className="test-hero-overlay" />
              <div className="test-hero-content">
                <div className="chips">
                  <span className="chip green">{TEST_LEVEL[ex.id]}</span>
                  {!ex.available && <span className="chip amber">Coming Soon</span>}
                </div>
                <h3 style={{ fontSize: "1.35rem", margin: 0 }}>{ex.name}</h3>
                <p className="muted small" style={{ margin: 0 }}>{ex.instructions}</p>
                <div className="row between mt-sm">
                  <span className="small muted">{ex.duration}s</span>
                  {ex.available ? (
                    <Link className="btn btn-primary" to={user ? `/assessment?type=${ex.id}` : "/register"}>
                      Start <ArrowRight size={15} />
                    </Link>
                  ) : (
                    <span className="chip amber">Coming Soon</span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 5. CTA */}
      <section className="container section">
        <motion.div
          className="card row between wrap gap"
          style={{ padding: "2.25rem", background: "linear-gradient(135deg, rgba(57,123,255,0.16), rgba(18,28,42,0.92))", borderColor: "rgba(183,243,74,0.3)" }}
          {...REVEAL}
        >
          <div>
            <span className="chip green"><Zap size={13} /> Ready to benchmark</span>
            <h2 className="editorial mt-sm" style={{ marginBottom: ".25rem" }}>Your Performance. Our Intelligence.</h2>
            <p className="muted" style={{ margin: 0 }}>Start an AI-guided assessment in under 60 seconds with your device camera.</p>
          </div>
          <Link className="btn btn-accent btn-lg" to={startTo}>
            Start Your Assessment <ArrowRight size={18} />
          </Link>
        </motion.div>
      </section>
    </>
  );
}
