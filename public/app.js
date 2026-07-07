/**
 * FRONTEND PRINCIPAL
 * ------------------------------------------------------------------
 * Este archivo controla la interacción de la página:
 * - Carga las especialidades.
 * - Muestra las tarjetas de carreras.
 * - Al hacer clic en una carrera, pide solo empleos de esa especialidad.
 * - Dibuja las tarjetas de empleos.
 * - Actualiza indicadores: cantidad, estado y periodo de búsqueda.
 *
 * Si deseas cambiar textos visibles, empieza revisando las funciones:
 * - renderCareerCards()
 * - renderJobs()
 * - updateDashboard()
 */

const state = {
  careers: [],
  selectedCareerId: 'all'
};

// Atajo para consultar elementos del DOM.
const $ = (selector) => document.querySelector(selector);

// Referencias a elementos HTML usados varias veces.
const el = {
  careerCards: $('#careerCards'),
  jobList: $('#jobList'),
  emptyState: $('#emptyState'),
  alertBox: $('#alertBox'),
  refreshButton: $('#refreshButton'),
  totalJobs: $('#totalJobs'),
  lastUpdated: $('#lastUpdated'),
  periodStart: $('#periodStart'),
  systemStatus: $('#systemStatus'),
  selectedCareerTitle: $('#selectedCareerTitle'),
  selectedCareerDescription: $('#selectedCareerDescription'),
  selectedCareerCount: $('#selectedCareerCount')
};

/** Evita inyección HTML accidental al pintar datos de portales externos. */
function escapeHtml(text = '') {
  return String(text ?? '').replace(/[&<>'"]/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#039;',
    '"': '&quot;'
  }[char]));
}

/** Formato de fecha con hora para la última actualización. */
function formatDateTime(value) {
  if (!value) return '--';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  }).format(new Date(value));
}

/** Formato de fecha corta para publicación de ofertas. */
function formatDate(value) {
  if (!value) return '--';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  }).format(new Date(value));
}

/** Traduce estados internos a etiquetas simples para el usuario. */
function statusLabel(status) {
  const labels = {
    starting: 'Iniciando',
    updating: 'Actualizando',
    ready: 'Activo',
    empty: 'Sin datos',
    error: 'Con alerta'
  };
  return labels[status] || 'Activo';
}

/** Recorta descripciones demasiado largas para mantener tarjetas ordenadas. */
function shortText(text = '', max = 170) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 3)}...`;
}

/** Devuelve la carrera seleccionada o null si está en "Todas". */
function getSelectedCareer() {
  return state.careers.find(career => career.id === state.selectedCareerId) || null;
}

/**
 * Actualiza la ruta visual del navegador sin recargar la página.
 * Ejemplo: #especialidad-contabilidad
 */
function updateHash() {
  if (state.selectedCareerId === 'all') {
    history.replaceState(null, '', '#ofertas');
  } else {
    history.replaceState(null, '', `#especialidad-${state.selectedCareerId}`);
  }
}

/** Lee la URL al cargar la página para abrir directamente una especialidad. */
function readCareerFromHash() {
  const hash = window.location.hash || '';
  if (hash.startsWith('#especialidad-')) {
    return hash.replace('#especialidad-', '');
  }
  return 'all';
}

/** Carga las especialidades desde el backend. */
async function loadCareers() {
  const response = await fetch('/api/careers');
  const payload = await response.json();
  state.careers = payload.careers || [];

  const initialCareer = readCareerFromHash();
  state.selectedCareerId = state.careers.some(c => c.id === initialCareer) ? initialCareer : 'all';

  renderCareerCards();
}

/** Dibuja tarjetas de carreras. Cada tarjeta filtra el panel de ofertas. */
function renderCareerCards() {
  el.careerCards.innerHTML = '';

  const allCard = document.createElement('button');
  allCard.className = `career-card ${state.selectedCareerId === 'all' ? 'active' : ''}`;
  allCard.type = 'button';
  allCard.innerHTML = `
    <div class="career-top">
      <span class="career-icon">🌐</span>
      <span class="career-count">Todos</span>
    </div>
    <strong>Todas las carreras</strong>
    <p>Vista general de oportunidades laborales.</p>
  `;
  allCard.addEventListener('click', () => selectCareer('all'));
  el.careerCards.appendChild(allCard);

  for (const career of state.careers) {
    const card = document.createElement('button');
    card.className = `career-card ${career.id === state.selectedCareerId ? 'active' : ''}`;
    card.type = 'button';
    card.innerHTML = `
      <div class="career-top">
        <span class="career-icon">${career.icon}</span>
        <span class="career-count">${career.count || 0}</span>
      </div>
      <strong>${escapeHtml(career.shortName)}</strong>
      <p>${escapeHtml(career.description)}</p>
    `;
    card.addEventListener('click', () => selectCareer(career.id));
    el.careerCards.appendChild(card);
  }
}

