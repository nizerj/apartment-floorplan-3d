// Apartment Floorplan 3D — Studio HUD & Interactive 2D/3D Canvas Engine

const MIN_WALKWAY_CLEARANCE_M = 0.65;
const FLUSH_TOLERANCE_M = 0.2;
const GRID_SNAP_M = 0.05;
const AUTOSAVE_PREFIX = 'afp3d:autosave:';
const WALL_PAINT_SWATCHES = [
  { name: 'Chalk White', hex: '#f8fafc' },
  { name: 'Warm Alabaster', hex: '#f5f0e6' },
  { name: 'Soft Greige', hex: '#d6d3cd' },
  { name: 'Sage Mist', hex: '#cbd5c0' },
  { name: 'Dusty Blue', hex: '#bfcdd9' },
  { name: 'Terracotta Clay', hex: '#d4a373' },
  { name: 'Slate Charcoal', hex: '#475569' },
  { name: 'Deep Navy', hex: '#334155' },
];

const LIGHTING_PRESETS = {
  day: {
    mode: 'day',
    ambient: 0.48,
    diffuse: 0.52,
    direction: [0.45, -0.55, 0.7],
    tint: [1.0, 0.98, 0.94],
    bgTop: '#1a2333',
    bgBottom: '#0e141f',
    gridMajor: 'rgba(148, 163, 184, 0.16)',
    gridMinor: 'rgba(148, 163, 184, 0.06)',
  },
  night: {
    mode: 'night',
    ambient: 0.25,
    diffuse: 0.37,
    direction: [-0.35, 0.45, 0.82],
    tint: [0.74, 0.84, 1.0],
    bgTop: '#080c15',
    bgBottom: '#05070d',
    gridMajor: 'rgba(96, 165, 250, 0.14)',
    gridMinor: 'rgba(96, 165, 250, 0.05)',
  },
};

const ROOM_FLOOR_STYLES = {
  living: { color: '#7a5c43', pattern: 'wood' },
  bedroom: { color: '#6b5340', pattern: 'wood' },
  dining: { color: '#72563f', pattern: 'wood' },
  study: { color: '#634d3b', pattern: 'wood' },
  kitchen: { color: '#5b6169', pattern: 'tile' },
  bathroom: { color: '#46686b', pattern: 'tile' },
  utility: { color: '#50555d', pattern: 'tile' },
  balcony: { color: '#526247', pattern: 'tile' },
  hallway: { color: '#5c5852', pattern: 'tile' },
  entry: { color: '#5a5c62', pattern: 'tile' },
};

const CATEGORY_LABELS = {
  all: 'All',
  sofas: 'Sofas',
  dining: 'Dining',
  beds: 'Beds',
  desks: 'Desks',
  kitchen: 'Kitchen',
  appliances: 'Appliances',
  bathroom: 'Bathroom',
  plants: 'Plants',
};

// DOM Elements
const canvas = document.getElementById('scene-canvas');
const ctx = canvas.getContext('2d');
const labelsLayer = document.getElementById('labels-layer');
const sidebar = document.getElementById('sidebar');
const inspector = document.getElementById('inspector');
const toastEl = document.getElementById('toast');

const btnToggleSidebar = document.getElementById('btn-toggle-sidebar');
const projectTitleEl = document.getElementById('project-title');
const areaBadgeEl = document.getElementById('area-badge');
const projectSubtitleEl = document.getElementById('project-subtitle');

const camButtons = [...document.querySelectorAll('[data-cam]')];
const wallButtons = [...document.querySelectorAll('[data-walls]')];
const btnLabels = document.getElementById('btn-labels');
const btnLighting = document.getElementById('btn-lighting');
const btnClearance = document.getElementById('btn-clearance');
const btnRuler = document.getElementById('btn-ruler');
const btnWallPaint = document.getElementById('btn-wall-paint');
const rulerPanel = document.getElementById('ruler-panel');
const rulerStatusEl = document.getElementById('ruler-status');
const measurementsListEl = document.getElementById('measurements-list');
const btnCloseRuler = document.getElementById('btn-close-ruler');
const btnClearMeasurements = document.getElementById('btn-clear-measurements');
const wallPaintPanel = document.getElementById('wall-paint-panel');
const paintSwatchesEl = document.getElementById('paint-swatches');
const wallPaintCustom = document.getElementById('wall-paint-custom');
const wallPaintHex = document.getElementById('wall-paint-hex');
const btnClosePaint = document.getElementById('btn-close-paint');
const btnPaintAll = document.getElementById('btn-paint-all');
const btnPaintReset = document.getElementById('btn-paint-reset');
const btnSuggestLayout = document.getElementById('btn-suggest-layout');
const btnCatalogSuggest = document.getElementById('btn-catalog-suggest');

const tabButtons = [...document.querySelectorAll('.tab-btn')];
const tabPanels = [...document.querySelectorAll('.tab-panel')];

const catalogSearch = document.getElementById('catalog-search');
const categoryPillsEl = document.getElementById('category-pills');
const catalogGridEl = document.getElementById('catalog-grid');

const metaAreaEl = document.getElementById('meta-area');
const metaCountsEl = document.getElementById('meta-counts');
const metaCeilingEl = document.getElementById('meta-ceiling');
const metaClearanceEl = document.getElementById('meta-clearance');
const roomsListEl = document.getElementById('rooms-list');
const clearanceDiagnosticsEl = document.getElementById('clearance-diagnostics');

const fixtureSelect = document.getElementById('fixture-select');
const btnReloadFixture = document.getElementById('btn-reload-fixture');
const btnExportJson = document.getElementById('btn-export-json');
const btnImportJson = document.getElementById('btn-import-json');
const btnExportObj = document.getElementById('btn-export-obj');
const btnClearAll = document.getElementById('btn-clear-all');
const fileJsonInput = document.getElementById('file-json-input');
const validationStatusEl = document.getElementById('validation-status');
const validationMessagesEl = document.getElementById('validation-messages');
const jsonEditor = document.getElementById('json-editor');
const btnApplyJson = document.getElementById('btn-apply-json');

const inspTitleEl = document.getElementById('insp-title');
const inspSubtitleEl = document.getElementById('insp-subtitle');
const btnCloseInspector = document.getElementById('btn-close-inspector');
const btnRot90 = document.getElementById('btn-rot90');
const btnSnapGrid = document.getElementById('btn-snap-grid');
const inspDimX = document.getElementById('insp-dim-x');
const inspDimY = document.getElementById('insp-dim-y');
const inspDimZ = document.getElementById('insp-dim-z');
const inspPosX = document.getElementById('insp-pos-x');
const inspPosY = document.getElementById('insp-pos-y');
const inspRotDeg = document.getElementById('insp-rot-deg');
const inspColor = document.getElementById('insp-color');
const inspColorHex = document.getElementById('insp-color-hex');
const inspClearanceBox = document.getElementById('insp-clearance-box');
const inspClearanceBadge = document.getElementById('insp-clearance-badge');
const inspClearanceDetail = document.getElementById('insp-clearance-detail');
const btnDuplicate = document.getElementById('btn-duplicate');
const btnDelete = document.getElementById('btn-delete');

// Application State
const state = {
  plan: null,
  analysis: null,
  clearance: null,
  validation: { valid: true, errors: [], warnings: [] },
  catalog: [],
  categories: [],
  activeCategory: 'all',
  searchQuery: '',
  cameraMode: 'orbit', // 'orbit' | 'top' | 'iso'
  wallMode: 'cutaway', // 'cutaway' | 'full' | 'low'
  showLabels: true,
  lighting: 'day', // 'day' | 'night'
  showClearance: true,
  snapGrid: true,
  toolMode: 'move',
  selectedId: null,
  focusedRoomId: null,
  camera: {
    yawDeg: 35,
    pitchDeg: 34,
    scale: 52,
    targetX: 5,
    targetY: 4,
    cz: 1.375,
  },
  viewport: {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: window.devicePixelRatio || 1,
  },
  interactionMode: 'select', // 'select' | 'ruler' | 'paint'
  measurements: [], // Array of { id, start: [x, y], end: [x, y], distance }
  rulerDraft: null, // { start: [x, y], current: [x, y] } | null
  wallPaintColor: '#f5f0e6',
  hoveredWallId: null,
  currentFixtureName: null,
  defaultWallColors: {},
  hitRegions: [], // Array of { id, poly: [[sx, sy], ...] } in draw order
  wallHitRegions: [], // Array of { wallId, poly: [[sx, sy], ...] } in draw order
  animFrame: null,
  analyzeTimer: null,
  toastTimer: null,
};

// Pointer / Drag State
const pointer = {
  active: false,
  mode: null, // 'orbit' | 'pan' | 'move-item'
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  itemOffset: [0, 0],
  movedItem: false,
};

// ============================================================================
// Geometry & Math Utilities
// ============================================================================

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function snapValue(v, step = GRID_SNAP_M) {
  return state.snapGrid ? Math.round(v / step) * step : v;
}

function round4(v) {
  return Number(v.toFixed(4));
}

function signedPolygonArea(polygon) {
  if (!Array.isArray(polygon) || polygon.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const [x1, y1] = polygon[i];
    const [x2, y2] = polygon[(i + 1) % polygon.length];
    sum += x1 * y2 - x2 * y1;
  }
  return 0.5 * sum;
}

function polygonArea(polygon) {
  return Math.abs(signedPolygonArea(polygon));
}

function polygonCentroid(polygon) {
  if (!Array.isArray(polygon) || polygon.length === 0) return [0, 0];
  const area = signedPolygonArea(polygon);
  if (Math.abs(area) < 1e-9) {
    const sx = polygon.reduce((a, p) => a + p[0], 0);
    const sy = polygon.reduce((a, p) => a + p[1], 0);
    return [sx / polygon.length, sy / polygon.length];
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < polygon.length; i++) {
    const [x1, y1] = polygon[i];
    const [x2, y2] = polygon[(i + 1) % polygon.length];
    const cross = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  const f = 1 / (6 * area);
  return [cx * f, cy * f];
}

function pointInPolygon2D(pt, poly) {
  const [px, py] = pt;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const hit = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-18) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function furnitureCorners(item) {
  const hw = item.width / 2;
  const hd = item.depth / 2;
  const rad = ((item.rotationDeg ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const local = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];
  return local.map(([lx, ly]) => [item.x + lx * cos - ly * sin, item.y + lx * sin + ly * cos]);
}

function ensureCcw2D(poly) {
  return signedPolygonArea(poly) >= 0 ? poly : [...poly].reverse();
}

function computePlanBounds(plan) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const track = ([x, y]) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };
  for (const r of plan.rooms ?? []) {
    for (const p of r.polygon ?? []) track(p);
  }
  for (const w of plan.walls ?? []) {
    track(w.start);
    track(w.end);
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 10, maxY: 8, width: 10, depth: 8 };
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    depth: maxY - minY,
  };
}

// ============================================================================
// Client-Side Clearance & Doorway Swing Engine (mirrors src/clearance.js)
// ============================================================================

function dot2(a, b) {
  return a[0] * b[0] + a[1] * b[1];
}

function pointToSegmentDist(p, a, b) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-18) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = clamp(((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / lenSq, 0, 1);
  return Math.hypot(p[0] - (a[0] + t * abx), p[1] - (a[1] + t * aby));
}

function getAabb(corners) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of corners) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

