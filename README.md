# SPORTIQ AI – AI-Powered Sports Talent Assessment

CODE-AI 7 (Tamil Nadu) · Topic 01 Sports Talent Assessment (SIH25073)

An athlete opens the site on a laptop or phone, performs squats (or sit-ups) in front of the camera, and sees body landmarks, a live
valid/incomplete rep count and form feedback. The result is saved, scored on the server and shown on a scorecard, dashboard and leaderboard.

**Flow:** Camera → React video → MediaPipe Pose (in the browser) → landmarks → joint angle → rep state machine → score preview → Flask API → SQLite → dashboard.
Video never leaves the device. Only final numbers (rep counts, depths, durations) are sent when the athlete presses *Save result*.

## Run it

Requires Python 3.10+ and Node 18+.

```bash
# 1. Build the frontend
cd frontend
npm install
npm run build
cd ..

# 2. Start the backend and frontend together (terminal 1)
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env            # macOS/Linux: cp .env.example .env  (then edit the secrets)
python seed.py                    # optional: admin + 8 clearly labelled "(sample)" athletes
python app.py                     # http://localhost:5000 (frontend and API; creates instance/sportiq.db automatically)
```

For frontend hot reload during development, run `python app.py` and `npm run dev` in separate terminals, then open
`http://localhost:5173`. Vite proxies `/api` requests to Flask on port 5000.

Demo logins after `seed.py`: `admin@sportiq.demo` / `Admin@12345` and `priya@sample.sportiq.demo` / `Demo@1234`. Or just register a new athlete.

**Model download:** the first run fetches the MediaPipe WASM runtime and `pose_landmarker_lite.task` from CDNs, so the first load needs internet
(cached afterwards). For fully offline use see the comment at the top of `frontend/src/ai/poseDetector.js`.

### Testing on a phone (HTTPS is required for camera access)
`npm run dev:phone` serves a self-signed HTTPS page on your Wi-Fi. Open the printed `https://<laptop-ip>:5173` on the phone, accept the warning, allow the camera.
The `/api` proxy keeps API calls on the same origin. For a public demo deploy behind HTTPS (Render/Railway/Netlify + reverse proxy for `/api`).

## Tests
```bash
cd backend && python -m unittest discover -s tests -v     # 11 API tests: auth, validation, privacy, leaderboard, recommendations
cd frontend && npm run test:ai                            # squat state machine on simulated pose data
```
What the automated tests cover: full squat counts; half squat, very fast squat, wobble, low visibility and lost tracking are NOT counted;
duplicate email, bad login, forged/invalid scores, access to another athlete's record, empty dashboard.
**Not automated, test by hand before presenting (checklist):** camera granted / denied / unavailable, person out of frame, poor light, phone camera switching,
real squats and half squats live, portrait and landscape, desktop and mobile layouts, leaderboard filters.

## How scoring works
`Test score = 0.40 × Repetition + 0.30 × Form + 0.30 × Consistency` (each 0–100), recalculated by the server (`backend/services/scoring.py`).
- **Repetition:** valid reps ÷ target (15 per 60 s, scaled by duration), capped at 100. Only valid reps count.
- **Form:** 60% completion ratio (valid ÷ all attempts) + 40% depth quality of valid reps.
- **Consistency:** 100 minus penalties for variation in rep time and depth; needs 3+ valid reps (otherwise 0).
Reps under 1 s are invalid, so speed is never rewarded over form. This is an illustrative score, not medically validated.

## Squat counting (the core feature)
Knee angle = angle at the knee between hip and ankle, computed in pixel space: `cos θ = (A−B)·(C−B) / (|A−B||C−B|)`.
Standing > 160°, depth ≤ 90° (configurable in `ai/squatAnalyzer.js`). State machine: standing → lowering → bottom → rising → **count only when standing again**.
A dip that returns to standing without reaching 90° is an *incomplete* attempt. The more visible leg (left/right) is used; if landmarks are not visible nothing is counted.

## Files
| Path | Responsibility |
|---|---|
| `frontend/src/ai/poseDetector.js` | Loads MediaPipe Pose Landmarker, detects landmarks per frame |
| `ai/angleCalculator.js`, `repAnalyzer.js` | Angle maths; generic rep state machine |
| `ai/squatAnalyzer.js`, `situpAnalyzer.js` | Exercise thresholds and feedback text |
| `ai/fitnessScorer.js` | Browser score preview (mirror of server formula) |
| `components/CameraView.jsx`, `PoseOverlay.jsx` | Camera stream, controls, errors; skeleton drawing |
| `pages/Assessment.jsx` | Live test screen: countdown, HUD, timer, save |
| `pages/*` | Home, auth, dashboard, profile, tests, results, leaderboard, reports |
| `backend/app.py`, `models.py`, `config.py` | App factory, 6 tables, settings |
| `backend/routes/*` | auth, athlete/dashboard, assessments, leaderboard, reports |
| `backend/services/*` | scoring, recommendations, achievements |

API: `POST /api/register|login`, `GET|PUT /api/profile`, `POST|GET /api/assessments`, `GET /api/assessments/<id>`, `GET /api/dashboard`,
`GET /api/leaderboard[/college|/district]`, `GET /api/recommendations`, `GET /api/reports/<id>`, `GET /api/admin/overview` (admin only).

## Known limitations (say these openly)
- **Vertical jump and short run are not implemented** (marked "coming soon"): reliable height or distance needs a calibrated camera.
- **Sit-up is beta:** thresholds need real-world tuning; it needs a side view.
- Sport suggestions need squat **and** sit-up scores ≥ 70; one test is never enough. The jump and run rules exist but cannot fire until those tests exist.
- Accuracy drops with poor light, loose clothing, camera angle and blocked limbs. Squat works best filmed from the side.
- The browser flow was verified by build and simulated-pose tests; **live camera behaviour must be tested on your own devices**.
- Admin has an API and a table on the dashboard only. Leaderboard ranking is computed in Python (fine for a hackathon, move to SQL aggregates at scale).

## Team split
1 React UI (`pages`, `components`, CSS) · 2 AI (`ai/`, threshold tuning) · 3 Flask and DB (`backend/`) · 4 Integration, device testing, demo video and slides.

## Judge questions: short answers
- **Why MediaPipe?** Free, runs in the browser at real-time speed, 33 landmarks, works on phones; no server GPU or video upload.
- **How are half squats rejected?** The knee angle must reach ≤ 90° and then return above 160° before a rep counts; otherwise it is logged as incomplete.
- **What if pose detection fails?** Counting pauses, the UI says "Full body not visible", and a movement in progress when tracking is lost counts for nothing.
- **Why React / Flask / SQLite?** React for a live camera UI, Flask for a small readable API, SQLite for zero-setup storage (swap via `DATABASE_URL`).
- **How is data protected?** Hashed passwords, JWT-protected routes, own-records-only access, server-side score recalculation, no video stored.
