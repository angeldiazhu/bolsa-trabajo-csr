import fs from 'node:fs/promises';
import path from 'node:path';
import { careers, portals } from '../config/careers.js';

/**
 * Servicio de empleos.
 *
 * Este archivo concentra toda la lógica de obtención y limpieza de ofertas:
 * 1. Lee archivos JSON/CSV importados desde Colab, si existen.
 * 2. Consulta portales laborales configurados.
 * 3. Clasifica cada empleo por especialidad.
 * 4. Filtra avisos publicados desde el día 01 del mes actual.
 * 5. Elimina duplicados.
 *
 * La interfaz pública no muestra detalles técnicos. Solo consume el resultado
 * limpio mediante /api/jobs.
 */

// Cantidad de resultados por carrera. Se puede cambiar desde .env.
const MAX_RESULTS_PER_CAREER = Number(process.env.MAX_RESULTS_PER_CAREER || 10);

// Tiempo máximo de espera por consulta externa. Se puede cambiar desde .env.
const SCRAPING_TIMEOUT_MS = Number(process.env.SCRAPING_TIMEOUT_MS || 8000);

// Consultas usadas por portal y carrera. 1 mantiene el sistema rápido y estable.
const SEARCHES_PER_PORTAL = Number(process.env.SEARCHES_PER_PORTAL || 1);

// Interruptores para activar/desactivar cada portal desde .env.
const ENABLE_COMPUTRABAJO = String(process.env.ENABLE_COMPUTRABAJO || 'true').toLowerCase() === 'true';
const ENABLE_BUMERAN = String(process.env.ENABLE_BUMERAN || 'true').toLowerCase() === 'true';

/**
 * Normaliza texto para comparar sin mayúsculas ni tildes.
 * Ejemplo: "Técnico Electrónico" -> "tecnico electronico".
 */
