// MediaPipe Pose Landmarker (runs fully in the browser; no video is uploaded).
// The WASM runtime and the model are downloaded once from a CDN. For offline use, copy
// node_modules/@mediapipe/tasks-vision/wasm to public/wasm and download pose_landmarker_lite.task
// into public/models, then set VITE_MEDIAPIPE_WASM=/wasm and VITE_POSE_MODEL_URL=/models/pose_landmarker_lite.task
import { DrawingUtils, FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

const WASM = import.meta.env.VITE_MEDIAPIPE_WASM || "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL = import.meta.env.VITE_POSE_MODEL_URL ||
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

let loading = null;

export function loadPoseDetector() {
  if (!loading) {
    loading = (async () => {
      const vision = await FilesetResolver.forVisionTasks(WASM);
      const make = (delegate) => PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL, delegate },
        runningMode: "VIDEO", numPoses: 1,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
      try { return await make("GPU"); } catch { return await make("CPU"); } // some phones lack WebGL2
    })().catch((e) => { loading = null; throw e; });
  }
  return loading;
}

/** Returns the 33 landmarks of the first person, or null when nobody is detected. */
export function detectPose(landmarker, video, timestampMs) {
  const res = landmarker.detectForVideo(video, timestampMs);
  return res.landmarks && res.landmarks.length ? res.landmarks[0] : null;
}

export { DrawingUtils, PoseLandmarker };
