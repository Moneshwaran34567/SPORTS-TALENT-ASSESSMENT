import { forwardRef, useImperativeHandle, useRef } from "react";
import { DrawingUtils, PoseLandmarker } from "../ai/poseDetector.js";

// Transparent canvas over the video. The parent calls ref.draw(landmarks, video, options) every frame.
const PoseOverlay = forwardRef(function PoseOverlay({ mirrored }, ref) {
  const canvasRef = useRef(null);

  useImperativeHandle(ref, () => ({
    clear() { const c = canvasRef.current; if (c) c.getContext("2d").clearRect(0, 0, c.width, c.height); },
    draw(landmarks, video, { triple = null, color = "#2F7BFF" } = {}) {
      const c = canvasRef.current;
      if (!c || !video) return;
      if (c.width !== video.videoWidth || c.height !== video.videoHeight) { c.width = video.videoWidth; c.height = video.videoHeight; }
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, c.width, c.height);
      if (!landmarks) return;
      const du = new DrawingUtils(ctx);
      du.drawConnectors(landmarks, PoseLandmarker.POSE_CONNECTIONS, { color: "rgba(255,255,255,0.55)", lineWidth: 3 });
      du.drawLandmarks(landmarks, { color: "#0B1426", fillColor: "#ffffff", radius: 3 });
      if (triple) { // thick coloured line along the joints being measured (e.g. hip-knee-ankle)
        const pts = triple.map((i) => landmarks[i]);
        ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 8; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x * c.width, p.y * c.height) : ctx.moveTo(p.x * c.width, p.y * c.height)));
        ctx.stroke();
        pts.forEach((p) => { ctx.beginPath(); ctx.arc(p.x * c.width, p.y * c.height, 9, 0, Math.PI * 2); ctx.fill(); });
      }
    },
  }));

  return <canvas ref={canvasRef} className={`overlay${mirrored ? " mirror" : ""}`} aria-hidden="true" />;
});
export default PoseOverlay;