export function normalizeText(value = '') {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Decodifica entidades HTML comunes.
 * Esto evita que aparezcan textos como T&#xE9;cnico en la página.
 */
export function decodeHtmlEntities(value = '') {
  return String(value ?? '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&aacute;/g, 'á').replace(/&eacute;/g, 'é').replace(/&iacute;/g, 'í').replace(/&oacute;/g, 'ó').replace(/&uacute;/g, 'ú')
    .replace(/&Aacute;/g, 'Á').replace(/&Eacute;/g, 'É').replace(/&Iacute;/g, 'Í').replace(/&Oacute;/g, 'Ó').replace(/&Uacute;/g, 'Ú')
    .replace(/&ntilde;/g, 'ñ').replace(/&Ntilde;/g, 'Ñ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

/** Limpia etiquetas HTML, saltos y espacios repetidos. */
function cleanText(value = '') {
  return decodeHtmlEntities(value)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Construye una URL absoluta aunque el portal devuelva una ruta relativa. */
function normalizeUrl(href = '', baseUrl) {
  try { return new URL(cleanText(href), baseUrl).toString(); }
  catch { return baseUrl; }
}

/** Día 01 del mes actual. Este es el filtro solicitado por el usuario. */
export function getCurrentMonthStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
}

/** Verifica si una oferta pertenece al mes en curso. */
export function isPublishedInCurrentMonth(job) {
  if (!job?.publishedAt) return true;
  const published = new Date(job.publishedAt);
  if (Number.isNaN(published.getTime())) return true;
  return published >= getCurrentMonthStart();
}

/**
 * Convierte textos de portales a fechas.
 * Muchos portales muestran: "Hace 2 horas", "Ayer", "07/07/2026".
 */
function parsePublishedDate(text = '') {
  const normalized = normalizeText(text);
  const now = new Date();

  if (normalized.includes('hace') || normalized.includes('hoy')) return now;

  if (normalized.includes('ayer')) {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday;
  }

  const ddmmyyyy = normalized.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    return new Date(Number(yyyy), Number(mm) - 1, Number(dd), 12, 0, 0);
  }

  // Si el portal no publica fecha clara, asumimos fecha actual porque la búsqueda
  // trae resultados recientes. Esto evita dejar la web sin información.
  return now;
}

/** Descarga HTML con cabeceras de navegador para mejorar compatibilidad. */
async function downloadHtml(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SCRAPING_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36',
        'Accept-Language': 'es-PE,es;q=0.9,en;q=0.8',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

/** Toma el primer grupo capturado por varias expresiones regulares. */
function firstMatch(block, patterns) {
  for (const pattern of patterns) {
    const match = block.match(pattern);
    if (match?.[1]) return cleanText(match[1]);
  }
  return '';
}

/** Divide una página en bloques candidatos de oferta. */
function splitOfferBlocks(html) {
  const blocks = [];

  // La mayoría de portales colocan cada aviso dentro de article.
  for (const match of html.matchAll(/<article\b[\s\S]*?<\/article>/gi)) {
    blocks.push(match[0]);
  }

  // Fallback: si cambia la estructura, tomamos enlaces que parezcan ofertas.
  if (!blocks.length) {
    for (const match of html.matchAll(/<a\b[^>]*href=["']([^"']*(?:empleo|trabajo|oferta)[^"']*)["'][^>]*>[\s\S]*?<\/a>/gi)) {
      blocks.push(match[0]);
    }
  }

  return blocks;
}

/** Extrae ofertas desde una página HTML. No es perfecto, pero es simple y modificable. */
function extractJobsFromHtml(html, baseUrl, sourceName) {
  const jobs = [];

  for (const block of splitOfferBlocks(html)) {
    const text = cleanText(block);

    const href = firstMatch(block, [
      /href=["']([^"']*(?:ofertas-de-trabajo|empleos|empleo|trabajo)[^"']*)["']/i,
      /href=["']([^"']+)["']/i
    ]);

    const title = firstMatch(block, [
      /<h1[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h1>/i,
      /<h2[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h2>/i,
      /<h3[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h3>/i,
      /<a[^>]*>([\s\S]*?)<\/a>/i
    ]);

    if (!title || title.length < 4) continue;
    if (/crear alerta|ver oferta|postular|guardar/i.test(title)) continue;

    const company = firstMatch(block, [
      /class=["'][^"']*(?:company|empresa|fc_base)[^"']*["'][^>]*>([\s\S]*?)<\//i,
      /<h3[^>]*>([\s\S]*?)<\/h3>/i,
      /<p[^>]*>([\s\S]*?)<\/p>/i
    ]) || 'Empresa no especificada';

    const locationMatch = text.match(/(?:Chimbote|Nuevo Chimbote|Áncash|Ancash|Lima|Callao|Trujillo|Arequipa|Piura|Ica|Ate|Lurin|Ventanilla|Perú|Peru)[^·|]{0,60}/i);
    const location = locationMatch ? cleanText(locationMatch[0]) : 'Perú';

    jobs.push({
      title,
      company,
      location,
      modality: normalizeText(text).includes('remoto') ? 'Remoto' : normalizeText(text).includes('hibrid') ? 'Híbrido' : 'Presencial / por confirmar',
      publishedAt: parsePublishedDate(text).toISOString(),
      summary: text.slice(0, 520) || `Oferta laboral publicada en ${sourceName}.`,
      url: href ? normalizeUrl(href, baseUrl) : baseUrl,
      source: sourceName
    });
  }

  return jobs;
}

/** Comprueba si una oferta corresponde a una carrera según palabras clave. */
function matchesCareer(rawJob, career) {
  const text = normalizeText(`${rawJob.title} ${rawJob.company} ${rawJob.location} ${rawJob.summary}`);
  return career.keywords.some(keyword => text.includes(normalizeText(keyword)));
}

/** Convierte una oferta genérica al formato oficial usado por el frontend. */
function toProjectJob(rawJob, career, sourceId, index) {
  const safeKey = Buffer.from(`${rawJob.title}-${rawJob.company}-${rawJob.url}`).toString('base64url').slice(0, 16);

  return {
    id: `${sourceId}-${career.id}-${index}-${safeKey}`,
    title: cleanText(rawJob.title) || `Oferta para ${career.shortName}`,
    company: cleanText(rawJob.company) || 'Empresa no especificada',
    location: cleanText(rawJob.location) || 'Perú',
    careerId: career.id,
    careerName: career.name,
    source: rawJob.source,
    sourceId,
    modality: cleanText(rawJob.modality) || 'Presencial / por confirmar',
    publishedAt: rawJob.publishedAt,
    updatedAt: new Date().toISOString(),
    url: rawJob.url,
    summary: cleanText(rawJob.summary),
    tags: career.keywords.slice(0, 4),
    relevance: matchesCareer(rawJob, career) ? 98 : 80
  };
}

/** Elimina avisos repetidos usando URL o título + empresa. */
export function dedupeJobs(jobs) {
  const map = new Map();

  for (const job of jobs) {
    const key = normalizeText(job.url || `${job.title}-${job.company}`);
    if (!map.has(key)) map.set(key, job);
  }

  return [...map.values()].sort((a, b) => (b.relevance || 0) - (a.relevance || 0));
}

/** Consulta un portal para una carrera. */
async function fetchPortalForCareer(portal, career) {
  const jobs = [];

  // Usamos pocas búsquedas por carrera para no sobrecargar portales externos.
  for (const query of career.searchQueries.slice(0, SEARCHES_PER_PORTAL)) {
    const url = portal.buildSearchUrl(query);

    try {
      const html = await downloadHtml(url);
      const rawJobs = extractJobsFromHtml(html, url, portal.name);
      jobs.push(...rawJobs);
    } catch (error) {
      // No detenemos todo el sistema si un portal falla.
      console.warn(`No se pudo consultar ${portal.name} para ${career.shortName}: ${error.message}`);
    }
  }

  return dedupeJobs(jobs)
    .filter(job => matchesCareer(job, career) || jobs.length <= 5)
    .slice(0, MAX_RESULTS_PER_CAREER)
    .map((job, index) => toProjectJob(job, career, portal.id, index));
}

/** Lee archivos JSON o CSV de data/imports como respaldo opcional. */
async function readImportedJobs(dataDir) {
  const importsDir = path.join(dataDir, 'imports');
  const imported = [];

  try {
    const files = await fs.readdir(importsDir);

    for (const fileName of files) {
      const fullPath = path.join(importsDir, fileName);
      const lower = fileName.toLowerCase();
      const raw = await fs.readFile(fullPath, 'utf8');

      if (lower.endsWith('.json')) {
        const parsed = JSON.parse(raw);
        const rows = Array.isArray(parsed) ? parsed : parsed.jobs || parsed.ofertas || [];
        imported.push(...rows);
      }

      if (lower.endsWith('.csv')) {
        const [headerLine, ...lines] = raw.split(/\r?\n/).filter(Boolean);
        const headers = headerLine.split(',').map(h => h.trim());
        for (const line of lines) {
          const values = line.split(',').map(v => v.trim());
          imported.push(Object.fromEntries(headers.map((h, i) => [h, values[i] || ''])));
        }
      }
    }
  } catch {
    // Si la carpeta no tiene archivos, simplemente continuamos con portales.
  }

  return imported.map((row, index) => {
    const career = careers.find(c => c.id === (row.carrera_id || row.careerId))
      || careers.find(c => normalizeText(row.carrera_nombre || row.careerName || '').includes(normalizeText(c.shortName)))
      || careers.find(c => c.keywords.some(k => normalizeText(`${row.titulo || row.title} ${row.descripcion || row.summary}`).includes(normalizeText(k))))
      || careers[0];

    return {
      id: `import-${career.id}-${index}`,
      title: cleanText(row.titulo || row.title || 'Oferta laboral'),
      company: cleanText(row.empresa || row.company || 'Empresa no especificada'),
      location: cleanText(row.ubicacion || row.location || 'Perú'),
      careerId: career.id,
      careerName: career.name,
      source: cleanText(row.fuente || row.source || 'Archivo importado'),
      sourceId: normalizeText(row.fuente || row.source || 'importado').replace(/\s+/g, '-'),
      modality: cleanText(row.modalidad || row.modality || 'Presencial / por confirmar'),
      publishedAt: parsePublishedDate(row.fecha_publicacion || row.publishedAt || '').toISOString(),
      updatedAt: new Date().toISOString(),
      url: cleanText(row.url || '#'),
      summary: cleanText(row.resumen || row.summary || row.descripcion || ''),
      tags: career.keywords.slice(0, 4),
      relevance: 100
    };
  });
}

/**
 * Función principal usada por server.js.
 * Devuelve todas las ofertas limpias, deduplicadas y del mes en curso.
 */
export async function loadJobs({ dataDir }) {
  const allJobs = [];

  // 1. Primero se cargan archivos importados desde Colab si existen.
  allJobs.push(...await readImportedJobs(dataDir));

  // 2. Luego se consulta automáticamente cada portal configurado.
  const activePortals = portals.filter(portal => {
    if (portal.id === 'computrabajo') return ENABLE_COMPUTRABAJO;
    if (portal.id === 'bumeran') return ENABLE_BUMERAN;
    return true;
  });

  // Se ejecutan las consultas en paralelo para que el inicio del servidor sea rápido.
  const scrapingTasks = [];
  for (const career of careers) {
    for (const portal of activePortals) {
      scrapingTasks.push(fetchPortalForCareer(portal, career));
    }
  }

  const scrapingResults = await Promise.allSettled(scrapingTasks);
  for (const result of scrapingResults) {
    if (result.status === 'fulfilled') allJobs.push(...result.value);
  }

  // 3. Se filtran avisos desde el día 01 del mes en curso.
  return dedupeJobs(allJobs).filter(isPublishedInCurrentMonth);
}
