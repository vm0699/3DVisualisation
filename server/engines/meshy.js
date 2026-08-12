// Meshy image-to-3D engine (https://www.meshy.ai).
//
// GATE: activates when MESHY_API_KEY is set in server/.env.
// Until then, describe() reports available: false and generate() returns
// 'unconfigured' with instructions — the rest of the app keeps working.
//
// Flow (per Meshy open API):
//   1. Create task   POST https://api.meshy.ai/openapi/v1/image-to-3d
//                    (image passed as a data URI)
//   2. Poll          GET  https://api.meshy.ai/openapi/v1/image-to-3d/{id}
//   3. Download the GLB and save it under server/data/models/
//
// NOTE: written against the API docs as of mid-2026 but not yet exercised with
// a live key — expect to tweak field names on first real run.

import fs from 'node:fs';
import path from 'node:path';

const API_BASE = 'https://api.meshy.ai/openapi/v1';
const POLL_INTERVAL_MS = 5000;
const POLL_TIMEOUT_MS = 10 * 60 * 1000;

function apiKey() {
  return process.env.MESHY_API_KEY || null;
}

export const meshyEngine = {
  id: 'meshy',

  describe() {
    return {
      id: 'meshy',
      name: 'Meshy (cloud AI)',
      available: Boolean(apiKey()),
      note: apiKey()
        ? 'Real AI image-to-3D reconstruction via Meshy.'
        : 'Not configured. Sign up at meshy.ai, then set MESHY_API_KEY in server/.env and restart.',
    };
  },

  async generate(project, { modelsDir }) {
    const key = apiKey();
    if (!key) {
      return {
        status: 'unconfigured',
        message:
          'Meshy is not configured yet. Add MESHY_API_KEY to server/.env (free credits at meshy.ai) and restart the server.',
      };
    }

    const photo = project.photos.find((p) => p.side === 'front') || project.photos[0];
    const filePath = path.join(
      path.dirname(modelsDir),
      'uploads',
      path.basename(photo.url)
    );
    const ext = path.extname(filePath).replace('.', '') || 'jpg';
    const dataUri = `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${fs
      .readFileSync(filePath)
      .toString('base64')}`;

    // 1. create task
    const taskRes = await fetch(`${API_BASE}/image-to-3d`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: dataUri,
        enable_pbr: true,
        should_texture: true,
      }),
    });
    const taskJson = await taskRes.json();
    if (!taskRes.ok) throw new Error(`Meshy task failed: ${JSON.stringify(taskJson)}`);
    const taskId = taskJson.result;

    // 2. poll
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    let modelUrl = null;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      const pollRes = await fetch(`${API_BASE}/image-to-3d/${taskId}`, {
        headers: { Authorization: `Bearer ${key}` },
      });
      const pollJson = await pollRes.json();
      if (pollJson.status === 'SUCCEEDED') {
        modelUrl = pollJson.model_urls?.glb;
        break;
      }
      if (pollJson.status === 'FAILED' || pollJson.status === 'CANCELED') {
        throw new Error(`Meshy task ${pollJson.status}`);
      }
    }
    if (!modelUrl) throw new Error('Meshy task timed out');

    // 3. download GLB
    const glbRes = await fetch(modelUrl);
    if (!glbRes.ok) throw new Error(`Failed to download model (${glbRes.status})`);
    const fileName = `${project.id}-meshy.glb`;
    fs.writeFileSync(path.join(modelsDir, fileName), Buffer.from(await glbRes.arrayBuffer()));

    return {
      status: 'ready',
      model: { type: 'glb', url: `/models/${fileName}` },
    };
  },
};
