# SAVRO 3D Building Visualiser

Upload 2D photos of a building's exterior and view it as a spinning, zoomable 3D
model in the browser — for testing decorations and projection ideas on real venues.

## Quick start

```
npm run install:all
npm run dev
```

Then open http://localhost:5173

- **Client** (React + Vite + Three.js): http://localhost:5173
- **Server** (Express API): http://localhost:5174

## How it works

1. Create a project (one per building/hall).
2. Upload photos into the **Front / Right / Back / Left** slots (front alone is enough to start).
3. Pick a 3D engine and press **Generate 3D**.
4. Orbit (drag), zoom (scroll / ＋−), auto-spin with speed control, and jump to
   Front/Back/Left/Right/**Top**/3D views. Night mode adds coloured decoration
   lighting; 📷 saves a PNG of the current view.

## 3D engines (pluggable — all gates kept open)

| Engine | Status | What it does |
|---|---|---|
| **Photo Shell (demo)** | ✅ works now, free, offline | Wraps your photos onto a 3D building shell sized from the photo aspect ratios. Not AI reconstruction — a placeholder that is still useful for decoration previews. |
| **TripoSR (local GPU)** | 💻 needs one-time setup | Real AI image-to-3D reconstruction that runs on **your own NVIDIA GPU** (6GB+ VRAM is enough), free, offline, no account. See [`local-triposr/README.md`](local-triposr/README.md) — run its `setup.ps1` once on the machine with the GPU, then `python app.py` before generating. |
| **Tripo3D (cloud AI)** | 🔑 needs API key | Real AI image-to-3D via the cloud. Sign up at [platform.tripo3d.ai](https://platform.tripo3d.ai), copy `server/.env.example` to `server/.env`, set `TRIPO_API_KEY`, restart. The engine appears as "available" automatically. |
| **Meshy (cloud AI)** | 🔑 needs API key | Same flow with `MESHY_API_KEY` from [meshy.ai](https://www.meshy.ai). |

All three "real" engines return a GLB file that the same viewer loads
automatically — no front-end changes needed when you activate one. Their
adapters are written against each provider's documented API/usage pattern but
not yet exercised on real hardware/live keys, so expect minor fixes on the
first real run (see the notes at the top of `server/engines/triposr.js`,
`tripo3d.js`, and `meshy.js`, and `local-triposr/app.py`).

## Project layout

```
server/            Express API (port 5174)
  index.js         routes: projects, photo uploads, generate
  engines/         demo.js (photo shell) · triposr.js (calls local Python service)
                    tripo3d.js · meshy.js (cloud API stubs)
  data/            projects.json + uploaded photos + generated models (gitignore-able)
client/            React + Vite (port 5173, proxies /api to the server)
  src/components/  Sidebar · UploadPanel · Viewer · PhotoBuilding · GlbModel
local-triposr/     Python microservice for the local-GPU engine (own venv, run separately)
  app.py           FastAPI service wrapping TripoSR — health check + /generate
  setup.ps1        one-time installer (PyTorch+CUDA, clones TripoSR, deps)
  README.md        full setup + troubleshooting for the NVIDIA-GPU machine
```

## Roadmap

- [x] Local GPU engine (TripoSR) — set up on an NVIDIA machine and try it
- [ ] Cloud AI engine as a fallback/comparison (paste API key)
- [ ] Interior mode (upload interior photos → walk-through view)
- [ ] Decoration overlays: place lights, banners, projected patterns on the model
