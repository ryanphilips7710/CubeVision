# CubeVision

**See It. Scan It. Solve It.** A guided webcam scanner and Rubik's Cube solver built with React, OpenCV, FastAPI and Kociemba.

https://github.com/user-attachments/assets/255e9ae5-8d79-4434-a5cb-8a19295082fe


## Current features

- Guided U, R, F, D, L, B face capture. Browser capture is cropped to the visible square guide after accounting for `object-fit: cover` offsets; the video is not mirrored.
- OpenCV samples the central half of each cell in row-major order and returns RGB, BGR, HSV, Lab, a preliminary colour label and a confidence score.
- Six face grids can be rescanned or manually edited. Final classification calibrates against all six measured centre stickers using exposure-tolerant colour features. The 3D cube uses a bright, consistent sticker palette.
- Backend facelet count/centre checks and Kociemba physical-state validation, then a Kociemba two-phase solution.
- Interactive Three.js cube with orbit and zoom, discrete face moves, play/pause/step controls, speed setting and final solved-state check.
- Stateless API; uploaded images are processed in memory and are not stored.

## Stack and architecture

`frontend/` contains the Vite React application. `src/utils/cube.js` holds the discrete cubie state and move engine. `src/services/api.js` defines the JSON and multipart API calls. `backend/main.py` serves health, face upload, cube classification, validation and solving. `backend/cv/color_detection.py` decodes and samples scanner crops. The Kociemba library validates cubie combinations/orientations/parity as well as producing solutions.

## Local setup (Windows PowerShell)

Install Node.js 20.19+ (or 22.12+) and Python 3.10–3.12. From the repository root:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn main:app --reload --env-file .env --host 127.0.0.1 --port 8000
```

In another PowerShell window:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Camera access works on localhost; deployed sites need HTTPS. `VITE_API_URL` selects the backend origin. Set `CORS_ORIGINS` to comma-separated exact frontend origins in production.

## Scan and orientation instructions

The facelet format is Kociemba's `U R F D L B`, nine stickers per face, each face row-major as viewed directly from outside. Keep the face orientation as shown in the scanner: U has B along the top edge and F along the bottom; D has F along the top and B along the bottom; F has U on top and R on the right; B has U on top and R on the left; R has U on top and F on the left; L has U on top and F on the right. The scanner provides quarter-turn grid rotation controls if a capture is rotated. Each face must still be identified correctly; the camera does not infer which physical side is in view.

**Limitation:** six independent face captures do not by themselves establish edge/corner orientation. The scan convention above must be followed. If validation reports an impossible cube, inspect face identity and orientation and correct/rotate/rescan. Camera white balance, glare, shadows, unusual sticker shades and low light can affect preliminary labels; review every grid, especially centres. No trained AI model is used.

## API

- `GET /health` → `{ "status": "healthy", "solver_available": true }`
- `POST /upload-face` multipart fields `face` (`Up`, `Right`, `Front`, `Down`, `Left`, `Back`) and `image` (JPEG/PNG/WebP square scanner crop) → nine `samples` in row-major order; each has `rgb`, `bgr`, `hsv`, `lab`, `color`, `confidence`.
- `POST /classify-cube` JSON `{ "faces": [{ "face": "Up", "samples": [/* 9 sampled sticker objects */] }, ...] }` → calibrated `facelets`, `logical_to_color`, `logical_to_rgb`, per-face `classified` samples and an `uncertain` list.
- `POST /validate-cube` JSON `{ "facelets": "..." }` → validity and errors.
- `POST /solve` same input → `moves`, `move_count`, `solved`, validated `facelets`; invalid input responds 422.

Interactive docs are available at `/docs` while the backend runs.

## Verification

```powershell
cd frontend
npm test
npm run build
npm run lint
cd ../backend
pytest
```

Backend test fixtures are synthetic; no webcam is needed. Live camera focus, lighting and physical scan orientation still require manual verification.

## Deployment

1. Deploy `backend/` as a Python web service (Render config is in root `render.yaml`). Build: `pip install -r requirements.txt`; start: `uvicorn main:app --host 0.0.0.0 --port $PORT`.
2. Set backend `CORS_ORIGINS` to the deployed Vercel origin, e.g. `https://your-app.vercel.app`.
3. Import `frontend/` into Vercel. Set `VITE_API_URL` to the deployed backend HTTPS origin and deploy. `frontend/vercel.json` routes client paths to the app shell.
4. Redeploy the frontend after changing its environment variable; Vite embeds it at build time.

No service has been deployed by this project work. Do not commit `.env` files, virtual environments, or `node_modules`.

## Known limitations / next steps

The guided scanner uses a fixed square crop and does not detect cube contours or correct perspective. A device/browser without WebGL cannot render the 3D view. Confirm the physical scan orientation and lighting with a real cube before relying on a solution.
