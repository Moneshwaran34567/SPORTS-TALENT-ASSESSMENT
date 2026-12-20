import { useCallback, useEffect, useRef, useState } from "react";

function friendly(e) {
  switch (e?.name) {
    case "NotAllowedError": case "SecurityError":
      return "Camera permission was denied. Allow camera access in your browser's site settings, then press Start camera.";
    case "NotFoundError": case "OverconstrainedError": return "No camera was found on this device.";
    case "NotReadableError": return "The camera is being used by another app. Close it and try again.";
    default: return `The camera could not be started (${e?.message || "unknown error"}).`;
  }
}

/** Reusable camera component. The parent owns `on` (true = camera running) and receives the <video> via onVideoReady.
 *  Children may be a function ({ mirrored }) => node, drawn on top of the video (overlays, HUD). */
export default function CameraView({ on, onToggle, onVideoReady, children }) {
  const videoRef = useRef(null), streamRef = useRef(null);
  const [facing, setFacing] = useState("user");
  const [status, setStatus] = useState("idle"); // idle | starting | live
  const [error, setError] = useState("");
  const [aspect, setAspect] = useState(16 / 9);
  const [canSwitch, setCanSwitch] = useState(false);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop()); // releases the camera light
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    onVideoReady?.(null);
  }, [onVideoReady]);

  useEffect(() => {
    if (!on) { stopStream(); setStatus("idle"); return undefined; }
    let cancelled = false;
    const fail = (msg) => { setError(msg); setStatus("idle"); stopStream(); onToggle(false); };
    (async () => {
      setError("");
      if (!navigator.mediaDevices?.getUserMedia) {
        fail(window.isSecureContext ? "This browser does not support camera access." : "Camera access needs HTTPS. Open the site with https:// (localhost is allowed).");
        return;
      }
      setStatus("starting");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false,
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        stream.getVideoTracks()[0].addEventListener("ended", () => fail("The camera was disconnected."));
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setStatus("live");
        const devices = await navigator.mediaDevices.enumerateDevices();
        setCanSwitch(devices.filter((d) => d.kind === "videoinput").length > 1);
      } catch (e) { if (!cancelled) fail(friendly(e)); }
    })();
    return () => { cancelled = true; };
  }, [on, facing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => stopStream(), [stopStream]); // always release the camera on unmount

  const mirrored = facing === "user";
  const live = status === "live";
  return (
    <div>
      <div className="stage" style={{ "--ar": aspect }}>
        <video ref={videoRef} playsInline muted className={mirrored ? "mirror" : ""}
          onLoadedMetadata={(e) => { const v = e.currentTarget; if (v.videoHeight) setAspect(v.videoWidth / v.videoHeight); onVideoReady?.(v); }} />
        {live && (typeof children === "function" ? children({ mirrored }) : children)}
        {!live && (
          <div className="stage-empty">
            {status === "starting" ? <><div className="spinner" /><p>Starting camera…</p></> : (
              <>
                <p><strong>Get your whole body in the frame</strong></p>
                <p className="muted">Stand 2 to 3 metres from the camera so your head and feet are both visible. Video stays on your device.</p>
              </>
            )}
          </div>
        )}
      </div>
      {error && <div className="alert error" role="alert">{error}</div>}
      <div className="row gap">
        {on ? <button className="btn btn-ghost" onClick={() => onToggle(false)}>Stop camera</button>
          : <button className="btn btn-primary" onClick={() => onToggle(true)}>Start camera</button>}
        {on && canSwitch && <button className="btn btn-ghost" onClick={() => setFacing(facing === "user" ? "environment" : "user")}>Switch camera</button>}
      </div>
    </div>
  );
}
