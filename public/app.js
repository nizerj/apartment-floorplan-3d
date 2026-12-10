const fixtureSelect = document.getElementById('fixture-select');
const btnAnalyze = document.getElementById('btn-analyze');
const btnExportObj = document.getElementById('btn-export-obj');
const planSvg = document.getElementById('plan-svg');
const isoCanvas = document.getElementById('iso-canvas');
const jsonEditor = document.getElementById('json-editor');
const roomsTbody = document.querySelector('#rooms-table tbody');
const summaryTotals = document.getElementById('summary-totals');
const validationStatus = document.getElementById('validation-status');
const validationMessages = document.getElementById('validation-messages');
const yawSlider = document.getElementById('yaw-slider');
const pitchSlider = document.getElementById('pitch-slider');
const zoomSlider = document.getElementById('zoom-slider');

let currentState = null;

const ROOM_COLORS = {
  living: '#1e3a5f',
  kitchen: '#3f2e1e',
  bedroom: '#29254a',
  bathroom: '#164e4d',
  hallway: '#27303f',
  dining: '#3a2d44',
  study: '#1f3b3b',
  utility: '#33363b',
};

function render2D(plan, analysis) {
  const { minX, minY, width, depth } = analysis.bounds;
  const pad = 1.0;
  planSvg.setAttribute('viewBox', `${minX - pad} ${minY - pad} ${width + pad * 2} ${depth + pad * 2}`);
  const parts = [];

  for (const room of plan.rooms) {
    const pts = room.polygon.map(([x, y]) => `${x},${y}`).join(' ');
    const fill = ROOM_COLORS[room.type] ?? '#27303f';
    parts.push(`<polygon points="${pts}" fill="${fill}" fill-opacity="0.75" stroke="#475569" stroke-width="0.03" />`);
  }

  for (const item of plan.furniture ?? []) {
    const rad = item.rotationDeg ?? 0;
    parts.push(
      `<g transform="translate(${item.x}, ${item.y}) rotate(${rad})">` +
      `<rect x="${-item.width / 2}" y="${-item.depth / 2}" width="${item.width}" height="${item.depth}" fill="#64748b" fill-opacity="0.55" stroke="#cbd5e1" stroke-width="0.03" rx="0.04" />` +
      `</g>`
    );
  }

  const wallMap = new Map(plan.walls.map((w) => [w.id, w]));
  for (const wall of plan.walls) {
    parts.push(
      `<line x1="${wall.start[0]}" y1="${wall.start[1]}" x2="${wall.end[0]}" y2="${wall.end[1]}" ` +
      `stroke="${wall.exterior ? '#e2e8f0' : '#94a3b8'}" stroke-width="${wall.thickness}" stroke-linecap="square" />`
    );
  }

  for (const win of plan.windows ?? []) {
    const w = wallMap.get(win.wallId);
    if (!w) continue;
    const cx = w.start[0] + (w.end[0] - w.start[0]) * win.offset;
    const cy = w.start[1] + (w.end[1] - w.start[1]) * win.offset;
    const dx = w.end[0] - w.start[0];
    const dy = w.end[1] - w.start[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = (dx / len) * (win.width / 2);
    const uy = (dy / len) * (win.width / 2);
    parts.push(`<line x1="${cx - ux}" y1="${cy - uy}" x2="${cx + ux}" y2="${cy + uy}" stroke="#38bdf8" stroke-width="${w.thickness * 0.65}" />`);
  }

  for (const door of plan.doors ?? []) {
    const w = wallMap.get(door.wallId);
    if (!w) continue;
    const cx = w.start[0] + (w.end[0] - w.start[0]) * door.offset;
    const cy = w.start[1] + (w.end[1] - w.start[1]) * door.offset;
    const dx = w.end[0] - w.start[0];
    const dy = w.end[1] - w.start[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = (dx / len) * (door.width / 2);
    const uy = (dy / len) * (door.width / 2);
    parts.push(`<line x1="${cx - ux}" y1="${cy - uy}" x2="${cx + ux}" y2="${cy + uy}" stroke="#f59e0b" stroke-width="${w.thickness * 0.85}" />`);
  }

  for (const r of analysis.rooms) {
    parts.push(
      `<text x="${r.centroid[0]}" y="${r.centroid[1]}" fill="#f8fafc" font-size="0.34" text-anchor="middle" dominant-baseline="central">${r.label}</text>` +
      `<text x="${r.centroid[0]}" y="${r.centroid[1] + 0.42}" fill="#94a3b8" font-size="0.26" text-anchor="middle">${r.area.toFixed(1)} m²</text>`
    );
  }

  planSvg.innerHTML = parts.join('');
}

function render3D() {
  if (!currentState || !currentState.mesh) return;
  const ctx = isoCanvas.getContext('2d');
  const w = isoCanvas.width;
  const h = isoCanvas.height;
  ctx.clearRect(0, 0, w, h);

  const { bounds } = currentState.analysis;
  const cx = bounds.minX + bounds.width / 2;
  const cy = bounds.minY + bounds.depth / 2;
  const cz = currentState.plan.ceilingHeight / 2;

  const yaw = (Number(yawSlider.value) * Math.PI) / 180;
  const pitch = (Number(pitchSlider.value) * Math.PI) / 180;
  const scale = Number(zoomSlider.value);

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const project = ([vx, vy, vz]) => {
    const x = vx - cx;
    const y = vy - cy;
    const z = vz - cz;
    const rx = x * cosY - y * sinY;
    const ry = x * sinY + y * cosY;
    const rz = z * cosP - ry * sinP;
    const depth = z * sinP + ry * cosP;
    return [w / 2 + rx * scale, h / 2 - rz * scale, depth];
  };

  const { vertices, edges, openings } = currentState.mesh;
  const projected = vertices.map(project);

  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const [a, b] of edges) {
    const pa = projected[a];
    const pb = projected[b];
    ctx.moveTo(pa[0], pa[1]);
    ctx.lineTo(pb[0], pb[1]);
  }
  ctx.stroke();

  for (const op of openings ?? []) {
    ctx.strokeStyle = op.kind === 'door' ? '#f59e0b' : '#38bdf8';
    ctx.lineWidth = 1.6;
    const base = op.quad.map(([x, y]) => project([x, y, op.z0]));
    const top = op.quad.map(([x, y]) => project([x, y, op.z1]));
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      ctx.moveTo(base[i][0], base[i][1]);
      ctx.lineTo(base[next][0], base[next][1]);
      ctx.moveTo(top[i][0], top[i][1]);
      ctx.lineTo(top[next][0], top[next][1]);
      ctx.moveTo(base[i][0], base[i][1]);
      ctx.lineTo(top[i][0], top[i][1]);
    }
    ctx.stroke();
  }
}

