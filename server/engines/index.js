// Engine registry.
//
// Every engine implements:
//   describe() -> { id, name, available, note }
//   generate(project, { modelsDir }) -> { status: 'ready'|'unconfigured'|'error', model?, message? }
//
// The demo engine is always available. Cloud engines (Tripo3D, Meshy) activate
// automatically once their API key is set in server/.env — no code changes
// needed. The local engine (TripoSR) activates automatically once its Python
// service (local-triposr/) is running on your NVIDIA GPU.
//
// describe() may be async — callers must await it (see /api/engines).

import { demoEngine } from './demo.js';
import { tripoEngine } from './tripo3d.js';
import { meshyEngine } from './meshy.js';
import { triposrEngine } from './triposr.js';

export const engines = [demoEngine, triposrEngine, tripoEngine, meshyEngine];

export function getEngine(id) {
  return engines.find((e) => e.id === id) || null;
}
