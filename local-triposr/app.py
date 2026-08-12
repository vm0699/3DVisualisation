"""
Local TripoSR image-to-3D microservice.

Turns a single building photo into a textured GLB mesh using your own
NVIDIA GPU (6GB+ VRAM is enough). The Node server's "triposr" engine
(server/engines/triposr.js) talks to this over HTTP on localhost:8008.

Setup: see README.md in this folder — run setup.ps1 once, then start this
with `python app.py`. First request downloads the TripoSR weights
(~700MB) from Hugging Face and caches them.

This wraps the official TripoSR repo (github.com/VAST-AI-Research/TripoSR,
model stabilityai/TripoSR) using the same load -> remove-background ->
extract-mesh -> export-glb flow as their own example script. Written from
knowledge of that repo but not yet exercised on real hardware (this was
built on a machine with no NVIDIA GPU) -- treat the first run as a test,
and if a function name below has drifted from the current TripoSR release,
the fix is almost always a one-line rename here.
"""

import io
import sys
import time
from pathlib import Path

import numpy as np
import torch
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image

ROOT = Path(__file__).parent
TRIPOSR_REPO = ROOT / "TripoSR"
if not TRIPOSR_REPO.exists():
    raise SystemExit(
        "TripoSR repo not found at local-triposr/TripoSR — run setup.ps1 first."
    )
sys.path.insert(0, str(TRIPOSR_REPO))

from tsr.system import TSR  # noqa: E402
from tsr.utils import remove_background, resize_foreground  # noqa: E402
import rembg  # noqa: E402

app = FastAPI(title="SAVRO Local TripoSR")

DEVICE = "cuda:0" if torch.cuda.is_available() else "cpu"
MESH_RESOLUTION = 256

_model = None
_rembg_session = None


def get_model():
    global _model, _rembg_session
    if _model is None:
        print(f"[triposr] loading model on {DEVICE} ...")
        _model = TSR.from_pretrained(
            "stabilityai/TripoSR",
            config_name="config.yaml",
            weight_name="model.ckpt",
        )
        _model.renderer.set_chunk_size(8192)
        _model.to(DEVICE)
        _rembg_session = rembg.new_session()
        print("[triposr] model ready")
    return _model, _rembg_session


def prepare_image(raw_bytes: bytes, rembg_session) -> Image.Image:
    image = Image.open(io.BytesIO(raw_bytes)).convert("RGBA")
    image = remove_background(image, rembg_session)
    image = resize_foreground(image, 0.85)
    # composite the transparent background onto mid-grey, as TripoSR expects
    arr = np.array(image).astype(np.float32) / 255.0
    fg = arr[:, :, :3] * arr[:, :, 3:4] + (1 - arr[:, :, 3:4]) * 0.5
    return Image.fromarray((fg * 255.0).astype(np.uint8))


@app.get("/health")
def health():
    return {
        "status": "ok",
        "device": DEVICE,
        "cuda_available": torch.cuda.is_available(),
        "gpu_name": torch.cuda.get_device_name(0) if torch.cuda.is_available() else None,
        "model_loaded": _model is not None,
    }


@app.post("/generate")
async def generate(file: UploadFile = File(...)):
    if not torch.cuda.is_available():
        print("[triposr] WARNING: no CUDA GPU detected, running on CPU (will be slow)")

    model, rembg_session = get_model()

    raw = await file.read()
    try:
        image = prepare_image(raw, rembg_session)
    except Exception as exc:
        raise HTTPException(400, f"Could not process image: {exc}")

    t0 = time.time()
    with torch.no_grad():
        scene_codes = model([image], device=DEVICE)
        meshes = model.extract_mesh(scene_codes, resolution=MESH_RESOLUTION)
    print(f"[triposr] generated mesh in {time.time() - t0:.1f}s")

    buf = io.BytesIO()
    meshes[0].export(buf, file_type="glb")
    return Response(content=buf.getvalue(), media_type="model/gltf-binary")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8008)