function renderMetrics(data) {
  const { validation, analysis } = data;
  validationStatus.textContent = validation.valid ? 'VALID' : 'INVALID';
  validationStatus.className = `status ${validation.valid ? 'ok' : 'err'}`;
  validationMessages.textContent = [...validation.errors, ...validation.warnings].join(' | ');

  if (!analysis) {
    summaryTotals.textContent = '';
    roomsTbody.innerHTML = '';
    return;
  }

  const t = analysis.totals;
  summaryTotals.textContent =
    `${t.roomCount} rooms · ${t.totalRoomArea.toFixed(1)} m² · ` +
    `${t.wallCount} walls (${t.totalWallLength.toFixed(1)} m) · ` +
    `${t.doorCount} doors · ${t.windowCount} windows`;

  roomsTbody.innerHTML = analysis.rooms
    .map(
      (r) =>
        `<tr>` +
        `<td>${r.label}</td>` +
        `<td>${r.type}</td>` +
        `<td>${r.area.toFixed(2)}</td>` +
        `<td>${r.perimeter.toFixed(2)}</td>` +
        `<td>${r.winding}</td>` +
        `</tr>`
    )
    .join('');
}

async function loadFixture(name) {
  const res = await fetch(`/api/fixtures/${encodeURIComponent(name)}`);
  const data = await res.json();
  currentState = data;
  jsonEditor.value = JSON.stringify(data.plan, null, 2);
  renderMetrics(data);
  if (data.validation.valid) {
    render2D(data.plan, data.analysis);
    render3D();
  }
}

async function analyzeCurrentJson() {
  try {
    const plan = JSON.parse(jsonEditor.value);
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(plan),
    });
    const data = await res.json();
    currentState = { plan, ...data };
    renderMetrics(data);
    if (data.validation.valid) {
      render2D(plan, data.analysis);
      render3D();
    }
  } catch (err) {
    validationStatus.textContent = 'JSON ERROR';
    validationStatus.className = 'status err';
    validationMessages.textContent = err.message;
  }
}

async function exportObj() {
  const plan = JSON.parse(jsonEditor.value);
  const res = await fetch('/api/export.obj', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(plan),
  });
  if (!res.ok) return;
  const text = await res.text();
  const blob = new Blob([text], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'apartment_extrusion.obj';
  a.click();
}

async function init() {
  const res = await fetch('/api/fixtures');
  const { fixtures } = await res.json();
  fixtureSelect.innerHTML = fixtures.map((f) => `<option value="${f}">${f}</option>`).join('');
  if (fixtures.length > 0) {
    await loadFixture(fixtures[0]);
  }
}

fixtureSelect.addEventListener('change', (e) => loadFixture(e.target.value));
btnAnalyze.addEventListener('click', analyzeCurrentJson);
btnExportObj.addEventListener('click', exportObj);
yawSlider.addEventListener('input', render3D);
pitchSlider.addEventListener('input', render3D);
zoomSlider.addEventListener('input', render3D);

init();
