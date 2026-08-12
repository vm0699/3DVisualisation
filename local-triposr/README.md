# Local TripoSR engine (runs on your NVIDIA GPU)

Turns a single building photo into a textured 3D mesh — fully offline, no
account, no per-generation cost. Needs an **NVIDIA GPU with 6GB+ VRAM**
(confirmed workable spec) and about 6GB of free disk space.

This is a separate Python microservice from the main website. The Node
server calls it over HTTP on `localhost:8008` and it only needs to be running
when you want to use the "TripoSR (local GPU)" engine — the rest of the site
works fine without it.

## Setup (do this once, on the laptop with the NVIDIA GPU)

1. Install prerequisites:
   - [Python 3.10 or 3.11](https://www.python.org/downloads/) — check "Add to PATH" during install
   - [Git](https://git-scm.com/downloads)
   - Current NVIDIA driver (GeForce Experience or nvidia.com/drivers)
   - [CUDA Toolkit 12.1](https://developer.nvidia.com/cuda-12-1-0-download-archive) — separate from the display driver
   - [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the "Desktop development with C++" workload

   The last two are only needed to build one extension (`torchmcubes`) used
   for mesh generation.

2. From this folder, run:

   ```powershell
   .\setup.ps1
   ```

   This creates a `venv`, installs PyTorch with CUDA, clones TripoSR, and
   installs its dependencies. Takes 10–20 minutes.

3. Start the service:

   ```powershell
   .\venv\Scripts\Activate.ps1
   python app.py
   ```

   The first `/generate` request downloads the TripoSR weights (~700MB) from
   Hugging Face and caches them — that one will be slow, later ones are fast
   (a few seconds on a 6GB GPU). Leave this window running while you use the
   app.

4. In the SAVRO 3D web app (`npm run dev` from the project root), the engine
   dropdown will show **"TripoSR (local GPU)"** as available once this
   service is up. Upload a **Front** photo (TripoSR reconstructs from a
   single image — the other side slots aren't used by this engine), select
   the engine, and press **Generate 3D**.

## Troubleshooting

- **`torchmcubes` fails to build** — the most common snag on Windows. Make
  sure `nvcc --version` works in the same terminal (CUDA Toolkit on PATH)
  and that VS Build Tools' C++ workload is installed, then re-run
  `pip install "git+https://github.com/tatsy/torchmcubes.git"` inside the
  activated venv.
- **CUDA out of memory** — close other GPU-heavy apps (browser with many
  tabs, games). TripoSR's default settings fit in 6GB but leave little
  headroom.
- **The app's engine dropdown still says "needs setup"** — confirm
  `python app.py` is running and didn't crash on startup (scroll up in that
  window for the real error), and that nothing else is using port 8008.
- **Something else breaks** — this integration was written from knowledge of
  the TripoSR repo but has not yet been run end-to-end on real hardware
  (built on a machine without an NVIDIA GPU). Paste the error and it can
  usually be fixed with a small change to `app.py`.
