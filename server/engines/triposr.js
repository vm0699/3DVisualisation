// Local TripoSR engine — real AI image-to-3D reconstruction that runs on
// your own NVIDIA GPU (6GB+ VRAM is enough), no account, no per-image cost,
// fully offline after the one-time model download.
//
// GATE: activates automatically once the local Python service in
// local-triposr/ is running and reachable at TRIPOSR_URL (default
// http://localhost:8008). See local-triposr/README.md to set it up — that
// setup must happen on a machine with an NVIDIA GPU.
//
// Single-image reconstruction: uses the project's "front" photo (or the
// first uploaded photo if no side was assigned).

import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.TRIPOSR_URL || 'http://localhost:8008';

async function checkHealth() {
  try {
    const res = await fetch(`${BASE_URL}/health`, { signal: AbortSignal.timeout(1500) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export const triposrEngine = {
  id: 'triposr',

  async describe() {
    const health = await checkHealth();
    return {
      id: 'triposr',
      name: 'TripoSR (local GPU)',
      available: Boolean(health),
      note: health
        ? `Running locally on ${health.gpu_name || health.device}. Uses your Front photo (single-image reconstruction).`
        : `Not running. One-time setup: local-triposr/setup.ps1 on a machine with an NVIDIA GPU (6GB+ VRAM), then start it with "python app.py" (listens on ${BASE_URL}).`,
    };
  },

  async generate(project, { modelsDir }) {
    const health = await checkHealth();
    if (!health) {
      return {
        status: 'unconfigured',
        message: `Local TripoSR service isn't running. See local-triposr/README.md, then start it with "python app.py" before generating.`,
      };
    }

    const photo = project.photos.find((p) => p.side === 'front') || project.photos[0];
    const filePath = path.join(path.dirname(modelsDir), 'uploads', path.basename(photo.url));

    const form = new FormData();
    form.append('file', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));

    const res = await fetch(`${BASE_URL}/generate`, { method: 'POST', body: form });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Local TripoSR generation failed (${res.status}): ${text.slice(0, 300)}`);
    }
    const fileName = `${project.id}-triposr.glb`;
    fs.writeFileSync(path.join(modelsDir, fileName), Buffer.from(await res.arrayBuffer()));

    return { status: 'ready', model: { type: 'glb', url: `/models/${fileName}` } };
  },
};