function getFurnitureObb(item) {
  const rad = ((item.rotationDeg ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const corners = furnitureCorners(item);
  return {
    id: item.id,
    kind: item.kind,
    roomId: item.roomId ?? null,
    center: [item.x, item.y],
    halfExtents: [item.width / 2, item.depth / 2],
    axes: [
      [cos, sin],
      [-sin, cos],
    ],
    corners,
    aabb: getAabb(corners),
  };
}

function getWallObb(wall) {
  const [x1, y1] = wall.start;
  const [x2, y2] = wall.end;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ux = len > 1e-12 ? dx / len : 1;
  const uy = len > 1e-12 ? dy / len : 0;
  const nx = -uy;
  const ny = ux;
  const hw = len / 2;
  const hd = wall.thickness / 2;
  const corners = [
    [x1 + nx * hd, y1 + ny * hd],
    [x2 + nx * hd, y2 + ny * hd],
    [x2 - nx * hd, y2 - ny * hd],
    [x1 - nx * hd, y1 - ny * hd],
  ];
  return {
    id: wall.id,
    center: [(x1 + x2) / 2, (y1 + y2) / 2],
    halfExtents: [hw, hd],
    axes: [
      [ux, uy],
      [nx, ny],
    ],
    corners,
    aabb: getAabb(corners),
  };
}

function obbsOverlap(a, b, eps = 1e-6) {
  const axes = [...a.axes, ...b.axes];
  const delta = [b.center[0] - a.center[0], b.center[1] - a.center[1]];
  let minPen = Infinity;
  for (const axis of axes) {
    const dist = Math.abs(dot2(delta, axis));
    const projA = a.halfExtents[0] * Math.abs(dot2(a.axes[0], axis)) + a.halfExtents[1] * Math.abs(dot2(a.axes[1], axis));
    const projB = b.halfExtents[0] * Math.abs(dot2(b.axes[0], axis)) + b.halfExtents[1] * Math.abs(dot2(b.axes[1], axis));
    const overlap = projA + projB - dist;
    if (overlap <= eps) return { overlaps: false, penetrationDepth: 0 };
    if (overlap < minPen) minPen = overlap;
  }
  return { overlaps: true, penetrationDepth: Number.isFinite(minPen) ? minPen : 0 };
}

function polygonsOverlap(polyA, polyB, eps = 1e-6) {
  let minPen = Infinity;
  for (const poly of [polyA, polyB]) {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const ex = p2[0] - p1[0];
      const ey = p2[1] - p1[1];
      const len = Math.hypot(ex, ey);
      if (len < 1e-12) continue;
      const axis = [-ey / len, ex / len];
      let minA = Infinity;
      let maxA = -Infinity;
      for (const v of polyA) {
        const p = dot2(v, axis);
        if (p < minA) minA = p;
        if (p > maxA) maxA = p;
      }
      let minB = Infinity;
      let maxB = -Infinity;
      for (const v of polyB) {
        const p = dot2(v, axis);
        if (p < minB) minB = p;
        if (p > maxB) maxB = p;
      }
      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
      if (overlap <= eps) return { overlaps: false, penetrationDepth: 0 };
      if (overlap < minPen) minPen = overlap;
    }
  }
  return { overlaps: true, penetrationDepth: Number.isFinite(minPen) ? minPen : 0 };
}

function polygonDistanceWithPoints(polyA, polyB) {
  if (polygonsOverlap(polyA, polyB, 1e-9).overlaps) {
    return { distance: 0, pA: polyA[0], pB: polyB[0] };
  }
  let minDist = Infinity;
  let bestA = polyA[0];
  let bestB = polyB[0];

  const check = (pts, segPoly, flip) => {
    for (const p of pts) {
      for (let j = 0; j < segPoly.length; j++) {
        const a = segPoly[j];
        const b = segPoly[(j + 1) % segPoly.length];
        const abx = b[0] - a[0];
        const aby = b[1] - a[1];
        const lenSq = abx * abx + aby * aby;
        const t = lenSq < 1e-18 ? 0 : clamp(((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / lenSq, 0, 1);
        const q = [a[0] + t * abx, a[1] + t * aby];
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d < minDist) {
          minDist = d;
          bestA = flip ? q : p;
          bestB = flip ? p : q;
        }
      }
    }
  };

  check(polyA, polyB, false);
  check(polyB, polyA, true);
  return { distance: minDist, pA: bestA, pB: bestB };
}

function computeDoorSwingGeometry(door, wall) {
  const [x1, y1] = wall.start;
  const [x2, y2] = wall.end;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const cx = x1 + dx * door.offset;
  const cy = y1 + dy * door.offset;
  const hw = door.width / 2;
  const pStart = [cx - ux * hw, cy - uy * hw];
  const pEnd = [cx + ux * hw, cy + uy * hw];

  const swingType = door.swing ?? 'left';
  const hinge = door.hinge ?? door.swingArc?.hinge ?? (swingType === 'right' ? 'end' : swingType === 'double' ? 'center' : 'start');
  const swingAngleDeg = door.swingAngle ?? door.angle ?? door.swingArc?.angle ?? (swingType === 'sliding' ? 0 : 90);
  const swingSide = door.swingSide ?? door.swingArc?.side ?? 'positive';
  const sideSign = swingSide === 'negative' || swingSide === 'outward' ? -1 : 1;
  const swingNormal = [nx * sideSign, ny * sideSign];

  const thresholdQuad = [
    [pStart[0] + nx * (wall.thickness * 0.5), pStart[1] + ny * (wall.thickness * 0.5)],
    [pEnd[0] + nx * (wall.thickness * 0.5), pEnd[1] + ny * (wall.thickness * 0.5)],
    [pEnd[0] - nx * (wall.thickness * 0.5), pEnd[1] - ny * (wall.thickness * 0.5)],
    [pStart[0] - nx * (wall.thickness * 0.5), pStart[1] - ny * (wall.thickness * 0.5)],
  ];

  if (swingType === 'sliding' || swingAngleDeg <= 0) {
    return {
      doorId: door.id,
      wallId: wall.id,
      swing: swingType,
      hinge,
      swingAngle: 0,
      radius: 0,
      leaves: [],
      sectorPolygons: [],
      thresholdQuad,
      pStart,
      pEnd,
      ux,
      uy,
      nx,
      ny,
    };
  }

  const radSweep = (swingAngleDeg * Math.PI) / 180;
  const buildLeaf = (leafHinge, closedDir, radius) => {
    const startAngle = Math.atan2(closedDir[1], closedDir[0]);
    const cross = closedDir[0] * swingNormal[1] - closedDir[1] * swingNormal[0];
    const sweepSign = cross >= 0 ? 1 : -1;
    const deltaAngle = sweepSign * radSweep;
    const pts = [leafHinge];
    const segs = 20;
    for (let i = 0; i <= segs; i++) {
      const th = startAngle + (deltaAngle * i) / segs;
      pts.push([leafHinge[0] + radius * Math.cos(th), leafHinge[1] + radius * Math.sin(th)]);
    }
    const openAngle = startAngle + deltaAngle * 0.72;
    const openTip = [leafHinge[0] + radius * Math.cos(openAngle), leafHinge[1] + radius * Math.sin(openAngle)];
    const fullTip = [leafHinge[0] + radius * Math.cos(startAngle + deltaAngle), leafHinge[1] + radius * Math.sin(startAngle + deltaAngle)];
    return { leafHinge, radius, startAngle, deltaAngle, sectorPoly: pts, openTip, fullTip };
  };

  const leaves =
    swingType === 'double' || hinge === 'center'
      ? [buildLeaf(pStart, [ux, uy], door.width / 2), buildLeaf(pEnd, [-ux, -uy], door.width / 2)]
      : [buildLeaf(hinge === 'end' ? pEnd : pStart, hinge === 'end' ? [-ux, -uy] : [ux, uy], door.width)];

  return {
    doorId: door.id,
    wallId: wall.id,
    swing: swingType,
    hinge,
    swingAngle: swingAngleDeg,
    radius: leaves[0].radius,
    leaves,
    sectorPolygons: leaves.map((l) => l.sectorPoly),
    thresholdQuad,
    pStart,
    pEnd,
    ux,
    uy,
    nx,
    ny,
  };
}

function computeLocalClearance(plan) {
  if (!plan) return null;
  const fObbs = (plan.furniture ?? []).map(getFurnitureObb);
  const wObbs = (plan.walls ?? []).map(getWallObb);
  const wallMap = new Map((plan.walls ?? []).map((w) => [w.id, w]));

  const furnitureCollisions = [];
  const wallCollisions = [];
  const narrowWalkways = [];
  const doorSwings = [];
  const doorwayObstructions = [];

  for (let i = 0; i < fObbs.length; i++) {
    for (let j = i + 1; j < fObbs.length; j++) {
      const a = fObbs[i];
      const b = fObbs[j];
      if (
        a.aabb.minX < b.aabb.maxX - 1e-6 &&
        a.aabb.maxX > b.aabb.minX + 1e-6 &&
        a.aabb.minY < b.aabb.maxY - 1e-6 &&
        a.aabb.maxY > b.aabb.minY + 1e-6
      ) {
        const chk = obbsOverlap(a, b);
        if (chk.overlaps) {
          furnitureCollisions.push({
            itemA: a.id,
            itemB: b.id,
            penetrationDepth: round4(chk.penetrationDepth),
          });
        }
      }
    }
  }

  for (const item of fObbs) {
    for (const wall of wObbs) {
      const chk = obbsOverlap(item, wall);
      if (chk.overlaps) {
        wallCollisions.push({
          furnitureId: item.id,
          wallId: wall.id,
          penetrationDepth: round4(chk.penetrationDepth),
        });
        continue;
      }
      const { distance, pA, pB } = polygonDistanceWithPoints(item.corners, wall.corners);
      if (distance > FLUSH_TOLERANCE_M && distance < MIN_WALKWAY_CLEARANCE_M) {
        narrowWalkways.push({
          kind: 'furniture_to_wall',
          a: item.id,
          b: wall.id,
          distance: round4(distance),
          required: MIN_WALKWAY_CLEARANCE_M,
          pA,
          pB,
        });
      }
    }
  }

  for (let i = 0; i < fObbs.length; i++) {
    for (let j = i + 1; j < fObbs.length; j++) {
      const a = fObbs[i];
      const b = fObbs[j];
      if (a.roomId && b.roomId && a.roomId !== b.roomId) continue;
      if (obbsOverlap(a, b).overlaps) continue;
      const { distance, pA, pB } = polygonDistanceWithPoints(a.corners, b.corners);
      if (distance > 0 && distance < MIN_WALKWAY_CLEARANCE_M) {
        narrowWalkways.push({
          kind: 'furniture_to_furniture',
          a: a.id,
          b: b.id,
          distance: round4(distance),
          required: MIN_WALKWAY_CLEARANCE_M,
          pA,
          pB,
        });
      }
    }
  }

  for (const door of plan.doors ?? []) {
    const wall = wallMap.get(door.wallId);
    if (!wall) continue;
    const geom = computeDoorSwingGeometry(door, wall);
    const polys = [geom.thresholdQuad, ...geom.sectorPolygons];
    const obstructingIds = [];
    for (const item of fObbs) {
      if (polys.some((p) => polygonsOverlap(p, item.corners).overlaps)) {
        obstructingIds.push(item.id);
      }
    }
    const obstructed = obstructingIds.length > 0;
    const entry = {
      ...geom,
      obstructed,
      obstructingFurnitureIds: obstructingIds,
    };
    doorSwings.push(entry);
    if (obstructed) doorwayObstructions.push(entry);
  }

  const passed =
    furnitureCollisions.length === 0 &&
    wallCollisions.length === 0 &&
    narrowWalkways.length === 0 &&
    doorwayObstructions.length === 0;

  return {
    minWalkwayClearance: MIN_WALKWAY_CLEARANCE_M,
    passed,
    furnitureCollisions,
    wallCollisions,
    narrowWalkways,
    doorwayObstructions,
    doorSwings,
    summary: {
      furnitureCollisionCount: furnitureCollisions.length,
      wallCollisionCount: wallCollisions.length,
      narrowWalkwayCount: narrowWalkways.length,
      doorwayObstructionCount: doorwayObstructions.length,
    },
  };
}

// ============================================================================
// 3D Lighting, Wall Splitting & Painter's Algorithm Renderer
// ============================================================================

function parseHexColor(hex) {
  if (typeof hex !== 'string' || !hex.startsWith('#')) return [148, 163, 184];
  const clean = hex.slice(1);
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [148, 163, 184];
}

function toHexColor(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function shadeFaceColor(hexColor, normal, lightingMode = 'day') {
  const preset = LIGHTING_PRESETS[lightingMode] ?? LIGHTING_PRESETS.day;
  const [lx, ly, lz] = preset.direction;
  const lLen = Math.hypot(lx, ly, lz) || 1;
  const nDotL = Math.max(0, (normal[0] * lx + normal[1] * ly + normal[2] * lz) / lLen);
  const intensity = preset.ambient + preset.diffuse * nDotL;
  const [r, g, b] = parseHexColor(hexColor);
  return toHexColor(
    r * intensity * preset.tint[0],
    g * intensity * preset.tint[1],
    b * intensity * preset.tint[2]
  );
}

function resolveWallHeight(wall, ceilingHeight, mode) {
  const base = wall?.height ?? ceilingHeight;
  if (mode === 'cutaway') return base * 0.5;
  if (mode === 'low') return Math.min(base * 0.15, 0.45);
  return base;
}

function resolveWallColors(wall) {
  const defaultInterior = wall.exterior ? '#cbd5e1' : '#e2e8f0';
  const defaultExterior = wall.exterior ? '#94a3b8' : '#d8dee9';
  if (typeof wall.paintColor === 'string') {
    return {
      interior: wall.interiorColor ?? wall.paintColor,
      exterior: wall.exteriorColor ?? wall.paintColor,
      cap: wall.paintColor,
    };
  }
  if (wall.paintColor && typeof wall.paintColor === 'object') {
    const interior = wall.interiorColor ?? wall.paintColor.interior ?? defaultInterior;
    const exterior = wall.exteriorColor ?? wall.paintColor.exterior ?? defaultExterior;
    return { interior, exterior, cap: interior };
  }
  return {
    interior: wall.interiorColor ?? defaultInterior,
    exterior: wall.exteriorColor ?? defaultExterior,
    cap: wall.interiorColor ?? defaultInterior,
  };
}

function computeQuadNormal(verts) {
  const [a, b, c] = verts;
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const nx = ab[1] * ac[2] - ab[2] * ac[1];
  const ny = ab[2] * ac[0] - ab[0] * ac[2];
  const nz = ab[0] * ac[1] - ab[1] * ac[0];
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

function appendBoxFaces(faces, baseQuad, z0, z1, opts) {
  if (z1 <= z0 + 1e-4) return;
  const ccw = ensureCcw2D(baseQuad);
  const bottom = ccw.map(([x, y]) => [x, y, z0]);
  const top = ccw.map(([x, y]) => [x, y, z1]);
  const { id, group, itemId = null, wallId = null, color, topColor, sideColors, opacity = 1, stroke = null } = opts;

  const pushFace = (suffix, vertices, faceColor) => {
    faces.push({
      id: `${id}_${suffix}`,
      group,
      itemId,
      wallId,
      vertices,
      normal: computeQuadNormal(vertices),
      color: faceColor,
      opacity,
      stroke,
    });
  };

  pushFace('top', [top[0], top[1], top[2], top[3]], topColor ?? color);
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    pushFace(`side_${i}`, [bottom[i], bottom[next], top[next], top[i]], sideColors?.[i] ?? color);
  }
}

function buildWallOpeningsMap(plan) {
  const map = new Map();
  const pushOpening = (wallId, entry) => {
    if (!map.has(wallId)) map.set(wallId, []);
    map.get(wallId).push(entry);
  };

  for (const door of plan.doors ?? []) {
    pushOpening(door.wallId, {
      kind: 'door',
      data: door,
      offset: door.offset,
      width: door.width,
      z0: 0,
      z1: door.height ?? Math.min(2.1, plan.ceilingHeight),
    });
  }
  for (const win of plan.windows ?? []) {
    pushOpening(win.wallId, {
      kind: 'window',
      data: win,
      offset: win.offset,
      width: win.width,
      z0: win.sillHeight,
      z1: win.headHeight,
    });
  }
  return map;
}

function buildScene3D(plan) {
  const faces = [];
  const wallMode = state.wallMode;
  const openingsByWall = buildWallOpeningsMap(plan);

  // Walls split cleanly around doors and windows, and subdivided <= 1.5m for accurate painter sort
  for (const wall of plan.walls ?? []) {
    const [x1, y1] = wall.start;
    const [x2, y2] = wall.end;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;

    const ux = dx / len;
    const uy = dy / len;
    const nx = (-dy / len) * (wall.thickness / 2);
    const ny = (dx / len) * (wall.thickness / 2);
    const wallH = resolveWallHeight(wall, plan.ceilingHeight, wallMode);
    const colors = resolveWallColors(wall);
    const wallStroke = state.lighting === 'day' ? 'rgba(15, 23, 42, 0.28)' : 'rgba(148, 163, 184, 0.22)';

    const emitWallSpan = (s0, s1, z0, z1, suffix) => {
      if (s1 - s0 < 1e-4 || z1 - z0 < 1e-4) return;
      const chunks = Math.max(1, Math.ceil((s1 - s0) / 1.4));
      for (let c = 0; c < chunks; c++) {
        const a = s0 + ((s1 - s0) * c) / chunks;
        const b = s0 + ((s1 - s0) * (c + 1)) / chunks;
        const ax = x1 + ux * a;
        const ay = y1 + uy * a;
        const bx = x1 + ux * b;
        const by = y1 + uy * b;
        const quad = [
          [ax - nx, ay - ny],
          [bx - nx, by - ny],
          [bx + nx, by + ny],
          [ax + nx, ay + ny],
        ];
        appendBoxFaces(faces, quad, z0, z1, {
          id: `wall_${wall.id}_${suffix}_${c}`,
          group: wall.exterior ? 'wall_exterior' : 'wall_interior',
          wallId: wall.id,
          color: colors.interior,
          topColor: colors.cap,
          sideColors: [colors.exterior, colors.cap, colors.interior, colors.cap],
          stroke: wallStroke,
        });
      }
    };

    const rawOpenings = (openingsByWall.get(wall.id) ?? [])
      .map((op) => {
        const centerDist = op.offset * len;
        return {
          ...op,
          s0: clamp(centerDist - op.width / 2, 0, len),
          s1: clamp(centerDist + op.width / 2, 0, len),
        };
      })
      .filter((op) => op.s1 - op.s0 > 0.02)
      .sort((a, b) => a.s0 - b.s0);

    let cursor = 0;
    for (let i = 0; i < rawOpenings.length; i++) {
      const op = rawOpenings[i];
      const s0 = Math.max(cursor, op.s0);
      const s1 = Math.max(s0, op.s1);

      if (s0 > cursor + 0.01) {
        emitWallSpan(cursor, s0, 0, wallH, `seg_${i}`);
      }

      if (op.kind === 'door') {
        const doorTop = Math.min(op.z1, wallH);
        if (wallH > doorTop + 0.02) {
          emitWallSpan(s0, s1, doorTop, wallH, `door_lintel_${i}`);
        }
        // Render 3D open door leaf panel
        const geom = computeDoorSwingGeometry(op.data, wall);
        if (geom.leaves.length > 0 && doorTop > 0.05) {
          for (let li = 0; li < geom.leaves.length; li++) {
            const leaf = geom.leaves[li];
            const ldx = leaf.openTip[0] - leaf.leafHinge[0];
            const ldy = leaf.openTip[1] - leaf.leafHinge[1];
            const llen = Math.hypot(ldx, ldy) || 1;
            const lnx = (-ldy / llen) * 0.022;
            const lny = (ldx / llen) * 0.022;
            const leafQuad = [
              [leaf.leafHinge[0] - lnx, leaf.leafHinge[1] - lny],
              [leaf.openTip[0] - lnx, leaf.openTip[1] - lny],
              [leaf.openTip[0] + lnx, leaf.openTip[1] + lny],
              [leaf.leafHinge[0] + lnx, leaf.leafHinge[1] + lny],
            ];
            appendBoxFaces(faces, leafQuad, 0, doorTop, {
              id: `door_leaf_${op.data.id}_${li}`,
              group: 'door',
              color: '#b4783e',
              topColor: '#ca8a4b',
              stroke: 'rgba(15, 23, 42, 0.45)',
            });
          }
        }
      } else if (op.kind === 'window') {
        const sill = Math.min(op.z0, wallH);
        const head = Math.min(op.z1, wallH);
        if (sill > 0.02) {
          emitWallSpan(s0, s1, 0, sill, `win_sill_${i}`);
        }
        if (wallH > head + 0.02) {
          emitWallSpan(s0, s1, head, wallH, `win_head_${i}`);
        }
        if (head > sill + 0.02) {
          const ax = x1 + ux * s0;
          const ay = y1 + uy * s0;
          const bx = x1 + ux * s1;
          const by = y1 + uy * s1;
          const gnx = (-dy / len) * Math.min(0.028, wall.thickness * 0.25);
          const gny = (dx / len) * Math.min(0.028, wall.thickness * 0.25);
          const glazingObj = typeof op.data.glazing === 'object' && op.data.glazing ? op.data.glazing : null;
          const glassColor = glazingObj?.tint ?? '#7dd3fc';
          const glassOpacity = glazingObj?.opacity ?? 0.42;
          const glassQuad = [
            [ax - gnx, ay - gny],
            [bx - gnx, by - gny],
            [bx + gnx, by + gny],
            [ax + gnx, ay + gny],
          ];
          appendBoxFaces(faces, glassQuad, sill, head, {
            id: `win_glass_${op.data.id}`,
            group: 'window_glazing',
            color: glassColor,
            opacity: glassOpacity,
            stroke: 'rgba(186, 230, 253, 0.75)',
          });
        }
      }

      cursor = Math.max(cursor, s1);
    }

    if (cursor < len - 0.01) {
      emitWallSpan(cursor, len, 0, wallH, 'tail');
    }
  }

  // Furniture boxes
  const collidingIds = new Set();
  if (state.clearance) {
    for (const c of state.clearance.furnitureCollisions) {
      collidingIds.add(c.itemA);
      collidingIds.add(c.itemB);
    }
    for (const c of state.clearance.wallCollisions) {
      collidingIds.add(c.furnitureId);
    }
    for (const d of state.clearance.doorwayObstructions) {
      for (const id of d.obstructingFurnitureIds) collidingIds.add(id);
    }
  }

  for (const item of plan.furniture ?? []) {
    const quad = furnitureCorners(item);
    const spec = state.catalog.find((c) => c.id === item.kind);
    const color = item.color ?? spec?.color ?? '#64748b';
    const isSelected = item.id === state.selectedId;
    const isColliding = state.showClearance && collidingIds.has(item.id);
    const stroke = isColliding
      ? '#ef4444'
      : isSelected
        ? '#3b82f6'
        : state.lighting === 'day'
          ? 'rgba(15, 23, 42, 0.4)'
          : 'rgba(203, 213, 225, 0.25)';

    appendBoxFaces(faces, quad, 0, item.height, {
      id: `furn_${item.id}`,
      group: 'furniture',
      itemId: item.id,
      color,
      stroke,
    });
  }

  return faces;
}

function getCameraBasis() {
  const yaw = (state.camera.yawDeg * Math.PI) / 180;
  const pitch = (state.camera.pitchDeg * Math.PI) / 180;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const usePerspective = state.cameraMode === 'orbit';
  const perspDist = 42;
  return {
    cosY,
    sinY,
    cosP,
    sinP,
    usePerspective,
    perspDist,
    cx: state.camera.targetX,
    cy: state.camera.targetY,
    cz: state.camera.cz,
    scale: state.camera.scale,
    halfW: state.viewport.width / 2,
    halfH: state.viewport.height / 2,
  };
}

function projectPoint3D([vx, vy, vz], basis) {
  const x = vx - basis.cx;
  const y = vy - basis.cy;
  const z = vz - basis.cz;
  const rx = x * basis.cosY - y * basis.sinY;
  const ry = x * basis.sinY + y * basis.cosY;
  const rz = z * basis.cosP - ry * basis.sinP;
  const depth = z * basis.sinP + ry * basis.cosP;
  const persp = basis.usePerspective ? basis.perspDist / Math.max(4, basis.perspDist - depth) : 1;
  return [
    basis.halfW + rx * basis.scale * persp,
    basis.halfH - rz * basis.scale * persp,
    depth,
  ];
}

function projectPoint2D([vx, vy], basis) {
  return [
    basis.halfW + (vx - basis.cx) * basis.scale,
    basis.halfH + (vy - basis.cy) * basis.scale,
    0,
  ];
}

function normalizeHexColor(hex) {
  if (typeof hex !== 'string' || !hex.startsWith('#')) return '#64748b';
  if (hex.length === 7) return hex.toLowerCase();
  if (hex.length === 4) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`.toLowerCase();
  }
  return '#64748b';
}

function screenToFloor(sx, sy) {
  const basis = getCameraBasis();
  if (state.cameraMode === 'top') {
    return [
      basis.cx + (sx - basis.halfW) / basis.scale,
      basis.cy + (sy - basis.halfH) / basis.scale,
    ];
  }
  const z = -basis.cz;
  let rx;
  let ry;
  if (basis.usePerspective) {
    const D = basis.perspDist;
    const u = (sx - basis.halfW) / (basis.scale * D);
    const v = (basis.halfH - sy) / (basis.scale * D);
    const denom = v * basis.cosP - basis.sinP;
    if (Math.abs(denom) < 1e-3) return [basis.cx, basis.cy];
    ry = (v * (D - z * basis.sinP) - z * basis.cosP) / denom;
    rx = u * (D - z * basis.sinP - ry * basis.cosP);
  } else {
    rx = (sx - basis.halfW) / basis.scale;
    const rz = (basis.halfH - sy) / basis.scale;
    if (Math.abs(basis.sinP) < 1e-3) return [basis.cx, basis.cy];
    ry = (z * basis.cosP - rz) / basis.sinP;
  }
  const x = rx * basis.cosY + ry * basis.sinY;
  const y = -rx * basis.sinY + ry * basis.cosY;
  if (Math.hypot(x, y) > 120) return [basis.cx, basis.cy];
  return [basis.cx + x, basis.cy + y];
}

function drawPolygonPath(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function drawRoomPattern(room, poly2d, projectFn) {
  const style = ROOM_FLOOR_STYLES[room.type] ?? { color: '#475569', pattern: 'tile' };
  const baseColor = room.floorColor ?? style.color;
  const shaded = shadeFaceColor(baseColor, [0, 0, 1], state.lighting);
  const projectedPoly = poly2d.map((p) => projectFn([p[0], p[1], 0]));

  ctx.save();
  drawPolygonPath(projectedPoly);
  ctx.fillStyle = shaded;
  ctx.fill();
  ctx.clip();

  // Compute room world AABB for pattern lines
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of poly2d) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }

  ctx.strokeStyle =
    state.lighting === 'day' ? 'rgba(15, 23, 42, 0.16)' : 'rgba(203, 213, 225, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();

  if (style.pattern === 'wood') {
    const step = 0.2;
    for (let y = Math.floor(minY / step) * step; y <= maxY; y += step) {
      const p1 = projectFn([minX, y, 0]);
      const p2 = projectFn([maxX, y, 0]);
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
  } else {
    const step = 0.45;
    for (let x = Math.floor(minX / step) * step; x <= maxX; x += step) {
      const p1 = projectFn([x, minY, 0]);
      const p2 = projectFn([x, maxY, 0]);
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
    for (let y = Math.floor(minY / step) * step; y <= maxY; y += step) {
      const p1 = projectFn([minX, y, 0]);
      const p2 = projectFn([maxX, y, 0]);
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
  }
  ctx.stroke();
  ctx.restore();

  ctx.save();
  drawPolygonPath(projectedPoly);
  ctx.strokeStyle =
    state.focusedRoomId === room.id
      ? 'rgba(59, 130, 246, 0.85)'
      : 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = state.focusedRoomId === room.id ? 2 : 1;
  ctx.stroke();
  ctx.restore();
}

function drawArchitecturalGrid(plan, projectFn) {
  const preset = LIGHTING_PRESETS[state.lighting] ?? LIGHTING_PRESETS.day;
  const b = computePlanBounds(plan);
  const pad = 4;
  const x0 = Math.floor(b.minX - pad);
  const x1 = Math.ceil(b.maxX + pad);
  const y0 = Math.floor(b.minY - pad);
  const y1 = Math.ceil(b.maxY + pad);

  ctx.save();
  ctx.strokeStyle = preset.gridMinor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 0.5) {
    if (Math.abs(x % 1) < 0.01) continue;
    const a = projectFn([x, y0, 0]);
    const c = projectFn([x, y1, 0]);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(c[0], c[1]);
  }
  for (let y = y0; y <= y1; y += 0.5) {
    if (Math.abs(y % 1) < 0.01) continue;
    const a = projectFn([x0, y, 0]);
    const c = projectFn([x1, y, 0]);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(c[0], c[1]);
  }
  ctx.stroke();

  ctx.strokeStyle = preset.gridMajor;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 1) {
    const a = projectFn([x, y0, 0]);
    const c = projectFn([x, y1, 0]);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(c[0], c[1]);
  }
  for (let y = y0; y <= y1; y += 1) {
    const a = projectFn([x0, y, 0]);
    const c = projectFn([x1, y, 0]);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(c[0], c[1]);
  }
  ctx.stroke();
  ctx.restore();
}

function drawDoorSwingsAndClearance(projectFn) {
  if (!state.clearance) return;

  // Door swing arcs on floor
  for (const swing of state.clearance.doorSwings ?? []) {
    const obstructed = swing.obstructed;
    const showWarn = state.showClearance && obstructed;
    const arcColor = showWarn ? 'rgba(239, 68, 68, 0.92)' : 'rgba(245, 158, 11, 0.58)';
    const fillColor = showWarn
      ? 'rgba(239, 68, 68, 0.2)'
      : state.showClearance
        ? 'rgba(16, 185, 129, 0.08)'
        : 'rgba(245, 158, 11, 0.06)';

    for (const poly of swing.sectorPolygons) {
      const pts = poly.map((p) => projectFn([p[0], p[1], 0.015]));
      ctx.save();
      drawPolygonPath(pts);
      ctx.fillStyle = fillColor;
      ctx.fill();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = showWarn ? 1.8 : 1.1;
      ctx.stroke();
      ctx.restore();
    }

    if (state.cameraMode === 'top') {
      for (const leaf of swing.leaves) {
        const a = projectFn([leaf.leafHinge[0], leaf.leafHinge[1], 0.02]);
        const b = projectFn([leaf.fullTip[0], leaf.fullTip[1], 0.02]);
        ctx.save();
        ctx.strokeStyle = showWarn ? '#ef4444' : '#f59e0b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Narrow walkway indicators (only when Clearance utility is active)
  if (state.showClearance) {
    for (const nw of state.clearance.narrowWalkways ?? []) {
      if (!nw.pA || !nw.pB) continue;
      const a = projectFn([nw.pA[0], nw.pA[1], 0.03]);
      const b = projectFn([nw.pB[0], nw.pB[1], 0.03]);
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();

      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      const txt = `${Math.round(nw.distance * 100)}cm`;
      ctx.setLineDash([]);
      ctx.font = '600 10px sans-serif';
      const w = ctx.measureText(txt).width + 8;
      ctx.fillStyle = 'rgba(15, 18, 24, 0.88)';
      ctx.fillRect(mx - w / 2, my - 8, w, 16);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - w / 2, my - 8, w, 16);
      ctx.fillStyle = '#fcd34d';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, mx, my);
      ctx.restore();
    }
  }
}

function drawMeasurements(projectFn) {
  const segments = [...state.measurements];
  if (state.rulerDraft) {
    const dx = state.rulerDraft.current[0] - state.rulerDraft.start[0];
    const dy = state.rulerDraft.current[1] - state.rulerDraft.start[1];
    segments.push({
      id: 'draft',
      start: state.rulerDraft.start,
      end: state.rulerDraft.current,
      distance: Math.hypot(dx, dy),
      draft: true,
    });
  }
  if (segments.length === 0) return;

  for (const seg of segments) {
    const p1 = projectFn([seg.start[0], seg.start[1], 0.04]);
    const p2 = projectFn([seg.end[0], seg.end[1], 0.04]);
    const color = seg.draft ? '#fbbf24' : '#38bdf8';

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const pt of [p1, p2]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    const mx = (p1[0] + p2[0]) / 2;
    const my = (p1[1] + p2[1]) / 2;
    const text = seg.distance.toFixed(2) + ' m';
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = ctx.measureText(text).width + 12;
    const th = 20;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(mx - tw / 2, my - th / 2 - 10, tw, th, 6);
    } else {
      ctx.rect(mx - tw / 2, my - th / 2 - 10, tw, th);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, mx, my - 10);
    ctx.restore();
  }
}

function renderTop2D(plan, basis) {
  const projectFn = (pt) => projectPoint2D(pt, basis);
  drawArchitecturalGrid(plan, projectFn);

  // Rooms
  for (const room of plan.rooms ?? []) {
    drawRoomPattern(room, room.polygon, projectFn);
  }

  // Door swings & clearance
  drawDoorSwingsAndClearance(projectFn);

  // Colliding items set
  const collidingIds = new Set();
  if (state.clearance) {
    for (const c of state.clearance.furnitureCollisions) {
      collidingIds.add(c.itemA);
      collidingIds.add(c.itemB);
    }
    for (const c of state.clearance.wallCollisions) collidingIds.add(c.furnitureId);
    for (const d of state.clearance.doorwayObstructions) {
      for (const id of d.obstructingFurnitureIds) collidingIds.add(id);
    }
  }

  // Furniture footprints
  state.hitRegions = [];
  for (const item of plan.furniture ?? []) {
    const corners = furnitureCorners(item);
    const pts = corners.map((c) => projectFn([c[0], c[1], 0]));
    state.hitRegions.push({ id: item.id, poly: pts });

    const spec = state.catalog.find((c) => c.id === item.kind);
    const color = item.color ?? spec?.color ?? '#64748b';
    const isSelected = item.id === state.selectedId;
    const isColliding = state.showClearance && collidingIds.has(item.id);

    ctx.save();
    drawPolygonPath(pts);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.82;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = isColliding ? '#ef4444' : isSelected ? '#3b82f6' : '#e2e8f0';
    ctx.lineWidth = isSelected || isColliding ? 2.4 : 1.2;
    ctx.stroke();

    // Orientation tick (front edge)
    const frontMid = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
    const center = projectFn([item.x, item.y, 0]);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(center[0], center[1]);
    ctx.lineTo(frontMid[0], frontMid[1]);
    ctx.stroke();

    if (basis.scale > 24) {
      ctx.font = '600 10px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = spec ? spec.name.split(' ').slice(-1)[0] : item.kind;
      ctx.fillText(label, center[0], center[1]);
    }
    ctx.restore();
  }

  // Walls
  state.wallHitRegions = [];
  const wallMap = new Map((plan.walls ?? []).map((w) => [w.id, w]));
  for (const wall of plan.walls ?? []) {
    const a = projectFn(wall.start);
    const b = projectFn(wall.end);
    const colors = resolveWallColors(wall);
    const lineW = Math.max(2, wall.thickness * basis.scale);
    const sdx = b[0] - a[0];
    const sdy = b[1] - a[1];
    const slen = Math.hypot(sdx, sdy) || 1;
    const pad = Math.max(lineW / 2, 7);
    const snx = (-sdy / slen) * pad;
    const sny = (sdx / slen) * pad;
    state.wallHitRegions.push({
      wallId: wall.id,
      poly: [
        [a[0] + snx, a[1] + sny],
        [b[0] + snx, b[1] + sny],
        [b[0] - snx, b[1] - sny],
        [a[0] - snx, a[1] - sny],
      ],
    });

    const isHoveredWall = state.interactionMode === 'paint' && state.hoveredWallId === wall.id;
    ctx.save();
    ctx.strokeStyle = colors.interior;
    ctx.lineWidth = lineW;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();

    ctx.strokeStyle = isHoveredWall
      ? '#3b82f6'
      : wall.exterior
        ? 'rgba(15, 23, 42, 0.5)'
        : 'rgba(15, 23, 42, 0.3)';
    ctx.lineWidth = isHoveredWall ? 2.6 : 1;
    ctx.stroke();
    ctx.restore();
  }

  // Windows & Doors cutouts on 2D walls
  for (const win of plan.windows ?? []) {
    const w = wallMap.get(win.wallId);
    if (!w) continue;
    const dx = w.end[0] - w.start[0];
    const dy = w.end[1] - w.start[1];
    const len = Math.hypot(dx, dy) || 1;
    const cx = w.start[0] + dx * win.offset;
    const cy = w.start[1] + dy * win.offset;
    const ux = (dx / len) * (win.width / 2);
    const uy = (dy / len) * (win.width / 2);
    const p1 = projectFn([cx - ux, cy - uy]);
    const p2 = projectFn([cx + ux, cy + uy]);
    ctx.save();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(3, w.thickness * basis.scale);
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(2, w.thickness * basis.scale * 0.55);
    ctx.stroke();
    ctx.restore();
  }

  for (const door of plan.doors ?? []) {
    const w = wallMap.get(door.wallId);
    if (!w) continue;
    const dx = w.end[0] - w.start[0];
    const dy = w.end[1] - w.start[1];
    const len = Math.hypot(dx, dy) || 1;
    const cx = w.start[0] + dx * door.offset;
    const cy = w.start[1] + dy * door.offset;
    const ux = (dx / len) * (door.width / 2);
    const uy = (dy / len) * (door.width / 2);
    const p1 = projectFn([cx - ux, cy - uy]);
    const p2 = projectFn([cx + ux, cy + uy]);
    ctx.save();
    ctx.strokeStyle = state.lighting === 'day' ? '#1e293b' : '#0b101b';
    ctx.lineWidth = Math.max(3, w.thickness * basis.scale * 1.05);
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.stroke();
    ctx.restore();
  }

  drawMeasurements(projectFn);
}

function render3DScene(plan, basis) {
  const projectFn = (pt) => projectPoint3D(pt, basis);
  drawArchitecturalGrid(plan, projectFn);

  // 1. Floor polygons with wood/tile shading
  for (const room of plan.rooms ?? []) {
    drawRoomPattern(room, room.polygon, projectFn);
  }

  // 2. Floor-level door swings & clearance indicators
  drawDoorSwingsAndClearance(projectFn);

  // 3. Build & sort 3D solid faces (painter's algorithm)
  const faces = buildScene3D(plan);
  const projectedFaces = [];

  for (const face of faces) {
    const pts = face.vertices.map(projectFn);
    const avgDepth = pts.reduce((a, p) => a + p[2], 0) / pts.length;
    projectedFaces.push({ face, pts, depth: avgDepth });
  }

  projectedFaces.sort((a, b) => a.depth - b.depth);

  state.hitRegions = [];
  state.wallHitRegions = [];
  for (const { face, pts } of projectedFaces) {
    const shaded = shadeFaceColor(face.color, face.normal, state.lighting);
    const isHoveredWall = state.interactionMode === 'paint' && face.wallId && face.wallId === state.hoveredWallId;
    ctx.save();
    drawPolygonPath(pts);
    ctx.globalAlpha = face.opacity;
    ctx.fillStyle = shaded;
    ctx.fill();

    if (isHoveredWall) {
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else if (face.stroke) {
      ctx.globalAlpha = Math.min(1, face.opacity + 0.2);
      ctx.strokeStyle = face.stroke;
      ctx.lineWidth = face.itemId && face.itemId === state.selectedId ? 2 : 0.9;
      ctx.stroke();
    }
    ctx.restore();

    if (face.itemId) {
      state.hitRegions.push({ id: face.itemId, poly: pts });
    }
    if (face.wallId) {
      state.wallHitRegions.push({ wallId: face.wallId, poly: pts });
    }
  }

  // 4. Selection floor ring / gizmo for selected item
  if (state.selectedId) {
    const item = (plan.furniture ?? []).find((f) => f.id === state.selectedId);
    if (item) {
      const corners = furnitureCorners(item);
      const pad = 0.08;
      const cx = item.x;
      const cy = item.y;
      const ring = corners.map(([x, y]) => {
        const vx = x - cx;
        const vy = y - cy;
        const l = Math.hypot(vx, vy) || 1;
        return projectFn([x + (vx / l) * pad, y + (vy / l) * pad, 0.02]);
      });
      ctx.save();
      drawPolygonPath(ring);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawMeasurements(projectFn);
}

function updateRoomLabels(plan, basis) {
  if (!state.showLabels || !plan) {
    labelsLayer.innerHTML = '';
    return;
  }
  const projectFn =
    state.cameraMode === 'top'
      ? (pt) => projectPoint2D(pt, basis)
      : (pt) => projectPoint3D(pt, basis);

  const html = (plan.rooms ?? [])
    .map((room) => {
      const [cx, cy] = polygonCentroid(room.polygon);
      const area = polygonArea(room.polygon);
      const [sx, sy] = projectFn([cx, cy, 0.08]);
      if (sx < -60 || sy < -40 || sx > state.viewport.width + 60 || sy > state.viewport.height + 40) {
        return '';
      }
      return (
        `<div class="room-label" style="left:${sx.toFixed(1)}px;top:${sy.toFixed(1)}px">` +
        `<strong>${escapeHtml(room.label)}</strong>` +
        `<span>${area.toFixed(1)} m²</span>` +
        `</div>`
      );
    })
    .join('');
  labelsLayer.innerHTML = html;
}

function render() {
  const { width, height, dpr } = state.viewport;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const preset = LIGHTING_PRESETS[state.lighting] ?? LIGHTING_PRESETS.day;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, preset.bgTop);
  grad.addColorStop(1, preset.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (state.plan) {
    const basis = getCameraBasis();
    if (state.cameraMode === 'top') {
      renderTop2D(state.plan, basis);
    } else {
      render3DScene(state.plan, basis);
    }
    updateRoomLabels(state.plan, basis);
  }

  ctx.restore();
}

// ============================================================================
// Camera Framing & Smooth Focus
// ============================================================================

function fitCameraToBounds(bounds, paddingFactor = 0.72) {
  const cx = bounds.minX + bounds.width / 2;
  const cy = bounds.minY + bounds.depth / 2;
  state.camera.targetX = cx;
  state.camera.targetY = cy;
  const w = Math.max(bounds.width, 2);
  const d = Math.max(bounds.depth, 2);
  const scaleX = (state.viewport.width * paddingFactor) / w;
  const scaleY = (state.viewport.height * paddingFactor) / d;
  state.camera.scale = clamp(Math.min(scaleX, scaleY), 18, 120);
}

function focusRoom(roomId) {
  if (!state.plan) return;
  const room = (state.plan.rooms ?? []).find((r) => r.id === roomId);
  if (!room) return;
  state.focusedRoomId = roomId;
  const [tx, ty] = polygonCentroid(room.polygon);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of room.polygon) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const targetScale = clamp(
    Math.min(
      (state.viewport.width * 0.48) / Math.max(maxX - minX, 1.8),
      (state.viewport.height * 0.48) / Math.max(maxY - minY, 1.8)
    ),
    35,
    135
  );

  const startX = state.camera.targetX;
  const startY = state.camera.targetY;
  const startScale = state.camera.scale;
  const t0 = performance.now();
  const duration = 320;

  if (state.animFrame) cancelAnimationFrame(state.animFrame);
  const step = (now) => {
    const p = clamp((now - t0) / duration, 0, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    state.camera.targetX = startX + (tx - startX) * ease;
    state.camera.targetY = startY + (ty - startY) * ease;
    state.camera.scale = startScale + (targetScale - startScale) * ease;
    render();
    if (p < 1) {
      state.animFrame = requestAnimationFrame(step);
    } else {
      state.animFrame = null;
    }
  };
  state.animFrame = requestAnimationFrame(step);
  renderRoomsPanel();
}

// ============================================================================
// UI Rendering & Catalog / Rooms / Inspector
// ============================================================================

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
}

function getCategoryIconSvg(category) {
  const icons = {
    sofas: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 11V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M2 12a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-4z"/><path d="M5 17v2M19 17v2"/></svg>',
    dining: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="8" width="18" height="3" rx="1"/><path d="M6 11v8M18 11v8"/></svg>',
    beds: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7v11M21 11v7M3 14h18"/><path d="M6 11h4v3H6z"/></svg>',
    desks: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="18" height="3" rx="1"/><path d="M5 9v10M19 9v10M14 9v6h5"/></svg>',
    kitchen: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 10h18M9 10v9M15 10v9"/></svg>',
    appliances: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="14" r="3.5"/><path d="M8 7h2"/></svg>',
    bathroom: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3z"/><path d="M6 12V6a2 2 0 0 1 2-2h1"/></svg>',
    plants: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 15h10l-1 5H8l-1-5z"/><path d="M12 15V7M12 11c-3 0-5-2-5-4 3 0 5 1 5 4zM12 9c3 0 5-2 5-4-3 0-5 1-5 4z"/></svg>',
  };
  return icons[category] ?? icons.dining;
}

function renderCatalog() {
  const pills = ['all', ...state.categories];
  categoryPillsEl.innerHTML = pills
    .map(
      (cat) =>
        `<button class="pill ${state.activeCategory === cat ? 'active' : ''}" data-cat="${cat}">` +
        `${escapeHtml(CATEGORY_LABELS[cat] ?? cat)}</button>`
    )
    .join('');

  const q = state.searchQuery.trim().toLowerCase();
  const filtered = state.catalog.filter((item) => {
    const matchCat = state.activeCategory === 'all' || item.category === state.activeCategory;
    const matchQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  if (filtered.length === 0) {
    catalogGridEl.innerHTML = '<p class="empty-msg">No furniture items match your filter.</p>';
    return;
  }

  catalogGridEl.innerHTML = filtered
    .map(
      (item) =>
        `<div class="catalog-item" data-kind="${escapeHtml(item.id)}" title="Click to place ${escapeHtml(item.name)}">` +
        `<div class="item-preview" style="color:${escapeHtml(item.color)}">${getCategoryIconSvg(item.category)}</div>` +
        `<div class="item-name">${escapeHtml(item.name)}</div>` +
        `<div class="item-dim">${item.width.toFixed(2)} × ${item.depth.toFixed(2)} × ${item.height.toFixed(2)} m</div>` +
        `</div>`
    )
    .join('');
}

function updateTopbarMeta() {
  if (!state.plan) return;
  const totalArea = (state.plan.rooms ?? []).reduce((sum, r) => sum + polygonArea(r.polygon), 0);
  const roomCount = (state.plan.rooms ?? []).length;
  const furnCount = (state.plan.furniture ?? []).length;
  projectTitleEl.textContent = state.plan.name || 'Untitled Floorplan';
  areaBadgeEl.textContent = `${totalArea.toFixed(1)} m²`;
  projectSubtitleEl.textContent = `${roomCount} rooms · ${furnCount} furniture · ${(state.plan.ceilingHeight ?? 2.75).toFixed(2)} m ceiling`;
}

function getItemRoomId(item) {
  if (!state.plan) return null;
  for (const room of state.plan.rooms ?? []) {
    if (pointInPolygon2D([item.x, item.y], room.polygon)) return room.id;
  }
  return item.roomId ?? null;
}

function renderRoomsPanel() {
  if (!state.plan) return;
  const rooms = state.plan.rooms ?? [];
  const totalArea = rooms.reduce((sum, r) => sum + polygonArea(r.polygon), 0);
  metaAreaEl.textContent = `${totalArea.toFixed(2)} m²`;
  metaCountsEl.textContent = `${rooms.length} / ${(state.plan.walls ?? []).length}`;
  metaCeilingEl.textContent = `${(state.plan.ceilingHeight ?? 2.75).toFixed(2)} m`;

  const cl = state.clearance;
  if (cl) {
    const issueCount =
      cl.summary.furnitureCollisionCount +
      cl.summary.wallCollisionCount +
      cl.summary.narrowWalkwayCount +
      cl.summary.doorwayObstructionCount;
    metaClearanceEl.textContent = cl.passed ? 'Passed' : `${issueCount} Issue${issueCount === 1 ? '' : 's'}`;
    metaClearanceEl.className = `status-pill ${cl.passed ? 'ok' : cl.summary.furnitureCollisionCount + cl.summary.wallCollisionCount + cl.summary.doorwayObstructionCount > 0 ? 'err' : 'warn'}`;
  }

  // Map issues by room
  const itemRoomMap = new Map();
  for (const f of state.plan.furniture ?? []) {
    itemRoomMap.set(f.id, getItemRoomId(f));
  }
  const roomIssues = new Map(rooms.map((r) => [r.id, 0]));
  if (cl) {
    for (const c of cl.furnitureCollisions) {
      const rA = itemRoomMap.get(c.itemA);
      if (rA) roomIssues.set(rA, (roomIssues.get(rA) ?? 0) + 1);
    }
    for (const c of cl.wallCollisions) {
      const r = itemRoomMap.get(c.furnitureId);
      if (r) roomIssues.set(r, (roomIssues.get(r) ?? 0) + 1);
    }
    for (const n of cl.narrowWalkways) {
      const r = itemRoomMap.get(n.a);
      if (r) roomIssues.set(r, (roomIssues.get(r) ?? 0) + 1);
    }
    for (const d of cl.doorwayObstructions) {
      for (const fid of d.obstructingFurnitureIds) {
        const r = itemRoomMap.get(fid);
        if (r) roomIssues.set(r, (roomIssues.get(r) ?? 0) + 1);
      }
    }
  }

  roomsListEl.innerHTML = rooms
    .map((r) => {
      const area = polygonArea(r.polygon);
      const issues = roomIssues.get(r.id) ?? 0;
      const focused = state.focusedRoomId === r.id ? 'focused' : '';
      return (
        `<div class="room-row ${focused}" data-room-id="${escapeHtml(r.id)}">` +
        `<div>` +
        `<div><strong>${escapeHtml(r.label)}</strong></div>` +
        `<div class="room-dims">${escapeHtml(r.type)}</div>` +
        `</div>` +
        `<div class="room-row-right">` +
        `<span class="room-area">${area.toFixed(1)} m²</span>` +
        `<span class="status-pill ${issues === 0 ? 'ok' : 'warn'}">${issues === 0 ? 'OK' : `${issues} alert${issues > 1 ? 's' : ''}`}</span>` +
        `</div>` +
        `</div>`
      );
    })
    .join('');

  if (!cl || cl.passed) {
    clearanceDiagnosticsEl.innerHTML =
      `<div class="diag-item ok"><strong>All Clear</strong><span>0 collisions, 0 doorway obstructions, all walkways &ge; ${Math.round(MIN_WALKWAY_CLEARANCE_M * 100)} cm.</span></div>`;
    return;
  }

  const diags = [];
  for (const c of cl.furnitureCollisions) {
    diags.push(
      `<div class="diag-item err" data-focus-item="${escapeHtml(c.itemA)}">` +
      `<strong>Furniture Overlap</strong>` +
      `<span>${escapeHtml(c.itemA)} overlaps ${escapeHtml(c.itemB)} (${Math.round(c.penetrationDepth * 100)} cm)</span>` +
      `</div>`
    );
  }
  for (const c of cl.wallCollisions) {
    diags.push(
      `<div class="diag-item err" data-focus-item="${escapeHtml(c.furnitureId)}">` +
      `<strong>Wall Collision</strong>` +
      `<span>${escapeHtml(c.furnitureId)} intersects ${escapeHtml(c.wallId)} (${Math.round(c.penetrationDepth * 100)} cm)</span>` +
      `</div>`
    );
  }
  for (const d of cl.doorwayObstructions) {
    const firstId = d.obstructingFurnitureIds[0] ?? '';
    diags.push(
      `<div class="diag-item err" data-focus-item="${escapeHtml(firstId)}">` +
      `<strong>Doorway Obstructed (${escapeHtml(d.doorId)})</strong>` +
      `<span>Blocked by: ${escapeHtml(d.obstructingFurnitureIds.join(', '))}</span>` +
      `</div>`
    );
  }
  for (const n of cl.narrowWalkways) {
    diags.push(
      `<div class="diag-item" data-focus-item="${escapeHtml(n.a)}">` +
      `<strong>Narrow Walkway</strong>` +
      `<span>${escapeHtml(n.a)} to ${escapeHtml(n.b)}: ${Math.round(n.distance * 100)} cm (min ${Math.round(n.required * 100)} cm)</span>` +
      `</div>`
    );
  }
  clearanceDiagnosticsEl.innerHTML = diags.join('');
}

function renderInspector() {
  if (!state.plan || !state.selectedId) {
    inspector.classList.add('hidden');
    return;
  }
  const item = (state.plan.furniture ?? []).find((f) => f.id === state.selectedId);
  if (!item) {
    state.selectedId = null;
    inspector.classList.add('hidden');
    return;
  }

  inspector.classList.remove('hidden');
  const spec = state.catalog.find((c) => c.id === item.kind);
  inspTitleEl.textContent = spec?.name ?? item.kind;
  inspSubtitleEl.textContent = `${item.id}${item.roomId ? ` · ${item.roomId}` : ''}`;

  inspDimX.value = Number(item.width).toFixed(2);
  inspDimY.value = Number(item.depth).toFixed(2);
  inspDimZ.value = Number(item.height).toFixed(2);
  inspPosX.value = Number(item.x).toFixed(2);
  inspPosY.value = Number(item.y).toFixed(2);
  inspRotDeg.value = Math.round(item.rotationDeg ?? 0);

  const color = normalizeHexColor(item.color ?? spec?.color);
  inspColor.value = color;
  inspColorHex.textContent = inspColor.value;
  btnSnapGrid.classList.toggle('active', state.snapGrid);

  // Item clearance diagnostics
  const cl = state.clearance;
  if (!cl) {
    inspClearanceBox.className = 'clearance-box ok';
    inspClearanceBadge.textContent = 'Clear';
    inspClearanceDetail.textContent = 'No issues detected.';
    return;
  }

  const errors = [];
  const warnings = [];
  for (const c of cl.furnitureCollisions) {
    if (c.itemA === item.id || c.itemB === item.id) {
      const other = c.itemA === item.id ? c.itemB : c.itemA;
      errors.push(`Overlaps ${other} (${Math.round(c.penetrationDepth * 100)} cm)`);
    }
  }
  for (const c of cl.wallCollisions) {
    if (c.furnitureId === item.id) {
      errors.push(`Collides with wall ${c.wallId}`);
    }
  }
  for (const d of cl.doorwayObstructions) {
    if (d.obstructingFurnitureIds.includes(item.id)) {
      errors.push(`Blocks door swing ${d.doorId}`);
    }
  }
  for (const n of cl.narrowWalkways) {
    if (n.a === item.id || n.b === item.id) {
      const other = n.a === item.id ? n.b : n.a;
      warnings.push(`${Math.round(n.distance * 100)} cm gap to ${other} (< 65 cm)`);
    }
  }

  if (errors.length > 0) {
    inspClearanceBox.className = 'clearance-box err';
    inspClearanceBadge.textContent = 'Collision / Blocked';
    inspClearanceDetail.textContent = errors.concat(warnings).join(' · ');
  } else if (warnings.length > 0) {
    inspClearanceBox.className = 'clearance-box warn';
    inspClearanceBadge.textContent = 'Narrow Walkway';
    inspClearanceDetail.textContent = warnings.join(' · ');
  } else {
    inspClearanceBox.className = 'clearance-box ok';
    inspClearanceBadge.textContent = 'Clear';
    inspClearanceDetail.textContent = 'No collisions, doorway blocks, or narrow walkways.';
  }
}

function syncJsonEditor() {
  if (!state.plan) return;
  jsonEditor.value = JSON.stringify(state.plan, null, 2);
}

function updateValidationBadge(validation) {
  state.validation = validation;
  validationStatusEl.textContent = validation.valid ? 'VALID' : 'INVALID';
  validationStatusEl.className = `status-pill ${validation.valid ? 'ok' : 'err'}`;
  validationMessagesEl.textContent = [...(validation.errors ?? []), ...(validation.warnings ?? [])].join(' | ');
}

// ============================================================================
// Plan Mutations & Server Sync
// ============================================================================

function scheduleServerAnalyze() {
  clearTimeout(state.analyzeTimer);
  state.analyzeTimer = setTimeout(async () => {
    if (!state.plan) return;
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state.plan),
      });
      const data = await res.json();
      if (data.validation) updateValidationBadge(data.validation);
      if (data.analysis) state.analysis = data.analysis;
      if (data.clearance) {
        state.clearance = computeLocalClearance(state.plan);
        renderRoomsPanel();
        renderInspector();
        render();
      }
    } catch {
      // Keep local analysis responsive even if offline/interrupted
    }
  }, 180);
}

function getAutosaveKey(name) {
  return AUTOSAVE_PREFIX + (name || 'custom');
}

function saveAutosave() {
  if (!state.plan || !state.currentFixtureName) return;
  try {
    const wallColors = {};
    for (const wall of state.plan.walls ?? []) {
      wallColors[wall.id] = {
        paintColor: wall.paintColor,
        interiorColor: wall.interiorColor,
        exteriorColor: wall.exteriorColor,
      };
    }
    const payload = {
      savedAt: Date.now(),
      furniture: state.plan.furniture ?? [],
      wallColors,
    };
    window.localStorage.setItem(getAutosaveKey(state.currentFixtureName), JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function restoreAutosave(fixtureName, plan) {
  try {
    const raw = window.localStorage.getItem(getAutosaveKey(fixtureName));
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved.furniture)) {
      plan.furniture = saved.furniture;
    }
    if (saved.wallColors && typeof saved.wallColors === 'object') {
      for (const wall of plan.walls ?? []) {
        const entry = saved.wallColors[wall.id];
        if (!entry) continue;
        if (entry.paintColor !== undefined) wall.paintColor = entry.paintColor;
        else delete wall.paintColor;
        if (entry.interiorColor !== undefined) wall.interiorColor = entry.interiorColor;
        else delete wall.interiorColor;
        if (entry.exteriorColor !== undefined) wall.exteriorColor = entry.exteriorColor;
        else delete wall.exteriorColor;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function clearAutosave(fixtureName) {
  try {
    window.localStorage.removeItem(getAutosaveKey(fixtureName));
  } catch {
    // Ignore storage errors
  }
}

function captureDefaultWallColors(plan) {
  const map = {};
  for (const wall of plan.walls ?? []) {
    map[wall.id] = {
      paintColor: wall.paintColor,
      interiorColor: wall.interiorColor,
      exteriorColor: wall.exteriorColor,
    };
  }
  state.defaultWallColors = map;
}

function renderPaintSwatches() {
  paintSwatchesEl.innerHTML = WALL_PAINT_SWATCHES.map((s) => {
    const active = s.hex.toLowerCase() === state.wallPaintColor.toLowerCase() ? 'active' : '';
    return '<button class="paint-swatch ' + active + '" data-color="' + s.hex + '" title="' + escapeHtml(s.name) + ' (' + s.hex + ')" aria-label="' + escapeHtml(s.name) + '" style="background:' + s.hex + '"></button>';
  }).join('');
  wallPaintCustom.value = normalizeHexColor(state.wallPaintColor);
  wallPaintHex.textContent = state.wallPaintColor.toLowerCase();
}

function setWallPaintColor(hex) {
  state.wallPaintColor = normalizeHexColor(hex);
  renderPaintSwatches();
}

function paintWallById(wallId) {
  if (!state.plan) return;
  const wall = (state.plan.walls ?? []).find((w) => w.id === wallId);
  if (!wall) return;
  wall.paintColor = state.wallPaintColor;
  delete wall.interiorColor;
  onPlanMutated({ syncEditor: true, analyze: false });
  showToast('Painted wall ' + wall.id);
}

function paintAllWalls() {
  if (!state.plan) return;
  for (const wall of state.plan.walls ?? []) {
    wall.paintColor = state.wallPaintColor;
    delete wall.interiorColor;
  }
  onPlanMutated({ syncEditor: true, analyze: false });
  showToast('Painted all walls (' + state.wallPaintColor + ')');
}

function resetWallPaint() {
  if (!state.plan) return;
  for (const wall of state.plan.walls ?? []) {
    const def = state.defaultWallColors[wall.id];
    if (def) {
      if (def.paintColor !== undefined) wall.paintColor = def.paintColor;
      else delete wall.paintColor;
      if (def.interiorColor !== undefined) wall.interiorColor = def.interiorColor;
      else delete wall.interiorColor;
      if (def.exteriorColor !== undefined) wall.exteriorColor = def.exteriorColor;
      else delete wall.exteriorColor;
    } else {
      delete wall.paintColor;
      delete wall.interiorColor;
    }
  }
  onPlanMutated({ syncEditor: true, analyze: false });
  showToast('Reset wall colors');
}

function renderMeasurementsPanel() {
  if (state.rulerDraft) {
    rulerStatusEl.textContent = 'Click second point to finish measurement';
  } else {
    rulerStatusEl.textContent = state.measurements.length > 0
      ? state.measurements.length + ' measurement' + (state.measurements.length === 1 ? '' : 's') + ' active'
      : 'Click 2 floor points to measure';
  }
  if (state.measurements.length === 0) {
    measurementsListEl.innerHTML = '<div class="empty-msg">No measurements yet.</div>';
    return;
  }
  measurementsListEl.innerHTML = state.measurements.map((m, idx) => {
    return '<div class="measurement-row"><span>#' + (idx + 1) + ' (' + m.start[0].toFixed(1) + ', ' + m.start[1].toFixed(1) + ') → (' + m.end[0].toFixed(1) + ', ' + m.end[1].toFixed(1) + ')</span><strong>' + m.distance.toFixed(2) + ' m</strong></div>';
  }).join('');
}

function clearMeasurements() {
  state.measurements = [];
  state.rulerDraft = null;
  renderMeasurementsPanel();
  render();
  showToast('Cleared measurements');
}

function setInteractionMode(mode) {
  state.interactionMode = mode;
  state.rulerDraft = null;
  state.hoveredWallId = null;
  btnRuler.classList.toggle('active', mode === 'ruler');
  btnWallPaint.classList.toggle('active', mode === 'paint');
  canvas.classList.toggle('tool-crosshair', mode === 'ruler' || mode === 'paint');
  canvas.classList.remove('hovering-wall');
  if (mode === 'ruler') {
    state.selectedId = null;
    inspector.classList.add('hidden');
    wallPaintPanel.classList.add('hidden');
    rulerPanel.classList.remove('hidden');
    renderMeasurementsPanel();
  } else if (mode === 'paint') {
    state.selectedId = null;
    inspector.classList.add('hidden');
    rulerPanel.classList.add('hidden');
    wallPaintPanel.classList.remove('hidden');
    renderPaintSwatches();
  } else {
    rulerPanel.classList.add('hidden');
    wallPaintPanel.classList.add('hidden');
    renderInspector();
  }
  render();
}

async function loadSuggestedLayout() {
  if (!state.plan) return;
  try {
    const res = await fetch('/api/suggest-layout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state.plan),
    });
    const data = await res.json();
    if (!res.ok || !data.plan) {
      showToast('Could not generate suggested layout');
      return;
    }
    state.plan.furniture = data.plan.furniture;
    state.analysis = data.analysis ?? state.analysis;
    state.selectedId = null;
    onPlanMutated({ syncEditor: true, analyze: false });
    showToast('Loaded suggested layout (' + data.placedCount + ' items, 0 collisions)');
  } catch (err) {
    showToast('Suggested layout failed: ' + err.message);
  }
}

function onPlanMutated({ syncEditor = true, analyze = true } = {}) {
  state.clearance = computeLocalClearance(state.plan);
  updateTopbarMeta();
  renderRoomsPanel();
  renderInspector();
  if (syncEditor) syncJsonEditor();
  saveAutosave();
  render();
  if (analyze) scheduleServerAnalyze();
}

function selectFurniture(id) {
  state.selectedId = id;
  renderInspector();
  render();
}

function generateFurnitureId(kind) {
  const existing = new Set((state.plan?.furniture ?? []).map((f) => f.id));
  let idx = 1;
  while (existing.has(`${kind}_${idx}`)) idx++;
  return `${kind}_${idx}`;
}

function addFurnitureFromCatalog(kind) {
  if (!state.plan) return;
  const spec = state.catalog.find((c) => c.id === kind);
  if (!spec) return;

  if (!Array.isArray(state.plan.furniture)) state.plan.furniture = [];

  let px = snapValue(state.camera.targetX);
  let py = snapValue(state.camera.targetY);
  // Nudge slightly if another item is already centered at the exact spot
  while (
    state.plan.furniture.some((f) => Math.hypot(f.x - px, f.y - py) < 0.25)
  ) {
    px = snapValue(px + 0.3);
    py = snapValue(py + 0.25);
  }

  let roomId;
  for (const r of state.plan.rooms ?? []) {
    if (pointInPolygon2D([px, py], r.polygon)) {
      roomId = r.id;
      break;
    }
  }

  const item = {
    id: generateFurnitureId(spec.id),
    kind: spec.id,
    ...(roomId ? { roomId } : {}),
    x: round4(px),
    y: round4(py),
    width: spec.width,
    depth: spec.depth,
    height: spec.height,
    rotationDeg: 0,
    color: spec.color,
  };

  state.plan.furniture.push(item);
  state.selectedId = item.id;
  onPlanMutated();
  showToast(`Placed ${spec.name}`);
}

function duplicateSelected() {
  if (!state.plan || !state.selectedId) return;
  const item = (state.plan.furniture ?? []).find((f) => f.id === state.selectedId);
  if (!item) return;

  const copy = {
    ...item,
    id: generateFurnitureId(item.kind),
    x: round4(snapValue(item.x + 0.35)),
    y: round4(snapValue(item.y + 0.35)),
  };
  const room = (state.plan.rooms ?? []).find((r) => pointInPolygon2D([copy.x, copy.y], r.polygon));
  if (room) copy.roomId = room.id;
  else delete copy.roomId;

  state.plan.furniture.push(copy);
  state.selectedId = copy.id;
  onPlanMutated();
  showToast(`Duplicated ${item.kind}`);
}

function deleteSelected() {
  if (!state.plan || !state.selectedId) return;
  const idx = (state.plan.furniture ?? []).findIndex((f) => f.id === state.selectedId);
  if (idx === -1) return;
  const [removed] = state.plan.furniture.splice(idx, 1);
  state.selectedId = null;
  onPlanMutated();
  showToast(`Removed ${removed.id}`);
}

function rotateSelected(deltaDeg = 90) {
  if (!state.plan || !state.selectedId) return;
  const item = (state.plan.furniture ?? []).find((f) => f.id === state.selectedId);
  if (!item) return;
  item.rotationDeg = ((item.rotationDeg ?? 0) + deltaDeg) % 360;
  if (item.rotationDeg < 0) item.rotationDeg += 360;
  onPlanMutated();
}

// ============================================================================
// Hit Testing
// ============================================================================

function pointInScreenPoly(sx, sy, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const hit = yi > sy !== yj > sy && sx < ((xj - xi) * (sy - yi)) / (yj - yi + 1e-9) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function hitTestFurniture(sx, sy) {
  for (let i = state.hitRegions.length - 1; i >= 0; i--) {
    const region = state.hitRegions[i];
    if (pointInScreenPoly(sx, sy, region.poly)) {
      return region.id;
    }
  }
  return null;
}

function hitTestWall(sx, sy) {
  for (let i = state.wallHitRegions.length - 1; i >= 0; i--) {
    const region = state.wallHitRegions[i];
    if (pointInScreenPoly(sx, sy, region.poly)) {
      return region.wallId;
    }
  }
  return null;
}

// ============================================================================
// Pointer & Keyboard Interactions
// ============================================================================

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  pointer.active = true;
  pointer.startX = sx;
  pointer.startY = sy;
  pointer.lastX = sx;
  pointer.lastY = sy;
  pointer.movedItem = false;
  canvas.setPointerCapture(e.pointerId);

  const isPanGesture = e.button === 2 || e.button === 1 || e.shiftKey;
  if (isPanGesture) {
    pointer.mode = 'pan';
    canvas.classList.add('dragging');
    return;
  }

  if (e.button === 0) {
    if (state.interactionMode === 'ruler' || state.interactionMode === 'paint') {
      pointer.mode = state.cameraMode === 'top' ? 'pan' : 'orbit';
      return;
    }

    const hitId = hitTestFurniture(sx, sy);
    if (hitId) {
      if (state.selectedId !== hitId) {
        selectFurniture(hitId);
      }
      const item = (state.plan?.furniture ?? []).find((f) => f.id === hitId);
      if (item && state.toolMode === 'move') {
        const floorPt = screenToFloor(sx, sy);
        pointer.mode = 'move-item';
        pointer.itemOffset = [item.x - floorPt[0], item.y - floorPt[1]];
        canvas.classList.add('dragging-item');
        return;
      }
    }

    if (state.cameraMode === 'top') {
      pointer.mode = 'pan';
      canvas.classList.add('dragging');
    } else {
      pointer.mode = 'orbit';
      canvas.classList.add('dragging');
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  if (!pointer.active) {
    if (state.interactionMode === 'ruler') {
      canvas.classList.remove('hovering-item', 'hovering-wall');
      if (state.rulerDraft) {
        const pt = screenToFloor(sx, sy);
        state.rulerDraft.current = [round4(snapValue(pt[0])), round4(snapValue(pt[1]))];
        render();
      }
      return;
    }
    if (state.interactionMode === 'paint') {
      canvas.classList.remove('hovering-item');
      const wallId = hitTestWall(sx, sy);
      canvas.classList.toggle('hovering-wall', Boolean(wallId));
      if (wallId !== state.hoveredWallId) {
        state.hoveredWallId = wallId;
        render();
      }
      return;
    }
    const hoverId = hitTestFurniture(sx, sy);
    canvas.classList.toggle('hovering-item', Boolean(hoverId));
    return;
  }

  const dx = sx - pointer.lastX;
  const dy = sy - pointer.lastY;
  pointer.lastX = sx;
  pointer.lastY = sy;

  if (pointer.mode === 'orbit') {
    state.camera.yawDeg = (state.camera.yawDeg - dx * 0.45) % 360;
    state.camera.pitchDeg = clamp(state.camera.pitchDeg + dy * 0.35, 8, 88);
    render();
  } else if (pointer.mode === 'pan') {
    if (state.cameraMode === 'top') {
      state.camera.targetX -= dx / state.camera.scale;
      state.camera.targetY -= dy / state.camera.scale;
    } else {
      const p0 = screenToFloor(sx - dx, sy - dy);
      const p1 = screenToFloor(sx, sy);
      state.camera.targetX -= p1[0] - p0[0];
      state.camera.targetY -= p1[1] - p0[1];
    }
    render();
  } else if (pointer.mode === 'move-item' && state.selectedId && state.plan) {
    const item = (state.plan.furniture ?? []).find((f) => f.id === state.selectedId);
    if (!item) return;
    const floorPt = screenToFloor(sx, sy);
    const nx = round4(snapValue(floorPt[0] + pointer.itemOffset[0]));
    const ny = round4(snapValue(floorPt[1] + pointer.itemOffset[1]));
    if (nx !== item.x || ny !== item.y) {
      item.x = nx;
      item.y = ny;
      const room = (state.plan.rooms ?? []).find((r) => pointInPolygon2D([nx, ny], r.polygon));
      if (room) item.roomId = room.id;
      else delete item.roomId;
      pointer.movedItem = true;
      state.clearance = computeLocalClearance(state.plan);
      renderInspector();
      renderRoomsPanel();
      render();
    }
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!pointer.active) return;
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const totalDrag = Math.hypot(sx - pointer.startX, sy - pointer.startY);

  if (pointer.mode === 'move-item' && pointer.movedItem) {
    syncJsonEditor();
    saveAutosave();
    scheduleServerAnalyze();
  } else if (totalDrag < 6 && e.button === 0 && state.interactionMode === 'ruler') {
    const floorPt = screenToFloor(sx, sy);
    const pt = [round4(snapValue(floorPt[0])), round4(snapValue(floorPt[1]))];
    if (!state.rulerDraft) {
      state.rulerDraft = { start: pt, current: pt };
    } else {
      const dist = Math.hypot(pt[0] - state.rulerDraft.start[0], pt[1] - state.rulerDraft.start[1]);
      if (dist > 0.01) {
        state.measurements.push({
          id: 'm_' + Date.now() + '_' + (state.measurements.length + 1),
          start: state.rulerDraft.start,
          end: pt,
          distance: Number(dist.toFixed(4)),
        });
      }
      state.rulerDraft = null;
    }
    renderMeasurementsPanel();
    render();
  } else if (totalDrag < 6 && e.button === 0 && state.interactionMode === 'paint') {
    const wallId = hitTestWall(sx, sy);
    if (wallId) {
      paintWallById(wallId);
    }
  } else if (totalDrag < 4 && e.button === 0 && !hitTestFurniture(sx, sy)) {
    if (state.selectedId) {
      selectFurniture(null);
    }
  }

  pointer.active = false;
  pointer.mode = null;
  canvas.classList.remove('dragging', 'dragging-item');
  if (canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    state.camera.scale = clamp(state.camera.scale * factor, 14, 180);
    render();
  },
  { passive: false }
);

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    if (e.key === 'Escape') document.activeElement.blur();
    return;
  }

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    duplicateSelected();
    return;
  }

  switch (e.key) {
    case 'r':
    case 'R':
      setInteractionMode(state.interactionMode === 'ruler' ? 'select' : 'ruler');
      break;
    case 'p':
    case 'P':
      setInteractionMode(state.interactionMode === 'paint' ? 'select' : 'paint');
      break;
    case 'w':
    case 'W':
      setInteractionMode('select');
      state.toolMode = 'move';
      showToast('Move tool active');
      break;
    case 'e':
    case 'E':
      if (state.selectedId) rotateSelected(90);
      break;
    case 'Delete':
    case 'Backspace':
      if (state.selectedId) {
        e.preventDefault();
        deleteSelected();
      }
      break;
    case 'Escape':
      if (state.rulerDraft) {
        state.rulerDraft = null;
        renderMeasurementsPanel();
        render();
      } else if (state.interactionMode !== 'select') {
        setInteractionMode('select');
      } else if (state.selectedId) {
        selectFurniture(null);
      } else if (state.focusedRoomId) {
        state.focusedRoomId = null;
        renderRoomsPanel();
        render();
      }
      break;
  }
});

// ============================================================================
// UI Event Bindings
// ============================================================================

btnToggleSidebar.addEventListener('click', () => {
  sidebar.classList.toggle('collapsed');
});

camButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.cam;
    state.cameraMode = mode;
    camButtons.forEach((b) => b.classList.toggle('active', b === btn));
    if (mode === 'iso') {
      state.camera.yawDeg = 45;
      state.camera.pitchDeg = 35.264;
    } else if (mode === 'orbit' && Math.abs(state.camera.pitchDeg - 35.264) < 0.1) {
      state.camera.yawDeg = 35;
      state.camera.pitchDeg = 34;
    }
    render();
  });
});

wallButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.wallMode = btn.dataset.walls;
    wallButtons.forEach((b) => b.classList.toggle('active', b === btn));
    render();
  });
});

btnLabels.addEventListener('click', () => {
  state.showLabels = !state.showLabels;
  btnLabels.classList.toggle('active', state.showLabels);
  render();
});

btnLighting.addEventListener('click', () => {
  state.lighting = state.lighting === 'day' ? 'night' : 'day';
  const isNight = state.lighting === 'night';
  btnLighting.textContent = isNight ? 'Night' : 'Day';
  btnLighting.classList.toggle('active', isNight);
  document.body.classList.toggle('theme-day', !isNight);
  document.body.classList.toggle('theme-night', isNight);
  render();
});

btnClearance.addEventListener('click', () => {
  state.showClearance = !state.showClearance;
  btnClearance.classList.toggle('active', state.showClearance);
  render();
});

btnRuler.addEventListener('click', () => {
  setInteractionMode(state.interactionMode === 'ruler' ? 'select' : 'ruler');
});
btnCloseRuler.addEventListener('click', () => setInteractionMode('select'));
btnClearMeasurements.addEventListener('click', clearMeasurements);

btnWallPaint.addEventListener('click', () => {
  setInteractionMode(state.interactionMode === 'paint' ? 'select' : 'paint');
});
btnClosePaint.addEventListener('click', () => setInteractionMode('select'));
paintSwatchesEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.paint-swatch');
  if (!btn) return;
  setWallPaintColor(btn.dataset.color);
});
wallPaintCustom.addEventListener('input', () => {
  setWallPaintColor(wallPaintCustom.value);
});
btnPaintAll.addEventListener('click', paintAllWalls);
btnPaintReset.addEventListener('click', resetWallPaint);

btnSuggestLayout.addEventListener('click', loadSuggestedLayout);
btnCatalogSuggest.addEventListener('click', loadSuggestedLayout);

tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    tabButtons.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    tabPanels.forEach((p) => p.classList.toggle('active', p.id === `tab-${tab}`));
  });
});

catalogSearch.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  renderCatalog();
});

categoryPillsEl.addEventListener('click', (e) => {
  const pill = e.target.closest('.pill');
  if (!pill) return;
  state.activeCategory = pill.dataset.cat;
  renderCatalog();
});

catalogGridEl.addEventListener('click', (e) => {
  const card = e.target.closest('.catalog-item');
  if (!card) return;
  addFurnitureFromCatalog(card.dataset.kind);
});

roomsListEl.addEventListener('click', (e) => {
  const row = e.target.closest('.room-row');
  if (!row) return;
  focusRoom(row.dataset.roomId);
});

clearanceDiagnosticsEl.addEventListener('click', (e) => {
  const item = e.target.closest('[data-focus-item]');
  if (!item || !item.dataset.focusItem) return;
  const id = item.dataset.focusItem;
  const f = (state.plan?.furniture ?? []).find((x) => x.id === id);
  if (f) {
    selectFurniture(f.id);
    state.camera.targetX = f.x;
    state.camera.targetY = f.y;
    render();
  }
});

// Inspector inputs
btnCloseInspector.addEventListener('click', () => selectFurniture(null));
btnRot90.addEventListener('click', () => rotateSelected(90));
btnSnapGrid.addEventListener('click', () => {
  state.snapGrid = !state.snapGrid;
  btnSnapGrid.classList.toggle('active', state.snapGrid);
  showToast(state.snapGrid ? '5cm grid snap enabled' : 'Grid snap disabled');
});
btnDuplicate.addEventListener('click', duplicateSelected);
btnDelete.addEventListener('click', deleteSelected);

const bindNumericInput = (input, applyFn) => {
  input.addEventListener('change', () => {
    if (!state.plan || !state.selectedId) return;
    const item = (state.plan.furniture ?? []).find((f) => f.id === state.selectedId);
    const val = Number(input.value);
    if (!item || !Number.isFinite(val)) return;
    applyFn(item, val);
    onPlanMutated();
  });
};

bindNumericInput(inspDimX, (item, v) => {
  item.width = Math.max(0.05, round4(v));
});
bindNumericInput(inspDimY, (item, v) => {
  item.depth = Math.max(0.05, round4(v));
});
bindNumericInput(inspDimZ, (item, v) => {
  item.height = Math.max(0.05, round4(v));
});
bindNumericInput(inspPosX, (item, v) => {
  item.x = round4(snapValue(v));
});
bindNumericInput(inspPosY, (item, v) => {
  item.y = round4(snapValue(v));
});
bindNumericInput(inspRotDeg, (item, v) => {
  item.rotationDeg = ((v % 360) + 360) % 360;
});

inspColor.addEventListener('input', () => {
  if (!state.plan || !state.selectedId) return;
  const item = (state.plan.furniture ?? []).find((f) => f.id === state.selectedId);
  if (!item) return;
  item.color = inspColor.value;
  inspColorHex.textContent = inspColor.value;
  render();
});

inspColor.addEventListener('change', () => {
  syncJsonEditor();
  saveAutosave();
});

// Project Actions
fixtureSelect.addEventListener('change', (e) => loadFixture(e.target.value));
btnReloadFixture.addEventListener('click', () => {
  if (fixtureSelect.value) {
    clearAutosave(fixtureSelect.value);
    loadFixture(fixtureSelect.value, { ignoreAutosave: true });
    showToast('Reset fixture to defaults');
  }
});

btnExportJson.addEventListener('click', () => {
  if (!state.plan) return;
  const text = JSON.stringify(state.plan, null, 2);
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(state.plan.name || 'floorplan').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Exported floorplan JSON');
});

btnImportJson.addEventListener('click', () => fileJsonInput.click());

fileJsonInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    jsonEditor.value = text;
    await applyJsonFromEditor();
  } catch (err) {
    showToast(`Import failed: ${err.message}`);
  } finally {
    fileJsonInput.value = '';
  }
});

btnExportObj.addEventListener('click', async () => {
  if (!state.plan) return;
  const res = await fetch('/api/export.obj', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(state.plan),
  });
  if (!res.ok) {
    showToast('OBJ export failed (check JSON validity)');
    return;
  }
  const text = await res.text();
  const blob = new Blob([text], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'apartment_extrusion.obj';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Exported 3D .OBJ mesh');
});

btnClearAll.addEventListener('click', () => {
  if (!state.plan) return;
  state.plan.furniture = [];
  state.selectedId = null;
  onPlanMutated();
  showToast('Cleared all furniture');
});

btnApplyJson.addEventListener('click', applyJsonFromEditor);

// Responsive viewport resize
function handleResize() {
  state.viewport.width = window.innerWidth;
  state.viewport.height = window.innerHeight;
  state.viewport.dpr = window.devicePixelRatio || 1;
  render();
}
window.addEventListener('resize', handleResize);

// ============================================================================
// Data Loading & Initialization
// ============================================================================

async function applyJsonFromEditor() {
  try {
    const parsed = JSON.parse(jsonEditor.value);
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed),
    });
    const data = await res.json();
    if (data.validation) updateValidationBadge(data.validation);
    if (!res.ok || !data.validation?.valid) {
      showToast('Floorplan JSON has validation errors');
      return;
    }
    state.plan = parsed;
    state.analysis = data.analysis;
    state.clearance = computeLocalClearance(parsed);
    state.selectedId = null;
    state.focusedRoomId = null;
    state.camera.cz = (parsed.ceilingHeight ?? 2.75) / 2;
    fitCameraToBounds(data.analysis.bounds);
    updateTopbarMeta();
    renderRoomsPanel();
    renderInspector();
    saveAutosave();
    render();
    showToast('Applied floorplan JSON');
  } catch (err) {
    updateValidationBadge({ valid: false, errors: [err.message], warnings: [] });
    showToast(`Invalid JSON: ${err.message}`);
  }
}

async function loadFixture(name, { ignoreAutosave = false } = {}) {
  const res = await fetch(`/api/fixtures/${encodeURIComponent(name)}`);
  if (!res.ok) {
    showToast(`Failed to load ${name}`);
    return;
  }
  const data = await res.json();
  state.currentFixtureName = name;
  captureDefaultWallColors(data.plan);
  const restored = !ignoreAutosave && restoreAutosave(name, data.plan);
  state.plan = data.plan;
  state.analysis = data.analysis;
  state.clearance = computeLocalClearance(data.plan);
  state.selectedId = null;
  state.focusedRoomId = null;
  state.measurements = [];
  state.rulerDraft = null;
  renderMeasurementsPanel();
  state.camera.cz = (data.plan.ceilingHeight ?? 2.75) / 2;
  if (restored) {
    showToast('Restored autosaved edits for ' + name);
  }
  if (data.validation) updateValidationBadge(data.validation);
  if (data.analysis?.bounds) fitCameraToBounds(data.analysis.bounds);
  syncJsonEditor();
  updateTopbarMeta();
  renderRoomsPanel();
  renderInspector();
  render();
}

async function init() {
  if (window.innerWidth <= 768) {
    sidebar.classList.add('collapsed');
  }

  try {
    const [catRes, fixRes] = await Promise.all([
      fetch('/api/catalog'),
      fetch('/api/fixtures'),
    ]);
    const catData = await catRes.json();
    const fixData = await fixRes.json();

    state.catalog = catData.items ?? [];
    state.categories = catData.categories ?? [];
    renderCatalog();

    const fixtures = fixData.fixtures ?? [];
    fixtureSelect.innerHTML = fixtures
      .map((f) => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`)
      .join('');

    if (fixtures.length > 0) {
      await loadFixture(fixtures[0]);
    }
  } catch (err) {
    showToast(`Initialization failed: ${err.message}`);
  }
  handleResize();
}

init();
