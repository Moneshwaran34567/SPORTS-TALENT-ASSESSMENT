import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Pause, Play, RotateCcw, Save, Square } from "lucide-react";
import CameraView from "../components/CameraView.jsx";
import PoseOverlay from "../components/PoseOverlay.jsx";
import { EXERCISES } from "../ai/exercises.js";
import { detectPose, loadPoseDetector } from "../ai/poseDetector.js";
import { scorePreview } from "../ai/fitnessScorer.js";
import api, { errMsg } from "../services/api.js";

const MIN_SAVE_SECONDS = 20;
const FLASH = {
  valid: ["good", "Valid rep counted"],
  half: ["bad", "Incomplete. Not counted"],
  fast: ["bad", "Too fast. Not counted"],
};

function Gauge({ angle, cfg }) {
  const lo = 50, hi = 180;
  const pos = (a) => `${((hi - Math.min(hi, Math.max(lo, a))) / (hi - lo)) * 100}%`;
  return (
    <div className="gauge" aria-label="Joint angle gauge">
      <div className="gauge-zone" style={{ left: pos(cfg.flexedAngle), right: 0 }} />
      <div className="gauge-tick" style={{ left: pos(cfg.extendedAngle) }}><span>{cfg.extendedAngle}°</span></div>
      <div className="gauge-tick" style={{ left: pos(cfg.flexedAngle) }}><span>{cfg.flexedAngle}°</span></div>
      {angle != null && <div className="gauge-dot" style={{ left: pos(angle) }} />}
    </div>
  );
}

function MeasurementMode({ meta, type }) {
  const nav = useNavigate();
  const [val, setVal] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const num = Number(val);
    if (!Number.isFinite(num) || num < meta.min || num > meta.max) {
      setError(`Please enter a realistic value between ${meta.min} and ${meta.max} ${meta.unit}.`);
      return;
    }
    setError("");
    setSaving(true);
    try {
      const { data } = await api.post("/assessments", {
        exercise_type: type,
        duration: meta.duration,
        measurement_value: num,
      });
      nav(`/results/${data.assessment.id}`);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container section stack">
      <div>
        <span className="chip">Measurement Assessment</span>
        <h1 className="editorial mt-sm">{meta.name}</h1>
        <p className="muted narrow">{meta.instructions}</p>
      </div>
      <div className="grid g2">
        <form className="card form" onSubmit={submit}>
          <h2>Record your measurement</h2>
          {error && <div className="alert error" role="alert">{error}</div>}
          <label className="field">Measured Result ({meta.unit})
            <input
              type="number"
              step="0.1"
              min={meta.min}
              max={meta.max}
              placeholder={meta.placeholder}
              value={val}
              onChange={(e) => setVal(e.target.value)}
              required
            />
          </label>
          <button className="btn btn-accent btn-lg" disabled={saving}>
            <Save size={18} /> {saving ? "Saving…" : "Submit & Calculate Score"}
          </button>
        </form>
        <div className="card stack">
          <h2>Safety & Accuracy Guidelines</h2>
          <p className="muted small">{meta.camera}</p>
          <div className="alert info" style={{ margin: 0 }}>
            <b>Safe Stopping:</b> Never force a stretch, sprint, or endurance test if you feel sharp pain, dizziness, or chest discomfort.
          </div>
          <Link className="btn btn-ghost" to="/tests">Back to Fitness Tests</Link>
        </div>
      </div>
    </div>
  );
}

