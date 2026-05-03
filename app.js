/* ============================================================
   Ireland Roadtrip Map – app.js
   Alle Inhalte werden aus data.json geladen.
   Keine hartcodierten Inhalte im HTML.
   ============================================================ */

'use strict';

// ─── Globaler Zustand ────────────────────────────────────────
const STATE = {
  map: null,
  data: null,
  markers: {
    bases: [],
    hikes: [],
    gluten_free: [],
    highlights: [],
    transfers: []
  },
  layers: {
    bases: null,
    hikes: null,
    gluten_free: null,
    highlights: null,
    transfers: null
  },
  filters: {
    showBases: true,
    showHikes: true,
    showGF: true,
    showHighlights: true,
    showTransfers: true,
    hikeTerrains: [],        // coast, mountains, mixed
    hikeDifficulties: [],    // easy, moderate, moderate_challenging
    hikeDurations: [],       // under_2h, 2_to_4h, over_4h
    gfPlaceTypes: [],        // restaurant, hotel, guesthouse, general_region_note
    gfStatuses: [],          // confirmed_options, on_request, general_good_availability, unclear
    gfReliabilities: [],     // confirmed, general, to_verify
    regionFilter: 'all'
  }
};

// ─── Farben ──────────────────────────────────────────────────
const COLORS = {
  base:      '#1a3a6a',
  hike:      '#2a7a3a',
  gf:        '#c87a1a',
  highlight: '#6a3a9a',
  transfer:  '#4a7a9a'
};

const RELIABILITY_COLORS = {
  confirmed: '#155724',
  general:   '#856404',
  to_verify: '#721c24'
};

const RELIABILITY_LABELS = {
  confirmed: 'Bestätigt',
  general:   'Allgemeiner Hinweis',
  to_verify: 'Zu prüfen'
};

const GF_STATUS_LABELS = {
  confirmed_options:       'GF-Optionen bestätigt',
  on_request:              'GF auf Anfrage',
  general_good_availability: 'Allgemein gute Versorgung',
  unclear:                 'Unklar – vor Ort prüfen'
};

const TERRAIN_LABELS = {
  coast:     'Küste',
  mountains: 'Berg',
  mixed:     'Gemischt'
};

const DIFFICULTY_LABELS = {
  easy:                'Leicht',
  moderate:            'Mittel',
  moderate_challenging:'Mittel-anspruchsvoll'
};

// ─── Hilfsfunktionen ─────────────────────────────────────────
function reliabilityBadge(status) {
  const label = RELIABILITY_LABELS[status] || status;
  return `<span class="reliability-badge badge-${status}">${label}</span>`;
}

function approxBadge() {
  return `<span class="approx-badge">ungefähre Lage</span>`;
}

function trafficDot(status) {
  const colors = { confirmed: '#2a8a3a', general: '#c8a020', to_verify: '#c83030' };
  return `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${colors[status]||'#aaa'};margin-right:4px;vertical-align:middle;"></span>`;
}

