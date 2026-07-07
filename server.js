import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { careers } from './src/config/careers.js';
import { loadJobs, getCurrentMonthStart, isPublishedInCurrentMonth } from './src/services/jobService.js';

/**
 * SERVER PRINCIPAL
 *
 * Este archivo levanta el servidor web y expone las rutas API.
 *
 * Rutas principales:
 * - GET  /                 -> página web
 * - GET  /api/careers      -> lista de especialidades
 * - GET  /api/jobs         -> ofertas laborales filtradas por especialidad
 * - POST /api/refresh      -> actualización manual desde el botón de la web
 *
 * La actualización automática ocurre en segundo plano.
 * No se muestra el tiempo de actualización en la interfaz pública.
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carpeta donde se guardan caché y archivos importados.
const DATA_DIR = path.join(__dirname, 'data');
const CACHE_FILE = path.join(DATA_DIR, 'jobs_cache.json');

// Puerto local. Por defecto usa http://localhost:3000
const PORT = Number(process.env.PORT || 3000);

// Frecuencia interna de actualización. 600000 ms = 10 minutos.
// Se deja configurable, pero no se muestra al alumno en la página.
const REFRESH_INTERVAL_MS = Number(process.env.REFRESH_INTERVAL_MS || 600000);

const app = express();

// Estado global del tablero. Se mantiene en memoria para responder rápido.
const state = {
  jobs: [],
  lastUpdatedAt: null,
  status: 'starting',
  errors: [],
  refreshInProgress: false
};

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/** Crea la carpeta data/ si no existe. */
async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

/** Guarda una copia local de las ofertas para no perderlas si un portal falla. */
async function saveCache() {
  await ensureDataDir();
  await fs.writeFile(CACHE_FILE, JSON.stringify({
    jobs: state.jobs,
    lastUpdatedAt: state.lastUpdatedAt
  }, null, 2), 'utf8');
}

/** Carga el caché anterior al iniciar el servidor. */
async function loadCache() {
  try {
    const raw = await fs.readFile(CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    state.jobs = parsed.jobs || [];
    state.lastUpdatedAt = parsed.lastUpdatedAt || null;
  } catch {
    state.jobs = [];
  }
}

/**
 * Actualiza las ofertas laborales.
 *
 * Si un portal laboral falla, el servidor no se cae. Conserva la última
 * información cargada y registra la alerta internamente.
 */
async function refreshJobs(reason = 'scheduled') {
  if (state.refreshInProgress) return;

  state.refreshInProgress = true;
  state.status = state.jobs.length ? 'ready' : 'updating';
  state.errors = [];

  try {
    const jobs = await loadJobs({ dataDir: DATA_DIR });

    if (jobs.length > 0) {
      state.jobs = jobs;
      state.status = 'ready';
    } else if (state.jobs.length > 0) {
      state.status = 'ready';
      state.errors.push('No se detectaron avisos nuevos. Se conserva la última información cargada.');
    } else {
      state.status = 'empty';
      state.errors.push('No se pudieron cargar ofertas. Revisa la conexión o coloca archivos JSON/CSV en data/imports/.');
    }

    state.lastUpdatedAt = new Date().toISOString();
    await saveCache();

    console.log(`[${state.lastUpdatedAt}] Actualización ${reason}: ${state.jobs.length} ofertas disponibles`);
    if (state.errors.length) console.log('Alertas:', state.errors.join(' | '));
  } catch (error) {
    state.status = state.jobs.length ? 'ready' : 'error';
    state.errors.push(error.message || String(error));
    console.error('Error actualizando empleos:', error);
  } finally {
    state.refreshInProgress = false;
  }
}

/** Cuenta ofertas por cada especialidad. */
function getCareerCounts() {
  return careers.map(career => ({
    ...career,
    count: state.jobs.filter(job => job.careerId === career.id && isPublishedInCurrentMonth(job)).length
  }));
}

/** Filtra empleos por especialidad. */
function getFilteredJobs(careerId = 'all') {
  return state.jobs.filter(job => {
    const periodOk = isPublishedInCurrentMonth(job);
    const careerOk = careerId === 'all' || job.careerId === careerId;
    return periodOk && careerOk;
  });
}

/** API: devuelve las especialidades para construir las tarjetas. */
app.get('/api/careers', (_req, res) => {
  res.json({ careers: getCareerCounts() });
});

/** API: devuelve ofertas. Si llega career=contabilidad, responde solo Contabilidad. */
app.get('/api/jobs', (req, res) => {
  const careerId = req.query.career || 'all';
  const jobs = getFilteredJobs(careerId);

  res.json({
    jobs,
    total: jobs.length,
    byCareer: getCareerCounts(),
    selectedCareer: careerId,
    lastUpdatedAt: state.lastUpdatedAt,
    periodStartAt: getCurrentMonthStart().toISOString(),
    status: state.status,
    errors: state.errors,
    refreshInProgress: state.refreshInProgress
  });
});

/** API: botón de actualización manual. */
app.post('/api/refresh', async (_req, res) => {
  await refreshJobs('manual');
  res.json({ ok: true, total: state.jobs.length, lastUpdatedAt: state.lastUpdatedAt });
});

/** Cualquier ruta no API devuelve la página. */
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Inicio del servidor.
await loadCache();
await refreshJobs('startup');
setInterval(() => refreshJobs('scheduled'), REFRESH_INTERVAL_MS);

app.listen(PORT, () => {
  console.log(`Bolsa de Trabajo CSR ejecutándose en http://localhost:${PORT}`);
});