/** Cambia la especialidad seleccionada y recarga empleos. */
async function selectCareer(careerId) {
  state.selectedCareerId = careerId;
  updateHash();
  renderCareerCards();
  await loadJobs();

  // Lleva al usuario a la sección de oportunidades.
  document.querySelector('#oportunidades')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Actualiza indicadores superiores y encabezado de oportunidades. */
function updateDashboard(payload) {
  const career = getSelectedCareer();

  el.totalJobs.textContent = payload.total ?? 0;
  el.lastUpdated.textContent = formatDateTime(payload.lastUpdatedAt);
  el.periodStart.textContent = formatDate(payload.periodStartAt);
  el.systemStatus.textContent = statusLabel(payload.status);
  el.selectedCareerCount.textContent = `${payload.total ?? 0} avisos`;

  if (career) {
    el.selectedCareerTitle.textContent = career.name;
    el.selectedCareerDescription.textContent = `${career.description} · ${payload.total ?? 0} oportunidad(es) encontradas.`;
  } else {
    el.selectedCareerTitle.textContent = 'Todas las carreras';
    el.selectedCareerDescription.textContent = 'Vista general de oportunidades laborales publicadas desde el primer día del mes actual.';
  }

  // Alertas: se muestran solo si hay un problema real.
  if (payload.errors?.length) {
    el.alertBox.textContent = payload.errors.join(' ');
    el.alertBox.classList.remove('hidden');
  } else {
    el.alertBox.textContent = '';
    el.alertBox.classList.add('hidden');
  }
}

/** Dibuja las tarjetas de empleos. */
function renderJobs(jobs = []) {
  el.jobList.innerHTML = '';
  el.emptyState.classList.toggle('hidden', jobs.length > 0);

  for (const job of jobs) {
    const card = document.createElement('article');
    card.className = 'job-card';

    const tags = (job.tags || [])
      .slice(0, 4)
      .map(tag => `<span class="tag">${escapeHtml(tag)}</span>`)
      .join('');

    card.innerHTML = `
      <div class="job-card-header">
        <div>
          <h3>${escapeHtml(job.title)}</h3>
          <p class="job-company">${escapeHtml(job.company)}</p>
        </div>
        <span class="job-ribbon">Oferta laboral</span>
      </div>

      <p class="job-summary">${escapeHtml(shortText(job.summary))}</p>

      <div class="job-meta">
        <span>📍 ${escapeHtml(job.location)}</span>
        <span>🎓 ${escapeHtml(job.careerName)}</span>
      </div>

      <div class="job-box-row">
        <div class="data-box">
          <span>Publicación</span>
          <strong>${escapeHtml(formatDate(job.publishedAt))}</strong>
        </div>
        <div class="data-box">
          <span>Modalidad</span>
          <strong>${escapeHtml(job.modality)}</strong>
        </div>
      </div>

      <div class="tags">${tags}</div>

      <div class="job-footer">
        <span class="source-badge">${escapeHtml(job.source)}</span>
        <a class="open-link" href="${escapeHtml(job.url)}" target="_blank" rel="noopener noreferrer">Ver oferta ↗</a>
      </div>
    `;

    el.jobList.appendChild(card);
  }
}

/** Carga empleos desde el backend según especialidad seleccionada. */
async function loadJobs() {
  const params = new URLSearchParams({ career: state.selectedCareerId });
  const response = await fetch(`/api/jobs?${params}`);
  const payload = await response.json();

  // Los conteos pueden cambiar luego de una actualización; por eso se sincronizan.
  state.careers = payload.byCareer || state.careers;
  renderCareerCards();
  updateDashboard(payload);
  renderJobs(payload.jobs || []);
}

/** Actualización manual desde el botón superior. */
el.refreshButton.addEventListener('click', async () => {
  el.refreshButton.disabled = true;
  el.refreshButton.textContent = 'Actualizando...';

  try {
    await fetch('/api/refresh', { method: 'POST' });
    await loadJobs();
  } finally {
    el.refreshButton.disabled = false;
    el.refreshButton.textContent = 'Actualizar';
  }
});

// Inicio de la aplicación.
await loadCareers();
await loadJobs();

// El frontend refresca la vista para reflejar nuevos datos del servidor.
// No se muestra la frecuencia al usuario; solo se actualiza el contenido.
setInterval(loadJobs, 600000);