function createSvgIcon(color, shape = 'circle', size = 14) {
  let svgContent;
  if (shape === 'star') {
    svgContent = `<polygon points="12,2 15,9 22,9 17,14 19,21 12,17 5,21 7,14 2,9 9,9" fill="${color}" stroke="white" stroke-width="1.5"/>`;
    size = 24;
  } else if (shape === 'diamond') {
    svgContent = `<polygon points="12,2 22,12 12,22 2,12" fill="${color}" stroke="white" stroke-width="1.5"/>`;
    size = 24;
  } else {
    svgContent = `<circle cx="${size/2}" cy="${size/2}" r="${size/2 - 1.5}" fill="${color}" stroke="white" stroke-width="2"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${svgContent}</svg>`;
  return L.divIcon({
    html: svg,
    className: '',
    iconSize: [size, size],
    iconAnchor: [size/2, size/2],
    popupAnchor: [0, -size/2 - 2]
  });
}

function createBaseIcon(color) {
  const size = 28;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size+8}" viewBox="0 0 ${size} ${size+8}">
    <circle cx="${size/2}" cy="${size/2}" r="${size/2 - 2}" fill="${color}" stroke="white" stroke-width="2.5"/>
    <line x1="${size/2}" y1="${size-2}" x2="${size/2}" y2="${size+6}" stroke="${color}" stroke-width="2"/>
    <text x="${size/2}" y="${size/2+5}" text-anchor="middle" fill="white" font-size="13" font-weight="bold" font-family="Arial">B</text>
  </svg>`;
  return L.divIcon({
    html: svg,
    className: '',
    iconSize: [size, size+8],
    iconAnchor: [size/2, size+8],
    popupAnchor: [0, -size-4]
  });
}

// ─── Popup-Inhalte ────────────────────────────────────────────
function buildBasePopup(item) {
  return `
    <div class="popup-title">${item.name}</div>
    <div class="popup-category">Basisort &bull; ${item.county}</div>
    <div class="popup-row"><span class="popup-label">Region:</span><span class="popup-value">${item.region}</span></div>
    <div class="popup-row"><span class="popup-label">Nächte:</span><span class="popup-value">${item.recommended_nights}</span></div>
    <div class="popup-row"><span class="popup-label">Wandern:</span><span class="popup-value">${item.hike_profile}</span></div>
    <div class="popup-row"><span class="popup-label">Glutenfrei:</span><span class="popup-value">${item.gluten_free_summary}</span></div>
    <div class="popup-row"><span class="popup-label">Status:</span><span class="popup-value">${trafficDot(item.reliability_status)}${reliabilityBadge(item.reliability_status)}</span></div>
    <div class="popup-description">${item.description}</div>
    <div class="popup-source">Quelle/Hinweis: ${item.source_note}</div>
    <div class="popup-actions">
      <button class="popup-btn" onclick="filterByRegion('${item.region}')">Nur diese Region</button>
      <button class="popup-btn" onclick="fitRoute()">Gesamtroute</button>
    </div>`;
}

function buildHikePopup(item) {
  const approx = item.approximate_location ? approxBadge() : '';
  return `
    <div class="popup-title">${item.name}${approx}</div>
    <div class="popup-category">Wanderung &bull; ${item.region}</div>
    <div class="popup-row"><span class="popup-label">Dauer:</span><span class="popup-value">${item.duration}</span></div>
    <div class="popup-row"><span class="popup-label">Schwierigkeit:</span><span class="popup-value">${DIFFICULTY_LABELS[item.difficulty] || item.difficulty}</span></div>
    <div class="popup-row"><span class="popup-label">Gelände:</span><span class="popup-value">${TERRAIN_LABELS[item.terrain_type] || item.terrain_type}</span></div>
    <div class="popup-row"><span class="popup-label">Basis:</span><span class="popup-value">${item.base_region}</span></div>
    <div class="popup-row"><span class="popup-label">Status:</span><span class="popup-value">${trafficDot(item.reliability_status)}${reliabilityBadge(item.reliability_status)}</span></div>
    ${item.approximate_location ? '<div class="popup-row" style="color:#6a3a9a;font-size:0.74rem;">⚠ Koordinaten approximiert – genauen Startpunkt vor Ort prüfen</div>' : ''}
    <div class="popup-description">${item.description}</div>
    <div class="popup-source">Quelle/Hinweis: ${item.source_note}</div>
    ${item.notes ? `<div class="popup-source">${item.notes}</div>` : ''}`;
}

function buildGFPopup(item) {
  const approx = item.approximate_location ? approxBadge() : '';
  return `
    <div class="popup-title">${item.name}${approx}</div>
    <div class="popup-category">Glutenfrei &bull; ${item.region}</div>
    <div class="popup-row"><span class="popup-label">Typ:</span><span class="popup-value">${item.type}</span></div>
    <div class="popup-row"><span class="popup-label">GF-Status:</span><span class="popup-value">${GF_STATUS_LABELS[item.gluten_free_status] || item.gluten_free_status}</span></div>
    <div class="popup-row"><span class="popup-label">Verlässlichkeit:</span><span class="popup-value">${trafficDot(item.reliability_status)}${reliabilityBadge(item.reliability_status)}</span></div>
    ${item.approximate_location ? '<div class="popup-row" style="color:#6a3a9a;font-size:0.74rem;">⚠ Koordinaten approximiert – genaue Adresse vor Ort prüfen</div>' : ''}
    <div class="popup-description">${item.description}</div>
    <div class="popup-source">Quelle/Hinweis: ${item.source_note}</div>
    ${item.notes ? `<div class="popup-source">${item.notes}</div>` : ''}`;
}

function buildHighlightPopup(item) {
  const approx = item.approximate_location ? approxBadge() : '';
  return `
    <div class="popup-title">${item.name}${approx}</div>
    <div class="popup-category">Highlight &bull; ${item.type}</div>
    <div class="popup-row"><span class="popup-label">Region:</span><span class="popup-value">${item.region}</span></div>
    <div class="popup-row"><span class="popup-label">Status:</span><span class="popup-value">${trafficDot(item.reliability_status)}${reliabilityBadge(item.reliability_status)}</span></div>
    <div class="popup-description">${item.description}</div>
    <div class="popup-source">Quelle/Hinweis: ${item.source_note}</div>
    ${item.notes ? `<div class="popup-source">${item.notes}</div>` : ''}`;
}

function buildTransferPopup(item) {
  const ferry = item.includes_ferry
    ? `<div class="popup-row"><span class="popup-label">Fähre:</span><span class="popup-value"><span class="ferry-icon">Fähre</span> ${item.ferry_info || 'Ja'}</span></div>`
    : '';
  return `
    <div class="popup-title">${item.from} → ${item.to}</div>
    <div class="popup-category">Transfer</div>
    <div class="popup-row"><span class="popup-label">Distanz:</span><span class="popup-value">${item.distance_km}</span></div>
    <div class="popup-row"><span class="popup-label">Fahrzeit:</span><span class="popup-value">${item.drive_time_hours}</span></div>
    ${ferry}
    <div class="popup-row"><span class="popup-label">Status:</span><span class="popup-value">${trafficDot(item.reliability_status)}${reliabilityBadge(item.reliability_status)}</span></div>
    <div class="popup-source">Hinweis: ${item.notes}</div>
    <div class="popup-source">Quelle: ${item.source_note}</div>`;
}

// ─── Karte initialisieren ─────────────────────────────────────
function initMap() {
  STATE.map = L.map('map', {
    center: [52.8, -9.0],
    zoom: 7,
    zoomControl: true
  });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
  }).addTo(STATE.map);

  // Layer-Gruppen
  STATE.layers.bases      = L.layerGroup().addTo(STATE.map);
  STATE.layers.hikes      = L.layerGroup().addTo(STATE.map);
  STATE.layers.gluten_free = L.layerGroup().addTo(STATE.map);
  STATE.layers.highlights = L.layerGroup().addTo(STATE.map);
  STATE.layers.transfers  = L.layerGroup().addTo(STATE.map);
}

// ─── Marker erstellen ─────────────────────────────────────────
function createMarkers(data) {
  // Basisorte
  data.bases.forEach(item => {
    const marker = L.marker([item.latitude, item.longitude], {
      icon: createBaseIcon(COLORS.base),
      title: item.name,
      zIndexOffset: 1000
    }).bindPopup(buildBasePopup(item), { maxWidth: 320 });
    marker._data = item;
    marker._category = 'base';
    STATE.markers.bases.push(marker);
    STATE.layers.bases.addLayer(marker);
  });

  // Wanderungen
  data.hikes.forEach(item => {
    const marker = L.circleMarker([item.latitude, item.longitude], {
      radius: 7,
      fillColor: COLORS.hike,
      color: '#fff',
      weight: 2,
      fillOpacity: 0.85
    }).bindPopup(buildHikePopup(item), { maxWidth: 320 });
    marker._data = item;
    marker._category = 'hike';
    STATE.markers.hikes.push(marker);
    STATE.layers.hikes.addLayer(marker);
  });

  // Glutenfreie Orte
  data.gluten_free_places.forEach(item => {
    const marker = L.circleMarker([item.latitude, item.longitude], {
      radius: 7,
      fillColor: COLORS.gf,
      color: '#fff',
      weight: 2,
      fillOpacity: 0.85
    }).bindPopup(buildGFPopup(item), { maxWidth: 320 });
    marker._data = item;
    marker._category = 'gf';
    STATE.markers.gluten_free.push(marker);
    STATE.layers.gluten_free.addLayer(marker);
  });

  // Highlights
  data.highlights.forEach(item => {
    const marker = L.circleMarker([item.latitude, item.longitude], {
      radius: 6,
      fillColor: COLORS.highlight,
      color: '#fff',
      weight: 2,
      fillOpacity: 0.75
    }).bindPopup(buildHighlightPopup(item), { maxWidth: 320 });
    marker._data = item;
    marker._category = 'highlight';
    STATE.markers.highlights.push(marker);
    STATE.layers.highlights.addLayer(marker);
  });

  // Transfers als Polylines
  data.transfers.forEach(item => {
    const points = [item.from_coords, ...(item.waypoints || []), item.to_coords];
    const line = L.polyline(points, {
      color: COLORS.transfer,
      weight: 3,
      opacity: 0.7,
      dashArray: item.includes_ferry ? '8,5' : null
    }).bindPopup(buildTransferPopup(item), { maxWidth: 320 });
    line._data = item;
    line._category = 'transfer';
    STATE.markers.transfers.push(line);
    STATE.layers.transfers.addLayer(line);

    // Mittelpunkt-Marker für Klickbarkeit
    const midIdx = Math.floor(points.length / 2);
    const midPoint = points[midIdx];
    const midMarker = L.circleMarker(midPoint, {
      radius: 5,
      fillColor: COLORS.transfer,
      color: '#fff',
      weight: 1.5,
      fillOpacity: 0.8
    }).bindPopup(buildTransferPopup(item), { maxWidth: 320 });
    midMarker._data = item;
    midMarker._category = 'transfer';
    STATE.markers.transfers.push(midMarker);
    STATE.layers.transfers.addLayer(midMarker);
  });
}

// ─── Filter anwenden ─────────────────────────────────────────
function applyFilters() {
  const f = STATE.filters;

  // Basis-Layer ein/aus
  if (f.showBases) STATE.map.addLayer(STATE.layers.bases);
  else STATE.map.removeLayer(STATE.layers.bases);

  if (f.showHighlights) STATE.map.addLayer(STATE.layers.highlights);
  else STATE.map.removeLayer(STATE.layers.highlights);

  if (f.showTransfers) STATE.map.addLayer(STATE.layers.transfers);
  else STATE.map.removeLayer(STATE.layers.transfers);

  // Wanderungen: Marker-weise filtern
  STATE.layers.hikes.clearLayers();
  if (f.showHikes) {
    STATE.markers.hikes.forEach(marker => {
      const d = marker._data;
      let visible = true;

      if (f.hikeTerrains.length > 0 && !f.hikeTerrains.includes(d.terrain_type)) visible = false;
      if (f.hikeDifficulties.length > 0 && !f.hikeDifficulties.includes(d.difficulty)) visible = false;
      if (f.hikeDurations.length > 0 && !f.hikeDurations.includes(d.duration_category)) visible = false;
      if (f.regionFilter !== 'all' && d.region !== f.regionFilter) visible = false;

      if (visible) STATE.layers.hikes.addLayer(marker);
    });
  }

  // GF: Marker-weise filtern
  STATE.layers.gluten_free.clearLayers();
  if (f.showGF) {
    STATE.markers.gluten_free.forEach(marker => {
      const d = marker._data;
      let visible = true;

      if (f.gfPlaceTypes.length > 0 && !f.gfPlaceTypes.includes(d.place_type)) visible = false;
      if (f.gfStatuses.length > 0 && !f.gfStatuses.includes(d.gluten_free_status)) visible = false;
      if (f.gfReliabilities.length > 0 && !f.gfReliabilities.includes(d.reliability_status)) visible = false;
      if (f.regionFilter !== 'all' && d.region !== f.regionFilter) visible = false;

      if (visible) STATE.layers.gluten_free.addLayer(marker);
    });
  }

  // Basisorte nach Region filtern
  STATE.layers.bases.clearLayers();
  if (f.showBases) {
    STATE.markers.bases.forEach(marker => {
      const d = marker._data;
      let visible = true;
      if (f.regionFilter !== 'all' && d.region !== f.regionFilter) visible = false;
      if (visible) STATE.layers.bases.addLayer(marker);
    });
  }

  // Highlights nach Region filtern
  STATE.layers.highlights.clearLayers();
  if (f.showHighlights) {
    STATE.markers.highlights.forEach(marker => {
      const d = marker._data;
      let visible = true;
      if (f.regionFilter !== 'all' && d.region !== f.regionFilter) visible = false;
      if (visible) STATE.layers.highlights.addLayer(marker);
    });
  }

  updateStats();
  updateListView();
}

// ─── Statistik aktualisieren ─────────────────────────────────
function updateStats() {
  const countLayer = (layer) => {
    let n = 0;
    layer.eachLayer(() => n++);
    return n;
  };

  document.getElementById('stat-bases').textContent      = countLayer(STATE.layers.bases);
  document.getElementById('stat-hikes').textContent      = countLayer(STATE.layers.hikes);
  document.getElementById('stat-gf').textContent         = countLayer(STATE.layers.gluten_free);
  document.getElementById('stat-highlights').textContent = countLayer(STATE.layers.highlights);
  // Transfers: Linien + Mittelpunktmarker, halbieren
  let tCount = 0;
  STATE.layers.transfers.eachLayer(() => tCount++);
  document.getElementById('stat-transfers').textContent = Math.ceil(tCount / 2);
}

// ─── Listenansicht aktualisieren ─────────────────────────────
function updateListView() {
  const container = document.getElementById('list-content');
  container.innerHTML = '';

  const addSection = (title, items, buildFn) => {
    if (items.length === 0) return;
    const h = document.createElement('div');
    h.className = 'list-section-title';
    h.textContent = title;
    container.appendChild(h);
    items.forEach(item => {
      const el = buildFn(item);
      container.appendChild(el);
    });
  };

  // Sichtbare Marker sammeln
  const visibleBases = [];
  STATE.layers.bases.eachLayer(m => visibleBases.push(m._data));

  const visibleHikes = [];
  STATE.layers.hikes.eachLayer(m => visibleHikes.push(m._data));

  const visibleGF = [];
  STATE.layers.gluten_free.eachLayer(m => visibleGF.push(m._data));

  const visibleHighlights = [];
  STATE.layers.highlights.eachLayer(m => visibleHighlights.push(m._data));

  const buildListItem = (item, color, subtitle) => {
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `
      <div class="list-item-header">
        <div class="list-item-dot" style="background:${color}"></div>
        <div class="list-item-name">${item.name}${item.approximate_location ? approxBadge() : ''}${reliabilityBadge(item.reliability_status)}</div>
      </div>
      <div class="list-item-meta">${subtitle}</div>`;
    div.addEventListener('click', () => {
      if (item.latitude) {
        STATE.map.setView([item.latitude, item.longitude], 12, { animate: true });
      }
    });
    return div;
  };

  addSection('Basisorte', visibleBases, item =>
    buildListItem(item, COLORS.base, `${item.county} · ${item.recommended_nights}`)
  );

  addSection('Wanderungen', visibleHikes, item =>
    buildListItem(item, COLORS.hike, `${item.region} · ${item.duration} · ${DIFFICULTY_LABELS[item.difficulty]||item.difficulty} · ${TERRAIN_LABELS[item.terrain_type]||item.terrain_type}`)
  );

  addSection('Glutenfrei / GF-Hinweise', visibleGF, item =>
    buildListItem(item, COLORS.gf, `${item.region} · ${item.type} · ${GF_STATUS_LABELS[item.gluten_free_status]||item.gluten_free_status}`)
  );

  addSection('Highlights', visibleHighlights, item =>
    buildListItem(item, COLORS.highlight, `${item.region} · ${item.type}`)
  );

  if (container.children.length === 0) {
    container.innerHTML = '<div class="no-results">Keine Einträge entsprechen den aktiven Filtern.</div>';
  }
}

// ─── Transfertabelle rendern ──────────────────────────────────
function renderTransferTable(data) {
  const wrap = document.getElementById('transfer-table-wrap');
  let html = `<table class="transfer-table">
    <thead>
      <tr>
        <th>Von</th>
        <th>Nach</th>
        <th>Distanz</th>
        <th>Fahrzeit</th>
        <th>Fähre</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>`;

  data.transfers.forEach(t => {
    const ferry = t.includes_ferry
      ? `<span class="ferry-icon">Ja</span>`
      : '–';
    html += `<tr>
      <td>${t.from}</td>
      <td>${t.to}</td>
      <td>${t.distance_km}</td>
      <td>${t.drive_time_hours}</td>
      <td>${ferry}</td>
      <td>${trafficDot(t.reliability_status)}${RELIABILITY_LABELS[t.reliability_status]||t.reliability_status}</td>
    </tr>`;
  });

  html += '</tbody></table>';
  wrap.innerHTML = html;

  // Gesamtdistanz
  let minTotal = 0, maxTotal = 0;
  data.transfers.forEach(t => {
    minTotal += t.distance_km_min || 0;
    maxTotal += t.distance_km_max || 0;
  });
  const summary = document.getElementById('transfer-summary');
  if (summary) {
    summary.textContent = `Gesamtroute (Näherung): ca. ${minTotal}–${maxTotal} km`;
  }
}

// ─── Sidebar-Tabs ────────────────────────────────────────────
function initTabs() {
  const tabs = document.querySelectorAll('.tab-btn');
  const panels = document.querySelectorAll('.tab-panel');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      panels.forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      const target = document.getElementById(tab.dataset.tab);
      if (target) target.classList.add('active');
    });
  });
}

// ─── Filter-UI initialisieren ─────────────────────────────────
function initFilters() {
  // Haupt-Kategorien
  bindToggle('filter-bases',      v => { STATE.filters.showBases = v; applyFilters(); });
  bindToggle('filter-hikes',      v => { STATE.filters.showHikes = v; applyFilters(); });
  bindToggle('filter-gf',         v => { STATE.filters.showGF = v; applyFilters(); });
  bindToggle('filter-highlights', v => { STATE.filters.showHighlights = v; applyFilters(); });
  bindToggle('filter-transfers',  v => { STATE.filters.showTransfers = v; applyFilters(); });

  // Wanderungen – Gelände
  bindCheckboxGroup('hike-terrain', v => { STATE.filters.hikeTerrains = v; applyFilters(); });
  // Wanderungen – Schwierigkeit
  bindCheckboxGroup('hike-difficulty', v => { STATE.filters.hikeDifficulties = v; applyFilters(); });
  // Wanderungen – Dauer
  bindCheckboxGroup('hike-duration', v => { STATE.filters.hikeDurations = v; applyFilters(); });

  // GF – Typ
  bindCheckboxGroup('gf-type', v => { STATE.filters.gfPlaceTypes = v; applyFilters(); });
  // GF – Status
  bindCheckboxGroup('gf-status', v => { STATE.filters.gfStatuses = v; applyFilters(); });
  // GF – Verlässlichkeit
  bindCheckboxGroup('gf-reliability', v => { STATE.filters.gfReliabilities = v; applyFilters(); });

  // Region
  const regionSelect = document.getElementById('filter-region');
  if (regionSelect) {
    regionSelect.addEventListener('change', () => {
      STATE.filters.regionFilter = regionSelect.value;
      applyFilters();
    });
  }

  // Reset-Button
  const resetBtn = document.getElementById('btn-reset-filters');
  if (resetBtn) {
    resetBtn.addEventListener('click', resetFilters);
  }

  // Schnellfilter-Buttons
  const btnOnlyHikes = document.getElementById('btn-only-hikes');
  if (btnOnlyHikes) {
    btnOnlyHikes.addEventListener('click', () => {
      resetFilters(false);
      STATE.filters.showBases = false;
      STATE.filters.showGF = false;
      STATE.filters.showHighlights = false;
      STATE.filters.showTransfers = false;
      syncToggleUI();
      applyFilters();
    });
  }

  const btnOnlyGF = document.getElementById('btn-only-gf');
  if (btnOnlyGF) {
    btnOnlyGF.addEventListener('click', () => {
      resetFilters(false);
      STATE.filters.showBases = false;
      STATE.filters.showHikes = false;
      STATE.filters.showHighlights = false;
      STATE.filters.showTransfers = false;
      syncToggleUI();
      applyFilters();
    });
  }

  // Fit Route Button
  const btnFit = document.getElementById('btn-fit-route');
  if (btnFit) {
    btnFit.addEventListener('click', fitRoute);
  }
}

function bindToggle(id, callback) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('change', () => callback(el.checked));
}

function bindCheckboxGroup(name, callback) {
  const checkboxes = document.querySelectorAll(`input[data-group="${name}"]`);
  checkboxes.forEach(cb => {
    cb.addEventListener('change', () => {
      const selected = Array.from(checkboxes).filter(c => c.checked).map(c => c.value);
      callback(selected);
    });
  });
}

function resetFilters(doApply = true) {
  STATE.filters = {
    showBases: true,
    showHikes: true,
    showGF: true,
    showHighlights: true,
    showTransfers: true,
    hikeTerrains: [],
    hikeDifficulties: [],
    hikeDurations: [],
    gfPlaceTypes: [],
    gfStatuses: [],
    gfReliabilities: [],
    regionFilter: 'all'
  };
  syncToggleUI();
  // Alle Checkboxen deselektieren
  document.querySelectorAll('input[data-group]').forEach(cb => cb.checked = false);
  const regionSelect = document.getElementById('filter-region');
  if (regionSelect) regionSelect.value = 'all';
  if (doApply) applyFilters();
}

function syncToggleUI() {
  const map = {
    'filter-bases':      STATE.filters.showBases,
    'filter-hikes':      STATE.filters.showHikes,
    'filter-gf':         STATE.filters.showGF,
    'filter-highlights': STATE.filters.showHighlights,
    'filter-transfers':  STATE.filters.showTransfers
  };
  Object.entries(map).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.checked = val;
  });
}

// ─── Globale Hilfsfunktionen (für Popup-Buttons) ─────────────
window.filterByRegion = function(region) {
  STATE.filters.regionFilter = region;
  const regionSelect = document.getElementById('filter-region');
  if (regionSelect) regionSelect.value = region;
  applyFilters();
  // Zum Filter-Tab wechseln
  const filterTab = document.querySelector('[data-tab="filter-panel"]');
  if (filterTab) filterTab.click();
};

window.fitRoute = function() {
  const allPoints = [];
  STATE.data.bases.forEach(b => allPoints.push([b.latitude, b.longitude]));
  STATE.data.transfers.forEach(t => {
    allPoints.push(t.from_coords);
    allPoints.push(t.to_coords);
  });
  if (allPoints.length > 0) {
    STATE.map.fitBounds(L.latLngBounds(allPoints), { padding: [30, 30] });
  }
};

// ─── Methodik-Panel befüllen ──────────────────────────────────
function renderMethodik(data) {
  const panel = document.getElementById('methodik-panel');
  if (!panel) return;
  panel.innerHTML = `
    <h2>Methodik &amp; Datenqualität</h2>
    <p>${data.meta.description}</p>
    <h3>Verlässlichkeitsstatus (Ampelfarben)</h3>
    <div class="methodik-legend">
      <div class="methodik-legend-item">
        <div class="legend-dot" style="background:#2a8a3a"></div>
        <div><strong>Bestätigt (grün)</strong> – Offiziell dokumentiert oder aus zuverlässiger Quelle</div>
      </div>
      <div class="methodik-legend-item">
        <div class="legend-dot" style="background:#c8a020"></div>
        <div><strong>Allgemeiner Hinweis (gelb)</strong> – Plausibel, allgemein bekannt, aber nicht einzelbetrieblich geprüft</div>
      </div>
      <div class="methodik-legend-item">
        <div class="legend-dot" style="background:#c83030"></div>
        <div><strong>Zu prüfen (rot)</strong> – Unsicher, vor Reise unbedingt selbst verifizieren</div>
      </div>
    </div>
    <h3>Koordinaten</h3>
    <p>Wanderungen und GF-Orte ohne exakt verifizierten Startpunkt sind als <span class="approx-badge">ungefähre Lage</span> markiert. Es werden Ortszentren oder Regionsmarker verwendet. Genaue Startpunkte bitte vor Ort oder über aktuelle Wanderkarten prüfen.</p>
    <h3>Empfohlene Nächte</h3>
    <p>Alle Nächteangaben sind Planungsvorschläge und keine harten Fakten. Individuelle Reisegeschwindigkeit und Interessen können abweichen.</p>
    <h3>Transferzeiten</h3>
    <p>Alle Distanz- und Fahrzeitangaben sind Näherungswerte. Tatsächliche Fahrtzeiten hängen von Route, Verkehr, Wetter und Pausen ab. Bitte vor Reise mit aktuellem Kartendienst prüfen.</p>
    <h3>Glutenfreie Versorgung</h3>
    <p>Nur für Killarney liegen konkret genannte Betriebe vor (aus allgemeinen Reiseberichten). Alle anderen GF-Einträge sind allgemeine regionale Einschätzungen. Keine Einzelbetriebe außerhalb Killarney wurden systematisch verifiziert. Bitte immer direkt beim Betrieb nachfragen.</p>
    <h3>Datenstand</h3>
    <p>Stand: ${data.meta.last_updated}. Alle Angaben ohne Gewähr.</p>`;
}

// ─── Routen-Übersicht rendern ─────────────────────────────────
function renderRouteOverview(data) {
  const panel = document.getElementById('route-panel');
  if (!panel) return;

  let html = `<div class="info-box info-blue">Diese Karte zeigt eine empfohlene 12–14-tägige Irland-Autorundreise mit vier Basisorten. Alle Angaben sind Planungsvorschläge.</div>`;

  html += `<div class="list-section-title">Empfohlene Route</div>`;
  const routeOrder = ['Dublin Flughafen', ...data.bases.map(b => b.name), 'Dublin Flughafen'];
  html += `<div style="font-size:0.82rem;line-height:1.8;padding:6px 0;">`;
  routeOrder.forEach((stop, i) => {
    if (i < routeOrder.length - 1) {
      html += `<div style="display:flex;align-items:center;gap:6px;">
        <div style="width:10px;height:10px;border-radius:50%;background:${i === 0 || i === routeOrder.length - 1 ? '#888' : COLORS.base};flex-shrink:0;"></div>
        <strong>${stop}</strong>
      </div>
      <div style="padding-left:14px;color:#888;font-size:0.74rem;">↓</div>`;
    } else {
      html += `<div style="display:flex;align-items:center;gap:6px;">
        <div style="width:10px;height:10px;border-radius:50%;background:#888;flex-shrink:0;"></div>
        <strong>${stop}</strong>
      </div>`;
    }
  });
  html += `</div>`;

  html += `<div class="list-section-title" style="margin-top:14px;">Basisorte im Überblick</div>`;
  data.bases.forEach(b => {
    html += `<div class="list-item" onclick="STATE.map.setView([${b.latitude},${b.longitude}],12,{animate:true})">
      <div class="list-item-header">
        <div class="list-item-dot" style="background:${COLORS.base}"></div>
        <div class="list-item-name">${b.name} ${reliabilityBadge(b.reliability_status)}</div>
      </div>
      <div class="list-item-meta">${b.county} · ${b.recommended_nights}</div>
    </div>`;
  });

  panel.innerHTML = html;
}

// ─── Haupt-Initialisierung ────────────────────────────────────
async function init() {
  try {
    const response = await fetch('data.json');
    if (!response.ok) throw new Error(`Fehler beim Laden von data.json: ${response.status}`);
    const data = await response.json();
    STATE.data = data;

    initMap();
    createMarkers(data);
    initTabs();
    initFilters();
    applyFilters();
    renderTransferTable(data);
    renderMethodik(data);
    renderRouteOverview(data);

    // Initiale Kartenansicht
    window.fitRoute();

  } catch (err) {
    console.error('Initialisierungsfehler:', err);
    document.getElementById('map').innerHTML =
      `<div style="padding:30px;color:#c00;font-family:sans-serif;">
        <strong>Fehler beim Laden der Kartendaten.</strong><br>
        ${err.message}<br><br>
        Bitte stelle sicher, dass data.json im selben Verzeichnis liegt und die Seite über einen lokalen Webserver geöffnet wird (z.B. <code>python3 -m http.server</code>).
      </div>`;
  }
}

// ─── Start ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);
