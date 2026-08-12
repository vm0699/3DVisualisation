import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { nanoid } from 'nanoid';
import { engines, getEngine } from './engines/index.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const MODELS_DIR = path.join(DATA_DIR, 'models');
const DB_FILE = path.join(DATA_DIR, 'projects.json');

for (const dir of [DATA_DIR, UPLOADS_DIR, MODELS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// ---- tiny JSON "database" ----
function loadDb() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return { projects: [] };
  }
}
function saveDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/models', express.static(MODELS_DIR));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `${req.params.id}-${nanoid(8)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    cb(null, /^image\//.test(file.mimetype));
  },
});

// ---- engines ----
app.get('/api/engines', async (req, res) => {
  const list = await Promise.all(engines.map((e) => e.describe()));
  res.json(list);
});

// ---- projects ----
app.get('/api/projects', (req, res) => {
  const db = loadDb();
  res.json(db.projects);
});

app.post('/api/projects', (req, res) => {
  const name = (req.body?.name || '').trim() || 'Untitled building';
  const db = loadDb();
  const project = {
    id: nanoid(10),
    name,
    createdAt: new Date().toISOString(),
    photos: [], // { id, side, url, originalName }
    model: null, // { engine, type: 'photobox' | 'glb', ... }
    status: 'empty', // empty | photos | generating | ready | error
  };
  db.projects.unshift(project);
  saveDb(db);
  res.status(201).json(project);
});

app.get('/api/projects/:id', (req, res) => {
  const db = loadDb();
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
});

app.delete('/api/projects/:id', (req, res) => {
  const db = loadDb();
  const idx = db.projects.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Project not found' });
  const [removed] = db.projects.splice(idx, 1);
  for (const photo of removed.photos) {
    const file = path.join(UPLOADS_DIR, path.basename(photo.url));
    fs.rmSync(file, { force: true });
  }
  saveDb(db);
  res.json({ ok: true });
});

// Upload one photo, optionally assigned to a side (front/back/left/right/other)
app.post('/api/projects/:id/photos', upload.single('photo'), (req, res) => {
  const db = loadDb();
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  if (!req.file) return res.status(400).json({ error: 'No image file received' });

  const side = ['front', 'back', 'left', 'right', 'other'].includes(req.body.side)
    ? req.body.side
    : 'other';

  // one photo per named side — replace an existing assignment
  if (side !== 'other') {
    const existing = project.photos.find((ph) => ph.side === side);
    if (existing) {
      fs.rmSync(path.join(UPLOADS_DIR, path.basename(existing.url)), { force: true });
      project.photos = project.photos.filter((ph) => ph.id !== existing.id);
    }
  }

  const photo = {
    id: nanoid(8),
    side,
    url: `/uploads/${req.file.filename}`,
    originalName: req.file.originalname,
  };
  project.photos.push(photo);
  if (project.status === 'empty') project.status = 'photos';
  saveDb(db);
  res.status(201).json(photo);
});

app.delete('/api/projects/:id/photos/:photoId', (req, res) => {
  const db = loadDb();
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const photo = project.photos.find((ph) => ph.id === req.params.photoId);
  if (!photo) return res.status(404).json({ error: 'Photo not found' });
  fs.rmSync(path.join(UPLOADS_DIR, path.basename(photo.url)), { force: true });
  project.photos = project.photos.filter((ph) => ph.id !== photo.id);
  if (project.photos.length === 0 && !project.model) project.status = 'empty';
  saveDb(db);
  res.json({ ok: true });
});

// Generate the 3D model with the chosen engine
app.post('/api/projects/:id/generate', async (req, res) => {
  const engineId = req.body?.engine || 'demo';
  const engine = getEngine(engineId);
  if (!engine) return res.status(400).json({ error: `Unknown engine "${engineId}"` });

  const db = loadDb();
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  if (project.photos.length === 0) {
    return res.status(400).json({ error: 'Upload at least one photo first' });
  }

  project.status = 'generating';
  saveDb(db);

  try {
    const result = await engine.generate(project, { modelsDir: MODELS_DIR });
    const fresh = loadDb();
    const target = fresh.projects.find((p) => p.id === project.id);
    if (result.status === 'ready') {
      target.model = { engine: engineId, ...result.model };
      target.status = 'ready';
    } else {
      target.status = 'photos';
    }
    saveDb(fresh);
    res.json({ status: result.status, message: result.message ?? null, project: target });
  } catch (err) {
    const fresh = loadDb();
    const target = fresh.projects.find((p) => p.id === project.id);
    if (target) {
      target.status = 'error';
      saveDb(fresh);
    }
    console.error(`[generate:${engineId}]`, err);
    res.status(500).json({ status: 'error', error: err.message });
  }
});

const PORT = process.env.PORT || 5174;
app.listen(PORT, () => {
  console.log(`SAVRO 3D server listening on http://localhost:${PORT}`);
});
