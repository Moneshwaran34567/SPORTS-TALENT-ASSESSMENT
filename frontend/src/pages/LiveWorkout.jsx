import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Pause, Play, ShieldAlert, SkipForward, Timer } from "lucide-react";
import CameraView from "../components/CameraView.jsx";
import PoseOverlay from "../components/PoseOverlay.jsx";
import { EXERCISES } from "../ai/exercises.js";
import { detectPose, loadPoseDetector } from "../ai/poseDetector.js";
import api, { errMsg } from "../services/api.js";

export default function LiveWorkout() {
  const [params] = useSearchParams();
  const planId = Number(params.get("planId"));
  const dayName = params.get("day") || "Monday";
  const exName = params.get("exercise") || "";

  const [ex, setEx] = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [error, setError] = useState("");

  // Camera & MediaPipe state
  const [cameraOn, setCameraOn] = useState(false);
  const [video, setVideo] = useState(null);
  const [model, setModel] = useState({ state: "loading" });
  const [phase, setPhase] = useState("ready"); // ready | active | rest | verified
  const [paused, setPaused] = useState(false);
  const [currentSet, setCurrentSet] = useState(1);
  const [restLeft, setRestLeft] = useState(0);
  const [live, setLive] = useState({ visible: false, angle: null });
  const [snap, setSnap] = useState(null);
  const [totals, setTotals] = useState({ reps: 0, seconds: 0, sets: 0 });
  const [saving, setSaving] = useState(false);
  const [verifiedRecord, setVerifiedRecord] = useState(null);

  // Manual / Guided timer state
  const [manualRunning, setManualRunning] = useState(false);
  const [manualSec, setManualSec] = useState(0);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [fallbackReps, setFallbackReps] = useState("");

  const landmarkerRef = useRef(null);
  const analyzerRef = useRef(null);
  const overlayRef = useRef(null);
  const setStartRef = useRef(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const finishingSetRef = useRef(false);

  useEffect(() => {
    api.get("/workouts/plan")
      .then((r) => {
        const plan = r.data.plan;
        if (!plan || plan.id !== planId) {
          setError("Workout plan not found.");
          return;
        }
        const dayObj = plan.weekly_schedule.find((d) => d.day === dayName);
        const found = dayObj?.exercises?.find((item) => item.name === exName);
        if (!found) {
          setError("Exercise not found in this day's schedule.");
          return;
        }
        setEx(found);
        const meta = EXERCISES[found.exercise_type];
        if (found.verification_type === "camera" && meta?.make) {
          analyzerRef.current = meta.make();
        }
      })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoadingPlan(false));
  }, [planId, dayName, exName]);

  useEffect(() => {
    if (!ex || ex.verification_type !== "camera") return undefined;
    let alive = true;
    loadPoseDetector()
      .then((l) => { if (alive) { landmarkerRef.current = l; setModel({ state: "ready" }); } })
      .catch(() => { if (alive) setModel({ state: "error" }); });
    return () => { alive = false; };
  }, [ex]);

  const submitVerification = useCallback(async (mode, completedSets, verifiedReps, verifiedDuration, formScore = null) => {
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post("/workouts/verify", {
        plan_id: planId,
        day_name: dayName,
        exercise_name: ex.name,
        verification_mode: mode,
        target_sets: ex.target_sets || 1,
        completed_sets: completedSets,
        target_reps: ex.target_reps || 0,
        verified_reps: verifiedReps,
        verified_duration: verifiedDuration,
        form_score: formScore,
      });
      setVerifiedRecord(data.session);
      setPhase("verified");
      setCameraOn(false);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  }, [planId, dayName, ex]);

  const handleSetCompleted = useCallback((s, isHold) => {
    if (finishingSetRef.current || !ex) return;
    finishingSetRef.current = true;
    const setSec = Math.max(1, Math.round((performance.now() - setStartRef.current) / 1000));
    const gainedReps = isHold ? Math.round(s.holdSeconds) : s.valid;
    const nextTotals = {
      reps: totals.reps + gainedReps,
      seconds: totals.seconds + setSec,
      sets: totals.sets + 1,
    };
    setTotals(nextTotals);

    const targetSets = ex.target_sets || 1;
    if (currentSet >= targetSets) {
      const formScore = isHold
        ? s.stabilityScore
        : s.total > 0 ? Math.round((100 * s.valid) / s.total) : 100;
      submitVerification("camera_verified", nextTotals.sets, nextTotals.reps, nextTotals.seconds, formScore);
    } else {
      setPhase("rest");
      setRestLeft(ex.rest_seconds || 45);
    }
  }, [ex, currentSet, totals, submitVerification]);

  // Camera pose detection loop
  useEffect(() => {
    if (!video || model.state !== "ready" || !ex || ex.verification_type !== "camera") return undefined;
    const isHold = ex.exercise_type === "plank" || ex.exercise_type === "balance";
    let raf, lastTime = -1, lastUi = 0;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const an = analyzerRef.current;
      if (!an || video.readyState < 2 || video.currentTime === lastTime) return;
      lastTime = video.currentTime;
      const now = performance.now();
      let lms = null;
      try { lms = detectPose(landmarkerRef.current, video, now); } catch { return; }
      const w = video.videoWidth, h = video.videoHeight;

      if (phaseRef.current === "active" && !pausedRef.current) {
        const s = an.update(lms, w, h, now);
        const color = (s.phase === "bottom" || s.phase === "holding") ? "#B7F34A" : (s.phase === "down" || s.phase === "rising" || s.phase === "off") ? "#F59E0B" : "#397BFF";
        overlayRef.current?.draw(lms, video, { triple: s.side ? an.cfg.joints[s.side] : null, color });
        if (now - lastUi > 80) { lastUi = now; setSnap(s); }

        const target = ex.target_reps || 10;
        const reached = isHold ? s.holdSeconds >= target : s.valid >= target;
        if (reached) {
          handleSetCompleted(s, isHold);
        }
      } else {
        overlayRef.current?.draw(lms, video, { color: "#397BFF" });
        if (now - lastUi > 150) { lastUi = now; setLive(an.peek(lms, w, h)); }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [video, model.state, ex, handleSetCompleted]);

  // Rest timer between sets
  useEffect(() => {
    if (phase !== "rest") return undefined;
    const id = setInterval(() => {
      setRestLeft((r) => {
        if (r <= 1) {
          clearInterval(id);
          finishingSetRef.current = false;
          analyzerRef.current?.reset();
          setSnap(null);
          setCurrentSet((c) => c + 1);
          setStartRef.current = performance.now();
          setPhase("active");
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  // Guided manual timer
  useEffect(() => {
    if (!manualRunning) return undefined;
    const id = setInterval(() => setManualSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [manualRunning]);

  const startSet = () => {
    finishingSetRef.current = false;
    analyzerRef.current?.reset();
    setSnap(null);
    setPaused(false);
    setStartRef.current = performance.now();
    setPhase("active");
  };

  const skipRest = () => {
    finishingSetRef.current = false;
    analyzerRef.current?.reset();
    setSnap(null);
    setCurrentSet((c) => c + 1);
    setStartRef.current = performance.now();
    setPhase("active");
  };

  if (loadingPlan) return <div className="center-note"><div className="spinner" /><p className="mt-sm">Loading live workout…</p></div>;
  if (error && !ex) return <div className="container section"><div className="alert error">{error}</div><Link to="/workouts">← Back to Workout Plan</Link></div>;
  if (!ex) return null;

  if (phase === "verified" && verifiedRecord) {
    return (
      <div className="container section stack">
        <div className="card stack" style={{ maxWidth: 640, marginInline: "auto", textAlign: "center", padding: "2.25rem" }}>
          <CheckCircle2 size={48} color="#B7F34A" style={{ marginInline: "auto" }} />
          <h1>Workout Verified & Recorded!</h1>
          <span className={`chip ${verifiedRecord.verification_mode === "camera_verified" ? "green" : ""}`} style={{ marginInline: "auto" }}>
            {verifiedRecord.verification_mode === "camera_verified" ? "Camera Pose Verified" : "Manual Guided Verification"}
          </span>
          <p className="muted">
            <b>{verifiedRecord.exercise_name}</b> ({dayName}) — {verifiedRecord.completed_sets} / {verifiedRecord.target_sets} sets ·{" "}
            {verifiedRecord.verified_reps} verified reps/hold · {verifiedRecord.verified_duration}s
          </p>
          <div className="row gap wrap" style={{ justifyContent: "center" }}>
            <Link className="btn btn-accent" to="/workouts">Back to Daily Schedule</Link>
            <Link className="btn btn-ghost" to="/dashboard">Dashboard</Link>
          </div>
        </div>
      </div>
    );
  }

  const isCamera = ex.verification_type === "camera" && !fallbackMode;
  const isHold = ex.exercise_type === "plank" || ex.exercise_type === "balance";

  return (
    <div className="container section stack">
      <div className="row between wrap gap">
        <div>
          <Link to="/workouts" className="small muted row gap"><ArrowLeft size={14} /> Back to {dayName} Schedule</Link>
          <h1 className="editorial mt-sm">{ex.name}</h1>
          <p className="muted">{ex.purpose}</p>
        </div>
        <span className={`chip ${isCamera ? "green" : ""}`}>
          {isCamera ? "Live Camera Verification" : "Guided Activity Timer"}
        </span>
      </div>

      {error && <div className="alert error">{error}</div>}

      {isCamera ? (
        <div className="assess-grid">
          <div>
            <CameraView on={cameraOn} onToggle={setCameraOn} onVideoReady={setVideo}>
              {({ mirrored }) => (
                <>
                  <PoseOverlay ref={overlayRef} mirrored={mirrored} />
                  <div className={`chip-float ${(phase === "active" ? snap?.visible : live.visible) ? "ok" : "warn"}`}>
                    {(phase === "active" ? snap?.visible : live.visible) ? "Body detected" : "Full body not visible"}
                  </div>
                  {phase === "active" && (
                    <div className="timer-float">Set {currentSet}/{ex.target_sets}</div>
                  )}
                  {phase === "rest" && (
                    <div className="countdown" style={{ fontSize: "3.2rem", textAlign: "center" }}>
                      <div>
                        <div>REST {restLeft}s</div>
                        <button className="btn btn-accent mt-sm" onClick={skipRest} style={{ fontSize: "1rem" }}>
                          <SkipForward size={16} /> Start Set {currentSet + 1}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CameraView>
          </div>

          <aside className="card hud">
            <div className="row between">
              <span className="chip">Set {currentSet} of {ex.target_sets}</span>
              <span className="chip green">Target: {ex.duration_or_reps}</span>
            </div>

            <div className="counters">
              <div className="big good">
                <b>{isHold ? `${snap?.holdSeconds ?? 0}s` : (snap?.valid ?? 0)}</b>
                <span>{isHold ? `Target ${ex.target_reps}s` : `Target ${ex.target_reps} reps`}</span>
              </div>
              <div className="big bad">
                <b>{isHold ? `${snap?.stabilityScore ?? 0}%` : (snap?.invalid ?? 0)}</b>
                <span>{isHold ? "Alignment" : "Incomplete"}</span>
              </div>
            </div>

            <div className="feedback" aria-live="polite">
              {phase === "ready"
                ? (model.state === "loading" ? "Loading MediaPipe Pose…" : "Start camera, then press Start Workout")
                : phase === "rest"
                  ? `Set ${currentSet} verified! Rest ${restLeft}s before next set.`
                  : paused
                    ? "Workout paused"
                    : snap?.feedback || ex.instructions}
            </div>

            <div className="small muted">
              <b>Instructions:</b> {ex.instructions}<br />
              <b>Safety:</b> {ex.safety_guidance}
            </div>

            {phase === "ready" && (
              <button className="btn btn-accent btn-lg" disabled={!video || model.state !== "ready"} onClick={startSet}>
                <Play size={18} /> Start Workout
              </button>
            )}
            {phase === "active" && (
              <button className="btn btn-ghost" onClick={() => setPaused(!paused)}>
                {paused ? <><Play size={16} /> Resume</> : <><Pause size={16} /> Pause</>}
              </button>
            )}

            <button
              type="button"
              className="link small muted"
              style={{ textAlign: "left" }}
              onClick={() => { setCameraOn(false); setFallbackMode(true); }}
            >
              Camera unavailable or failed? Switch to manual verification
            </button>
          </aside>
        </div>
      ) : (
        <div className="grid g2">
          <div className="card stack">
            <div className="row gap">
              <Timer size={22} color="#B7F34A" />
              <h2 style={{ margin: 0 }}>{fallbackMode ? "Manual Verification Fallback" : "Guided Activity Timer"}</h2>
            </div>
            <p className="muted small">
              {fallbackMode
                ? "Clearly labelled manual verification (not camera-verified). Enter your actual completed reps/seconds below."
                : "This exercise cannot be reliably verified by a single webcam. Use the guided timer below while performing the exercise, then record your verified duration."}
            </p>
            <div className="big good" style={{ padding: "1.5rem" }}>
              <b>{manualSec}s</b>
              <span>Elapsed Activity Time</span>
            </div>
            <div className="row gap wrap">
              <button className="btn btn-primary" onClick={() => setManualRunning(!manualRunning)}>
                {manualRunning ? <><Pause size={16} /> Pause Timer</> : <><Play size={16} /> Start Activity</>}
              </button>
              {fallbackMode && (
                <input
                  type="number"
                  min={1}
                  placeholder={`Completed ${isHold ? "seconds" : "reps"}`}
                  value={fallbackReps}
                  onChange={(e) => setFallbackReps(e.target.value)}
                  style={{ maxWidth: 180 }}
                />
              )}
              <button
                className="btn btn-accent"
                disabled={saving || (!fallbackMode && manualSec < 5) || (fallbackMode && (!fallbackReps || Number(fallbackReps) <= 0))}
                onClick={() => submitVerification(
                  "manual_verified",
                  ex.target_sets || 1,
                  fallbackMode ? Number(fallbackReps) : (ex.target_reps || 1),
                  Math.max(5, manualSec),
                  null,
                )}
              >
                {saving ? "Recording…" : "Verify & Record Activity"}
              </button>
            </div>
          </div>

          <div className="card stack">
            <h2>Exercise Guide</h2>
            <p><b>Target:</b> {ex.target_sets} × {ex.duration_or_reps} · Rest: {ex.rest}</p>
            <p className="muted">{ex.instructions}</p>
            <div className="alert info row gap" style={{ margin: 0 }}>
              <ShieldAlert size={18} style={{ flexShrink: 0 }} />
              <span><b>Safety:</b> {ex.safety_guidance}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
