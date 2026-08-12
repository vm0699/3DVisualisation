// Tripo3D image-to-3D engine (https://platform.tripo3d.ai).
//
// GATE: activates when TRIPO_API_KEY is set in server/.env.
// Until then, describe() reports available: false and generate() returns
// 'unconfigured' with instructions — the rest of the app keeps working.
//
// Flow (per Tripo3D open API v2):
//   1. Upload the image      POST https://api.tripo3d.ai/v2/openapi/upload
//   2. Create the task       POST https://api.tripo3d.ai/v2/openapi/task
//   3. Poll until finished   GET  https://api.tripo3d.ai/v2/openapi/task/{id}
//   4. Download the GLB and save it under server/data/models/
//
// NOTE: written against the API docs as of mid-2026 but not yet exercised with
// a live key — expect to tweak field names on first real run.

import fs from 'node:fs';
import path from 'node:path';

const API_BASE = 'https://api.tripo3d.ai/v2/openapi';
const POLL_INTERVAL_MS = 5000;
const POLL_TIMEOUT_MS = 10 * 60 * 1000;

function apiKey() {
  return process.env.TRIPO_API_KEY || null;
}

export const tripoEngine = {
  id: 'tripo3d',

  describe() {
    return {
      id: 'tripo3d',
      name: 'Tripo3D (cloud AI)',
      available: Boolean(apiKey()),
      note: apiKey()
        ? 'Real AI image-to-3D reconstruction via Tripo3D.'
        : 'Not configured. Sign up at platform.tripo3d.ai, then set TRIPO_API_KEY in server/.env and restart.',
    };
  },

  async generate(project, { modelsDir }) {
    const key = apiKey();
    if (!key) {
      return {
        status: 'unconfigured',
        message:
          'Tripo3D is not configured yet. Add TRIPO_API_KEY to server/.env (free credits at platform.tripo3d.ai) and restart the server.',
      };
    }

    const photo = project.photos.find((p) => p.side === 'front') || project.photos[0];
    const filePath = path.join(
      path.dirname(modelsDir),
      'uploads',
      path.basename(photo.url)
    );

    // 1. upload image
    const form = new FormData();
    form.append('file', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));
    const uploadRes = await fetch(`${API_BASE}/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });
    const uploadJson = await uploadRes.json();
    if (!uploadRes.ok) throw new Error(`Tripo3D upload failed: ${JSON.stringify(uploadJson)}`);
    const imageToken = uploadJson.data?.image_token;

    // 2. create image_to_model task
    const taskRes = await fetch(`${API_BASE}/task`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'image_to_model',
        file: { type: 'jpg', file_token: imageToken },
      }),
    });
    const taskJson = await taskRes.json();
    if (!taskRes.ok) throw new Error(`Tripo3D task failed: ${JSON.stringify(taskJson)}`);
    const taskId = taskJson.data?.task_id;

    // 3. poll
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    let modelUrl = null;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      const pollRes = await fetch(`${API_BASE}/task/${taskId}`, {
        headers: { Authorization: `Bearer ${key}` },
      });
      const pollJson = await pollRes.json();
      const status = pollJson.data?.status;
      if (status === 'success') {
        modelUrl = pollJson.data?.output?.pbr_model || pollJson.data?.output?.model;
        break;
      }
      if (status === 'failed' || status === 'cancelled') {
        throw new Error(`Tripo3D task ${status}`);
      }
    }
    if (!modelUrl) throw new Error('Tripo3D task timed out');

    // 4. download GLB
    const glbRes = await fetch(modelUrl);
    if (!glbRes.ok) throw new Error(`Failed to download model (${glbRes.status})`);
    const fileName = `${project.id}-tripo3d.glb`;
    fs.writeFileSync(path.join(modelsDir, fileName), Buffer.from(await glbRes.arrayBuffer()));

    return {
      status: 'ready',
      model: { type: 'glb', url: `/models/${fileName}` },
    };
  },
};