export default function Assessment() {
  const [params] = useSearchParams();
  const type = params.get("type") || "squat";
  const meta = EXERCISES[type];
  const nav = useNavigate();

  const [cameraOn, setCameraOn] = useState(false);
  const [video, setVideo] = useState(null);
  const [model, setModel] = useState({ state: "loading" });
  const [phase, setPhase] = useState("setup");
  const [paused, setPaused] = useState(false);
  const [duration, setDuration] = useState(meta?.duration || 60);
  const [timeLeft, setTimeLeft] = useState(meta?.duration || 60);
  const [count, setCount] = useState(3);
  const [live, setLive] = useState({ visible: false, angle: null });
  const [snap, setSnap] = useState(null);
  const [flash, setFlash] = useState(null);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [manualHold, setManualHold] = useState("");
  const [sportCheck, setSportCheck] = useState({ loading: true, allowed: true, sport: null });

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const landmarkerRef = useRef(null);
  const analyzerRef = useRef(null);
  const overlayRef = useRef(null);
  const startRef = useRef(0);
  const pausedAtRef = useRef(0);

  useEffect(() => {
    let active = true;
    api.get("/assessments/recommended")
      .then((r) => {
        if (!active) return;
        const sp = r.data.selected_sport;
        const allowedList = r.data.assessments || [];
        const isAllowed = !sp || allowedList.includes(type);
        setSportCheck({ loading: false, allowed: isAllowed, sport: sp });
        analyzerRef.current = isAllowed && meta?.make ? meta.make() : null;
      })
      .catch(() => {
        if (!active) return;
        setSportCheck({ loading: false, allowed: true, sport: null });
        analyzerRef.current = meta?.make ? meta.make() : null;
      });
    setDuration(meta?.duration || 60);
    setTimeLeft(meta?.duration || 60);
    setPhase("setup");
    setResult(null);
    setSnap(null);
    setSaveError("");
    return () => { active = false; };
  }, [type]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (meta?.mode === "measurement") return undefined;
    let alive = true;
    loadPoseDetector()
      .then((l) => { if (alive) { landmarkerRef.current = l; setModel({ state: "ready" }); } })
      .catch(() => { if (alive) setModel({ state: "error" }); });
    return () => { alive = false; };
  }, [meta?.mode]);

  useEffect(() => {
    if (!video || model.state !== "ready") return undefined;
    let raf, lastTime = -1, lastUi = 0, seenEvent = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const an = analyzerRef.current;
      if (!an || video.readyState < 2 || video.currentTime === lastTime) return;
      lastTime = video.currentTime;
      const now = performance.now();
      let lms = null;
      try { lms = detectPose(landmarkerRef.current, video, now); } catch { return; }
      const w = video.videoWidth, h = video.videoHeight;
      if (phaseRef.current === "running" && !pausedRef.current) {
        const s = an.update(lms, w, h, now);
        const color = (s.phase === "bottom" || s.phase === "holding") ? "#B7F34A" : (s.phase === "down" || s.phase === "rising" || s.phase === "off") ? "#F59E0B" : "#397BFF";
        overlayRef.current?.draw(lms, video, { triple: s.side ? an.cfg.joints[s.side] : null, color });
        if (now - lastUi > 80 || s.eventId !== seenEvent) { lastUi = now; seenEvent = s.eventId; setSnap(s); }
      } else {
        overlayRef.current?.draw(lms, video, { color: "#397BFF" });
        if (now - lastUi > 150) { lastUi = now; setLive(an.peek(lms, w, h)); }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [video, model.state]);

  useEffect(() => {
    const t = snap?.lastEvent?.type;
    if (!FLASH[t]) return undefined;
    setFlash(t);
    const id = setTimeout(() => setFlash(null), 1200);
    return () => clearTimeout(id);
  }, [snap?.eventId]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = useCallback(() => {
    const s = analyzerRef.current.snapshot();
    const effectiveNow = pausedRef.current ? pausedAtRef.current : performance.now();
    const elapsed = Math.min(duration, Math.round((effectiveNow - startRef.current) / 1000));
    setResult({ ...s, elapsed });
    overlayRef.current?.clear();
    setPaused(false);
    setPhase("finished");
    setCameraOn(false);
  }, [duration]);

  useEffect(() => {
    if (phase !== "countdown") return undefined;
    let n = 3;
    setCount(3);
    const id = setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearInterval(id);
        analyzerRef.current.reset();
        setSnap(null);
        setPaused(false);
        startRef.current = performance.now();
        setTimeLeft(duration);
        setPhase("running");
      } else setCount(n);
    }, 1000);
    return () => clearInterval(id);
  }, [phase, duration]);

  useEffect(() => {
    if (phase !== "running" || paused) return undefined;
    const id = setInterval(() => {
      const left = duration - (performance.now() - startRef.current) / 1000;
      setTimeLeft(Math.max(0, Math.ceil(left)));
      if (left <= 0) finish();
    }, 200);
    return () => clearInterval(id);
  }, [phase, paused, duration, finish]);

  if (!meta || !meta.available) {
    return (
      <div className="container section">
        <div className="alert info">Assessment not found. <Link to="/tests">Choose a test</Link></div>
      </div>
    );
  }

  if (sportCheck.loading) {
    return <div className="center-note"><div className="spinner" /><p className="mt-sm">Checking sport assessment plan…</p></div>;
  }

  if (!sportCheck.allowed) {
    return (
      <div className="container section stack">
        <div className="card center" style={{ padding: "2.25rem" }}>
          <h2>Assessment Not Assigned to {sportCheck.sport?.name}</h2>
          <p className="muted narrow" style={{ marginInline: "auto" }}>
            <b>{meta.name}</b> is not part of your selected sport's assessment plan. Only assessments relevant to {sportCheck.sport?.name} are enabled.
          </p>
          <div className="row gap wrap mt-md" style={{ justifyContent: "center" }}>
            <Link className="btn btn-accent" to="/tests">View {sportCheck.sport?.name} Assessments</Link>
            <Link className="btn btn-ghost" to="/sports">Change Sport</Link>
          </div>
        </div>
      </div>
    );
  }

  if (meta.mode === "measurement") {
    return <MeasurementMode meta={meta} type={type} />;
  }

  const isHold = meta.mode === "camera-hold";
  const cfg = analyzerRef.current?.cfg || meta.make().cfg;
  const running = phase === "running";
  const ready = !!video && model.state === "ready";
  const preview = !isHold && result && result.total > 0 ? scorePreview(type, result.elapsed, result.valid, result.invalid, result.reps) : null;
  const flashInfo = FLASH[flash];
  const visible = running ? snap?.visible : live.visible;

  const togglePause = () => {
    if (paused) {
      startRef.current += performance.now() - pausedAtRef.current;
      setPaused(false);
    } else {
      pausedAtRef.current = performance.now();
      setPaused(true);
    }
  };

  const retake = () => {
    setResult(null);
    setSnap(null);
    setSaveError("");
    setPaused(false);
    setPhase("setup");
    setCameraOn(true);
  };

  const save = async () => {
    setSaving(true);
    setSaveError("");
    try {
      const payload = isHold
        ? { exercise_type: type, measurement_value: result.holdSeconds, stability_score: result.stabilityScore }
        : {
            exercise_type: type,
            duration: result.elapsed,
            total_attempts: result.total,
            valid_reps: result.valid,
            invalid_reps: result.invalid,
            rep_depths: result.reps.map((r) => r.depth),
            rep_durations: result.reps.map((r) => r.duration),
          };
      const { data } = await api.post("/assessments", payload);
      nav(`/results/${data.assessment.id}`);
    } catch (e) { setSaveError(errMsg(e)); } finally { setSaving(false); }
  };

  const saveManualHold = async (e) => {
    e.preventDefault();
    const num = Number(manualHold);
    if (!Number.isFinite(num) || num < meta.min || num > meta.max) {
      setSaveError(`Enter hold seconds between ${meta.min} and ${meta.max}.`);
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const { data } = await api.post("/assessments", { exercise_type: type, measurement_value: num, stability_score: 85 });
      nav(`/results/${data.assessment.id}`);
    } catch (err) { setSaveError(errMsg(err)); } finally { setSaving(false); }
  };

  return (
    <div className="container section stack">
      <div className="row between wrap gap">
        <div>
          <h1>{meta.name}</h1>
          <p className="muted small">{meta.instructions}</p>
        </div>
        <span className="chip green">AI Motion Lab · MediaPipe Pose</span>
      </div>

      <div className="assess-grid">
        <div>
          <CameraView on={cameraOn} onToggle={setCameraOn} onVideoReady={setVideo}>
            {({ mirrored }) => (
              <>
                <PoseOverlay ref={overlayRef} mirrored={mirrored} />
                {flashInfo && <div className={`flash ${flashInfo[0]}`}><span>{flashInfo[1]}</span></div>}
                <div className={`chip-float ${visible ? "ok" : "warn"}`}>
                  {visible ? "Body detected" : "Full body not visible"}
                </div>
                {running && <div className="timer-float">{paused ? "PAUSED" : `${timeLeft}s`}</div>}
                {phase === "countdown" && <div className="countdown">{count}</div>}
              </>
            )}
          </CameraView>
          {cameraOn && <Gauge angle={running ? snap?.angle : live.angle} cfg={cfg} />}
        </div>

        <aside className="card hud">
          {phase === "setup" && (
            <>
              <h2>Get ready</h2>
              <p className="small muted"><b>Camera setup:</b> {meta.camera}</p>
              {model.state === "loading" && <div className="alert info"><span className="spinner sm" /> Loading AI pose model…</div>}
              {model.state === "error" && (
                <div className="alert error" role="alert">
                  Pose model failed to load. Check internet connection, then <button className="link" onClick={() => location.reload()}>reload</button>.
                </div>
              )}
              <label className="field">Assessment duration
                <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                  {[30, 45, 60, 90].map((d) => <option key={d} value={d}>{d} seconds</option>)}
                </select>
              </label>
              {ready && (
                <p className={`small ${live.visible ? "ok-text" : "warn-text"}`}>
                  {live.visible ? "Body detected. You are ready to begin." : "Step back so your full body is visible."}
                </p>
              )}
              <button className="btn btn-accent btn-lg" disabled={!ready} onClick={() => setPhase("countdown")}>
                <Play size={18} /> Start Assessment
              </button>
              {!cameraOn && <p className="small muted">Press "Start camera" first to enable live pose tracking.</p>}
              {isHold && (
                <form className="form" onSubmit={saveManualHold} style={{ borderTop: "1px solid var(--line)", paddingTop: "1rem" }}>
                  <label className="field small">Or enter timed hold manually (seconds)
                    <div className="row gap">
                      <input type="number" min={meta.min} max={meta.max} placeholder={meta.placeholder} value={manualHold} onChange={(e) => setManualHold(e.target.value)} />
                      <button className="btn btn-ghost" disabled={saving}>Save</button>
                    </div>
                  </label>
                </form>
              )}
            </>
          )}

          {(phase === "countdown" || running) && (
            <>
              <div className="counters">
                <div className="big good"><b>{isHold ? `${snap?.holdSeconds ?? 0}s` : (snap?.valid ?? 0)}</b><span>{isHold ? "Hold Time" : "Valid Reps"}</span></div>
                <div className="big bad"><b>{isHold ? `${snap?.stabilityScore ?? 0}%` : (snap?.invalid ?? 0)}</b><span>{isHold ? "Stability" : "Incomplete"}</span></div>
              </div>
              <dl className="readout">
                <div><dt>Angle</dt><dd>{snap?.angle != null ? `${snap.angle}°` : "–"}</dd></div>
                <div><dt>Phase</dt><dd>{snap?.stateName ?? "–"}</dd></div>
                <div><dt>Form</dt><dd>{snap?.formStatus ?? "–"}</dd></div>
              </dl>
              <div className={`feedback ${flash ? FLASH[flash][0] : ""}`} aria-live="polite">
                {phase === "countdown" ? "Get into starting position…" : paused ? "Assessment paused" : snap?.feedback ?? "Position yourself"}
              </div>
              {running && (
                <div className="row gap wrap">
                  <button className="btn btn-ghost" onClick={togglePause}>
                    {paused ? <><Play size={16} /> Resume</> : <><Pause size={16} /> Pause</>}
                  </button>
                  <button className="btn btn-primary" onClick={finish}>
                    <Square size={16} /> Finish
                  </button>
                </div>
              )}
            </>
          )}

          {phase === "finished" && result && (
            <>
              <h2>Assessment complete</h2>
              <div className="counters">
                <div className="big good"><b>{isHold ? `${result.holdSeconds}s` : result.valid}</b><span>{isHold ? "Hold Time" : "Valid Reps"}</span></div>
                <div className="big bad"><b>{isHold ? `${result.stabilityScore}%` : result.invalid}</b><span>{isHold ? "Stability" : "Incomplete"}</span></div>
              </div>
              {preview && <p className="small">Estimated score: <b>{preview.final} / 100</b>. Verified on server when saved.</p>}
              {!isHold && result.total === 0 && <div className="alert info">No attempts recorded, nothing to save.</div>}
              {!isHold && result.elapsed < MIN_SAVE_SECONDS && result.total > 0 && (
                <div className="alert info">Tests shorter than {MIN_SAVE_SECONDS} seconds cannot be saved.</div>
              )}
              {isHold && result.holdSeconds < meta.min && (
                <div className="alert info">Hold at least {meta.min} seconds to save this test.</div>
              )}
              {saveError && <div className="alert error" role="alert">{saveError}</div>}
              <div className="row gap wrap">
                <button
                  className="btn btn-accent"
                  onClick={save}
                  disabled={saving || (isHold ? result.holdSeconds < meta.min : (result.total === 0 || result.elapsed < MIN_SAVE_SECONDS))}
                >
                  <Save size={16} /> {saving ? "Saving…" : "Save Result"}
                </button>
                <button className="btn btn-ghost" onClick={retake}><RotateCcw size={16} /> Retake</button>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
