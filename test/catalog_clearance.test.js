import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  FURNITURE_CATALOG,
  CATALOG_CATEGORIES,
  getCatalogItem,
  getCatalogByCategory,
} from '../src/catalog.js';
import { validateFloorplan } from '../src/schema.js';
import {
  MIN_WALKWAY_CLEARANCE_M,
  getFurnitureAabb,
  getFurnitureObb,
  aabbsOverlap,
  obbsOverlap,
  detectFurnitureCollisions,
  checkWallClearances,
  checkDoorwayObstructions,
  analyzeClearance,
} from '../src/clearance.js';
import {
  resolveWallHeight,
  buildSolidFaces,
  shadeFaceColor,
  projectSolidFaces,
} from '../src/geometry.js';
import { createServer } from '../src/server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, '..', 'fixtures');

test('catalog defines 24 real-scale items across all 8 architectural categories', () => {
  assert.equal(FURNITURE_CATALOG.length, 24);
  const ids = new Set(FURNITURE_CATALOG.map((item) => item.id));
  assert.equal(ids.size, 24);

  const expectedCategories = [
    'sofas',
    'dining',
    'beds',
    'desks',
    'kitchen',
    'appliances',
    'bathroom',
    'plants',
  ];
  for (const cat of expectedCategories) {
    assert.ok(CATALOG_CATEGORIES.includes(cat), `Missing category: ${cat}`);
  }

  for (const item of FURNITURE_CATALOG) {
    assert.equal(typeof item.name, 'string');
    assert.ok(item.name.length > 0);
    assert.ok(item.width > 0 && item.width <= 4.0, `Unexpected width for ${item.id}`);
    assert.ok(item.depth > 0 && item.depth <= 4.0, `Unexpected depth for ${item.id}`);
    assert.ok(item.height > 0 && item.height <= 3.0, `Unexpected height for ${item.id}`);
    assert.match(item.color, /^#[0-9a-fA-F]{6}$/);
  }

  const sofa = getCatalogItem('sofa');
  assert.ok(sofa);
  assert.equal(sofa.category, 'sofas');
  assert.equal(getCatalogItem('nonexistent_item'), null);

  const bathItems = getCatalogByCategory('bathroom');
  assert.equal(bathItems.length, 3);
  assert.equal(getCatalogByCategory().length, 24);
});

test('schema validates optional wall paint colors, door swing arcs, and window glazing metadata', () => {
  const validExtendedPlan = {
    name: 'Extended Metadata Studio',
    units: 'm',
    ceilingHeight: 2.7,
    rooms: [
      { id: 'main', label: 'Studio', type: 'living', polygon: [[0, 0], [5, 0], [5, 4], [0, 4]] },
    ],
    walls: [
      {
        id: 'w1',
        start: [0, 0],
        end: [5, 0],
        thickness: 0.2,
        exterior: true,
        paintColor: { interior: '#f8fafc', exterior: '#94a3b8' },
      },
      {
        id: 'w2',
        start: [5, 0],
        end: [5, 4],
        thickness: 0.2,
        exterior: true,
        paintColor: '#f1f5f9',
      },
    ],
    doors: [
      {
        id: 'd1',
        wallId: 'w1',
        offset: 0.5,
        width: 0.9,
        swing: 'left',
        hinge: 'start',
        swingAngle: 90,
        swingSide: 'inward',
      },
    ],
    windows: [
      {
        id: 'win1',
        wallId: 'w2',
        offset: 0.5,
        width: 1.5,
        sillHeight: 0.8,
        headHeight: 2.2,
        glazing: { type: 'low_e', panes: 2, uValue: 1.2, shgc: 0.4, opacity: 0.35, tint: '#bae6fd' },
      },
    ],
    furniture: [
      { id: 'f1', kind: 'sofa', roomId: 'main', x: 2.0, y: 2.5, width: 2.2, depth: 0.92, height: 0.82, color: '#214231' },
    ],
  };

  const ok = validateFloorplan(validExtendedPlan);
  assert.equal(ok.valid, true, ok.errors.join('; '));

  const badPlan = {
    ...validExtendedPlan,
    walls: [{ id: 'w1', start: [0, 0], end: [5, 0], thickness: 0.2, paintColor: 'not-a-hex' }],
    doors: [{ id: 'd1', wallId: 'w1', offset: 0.5, width: 0.9, hinge: 'middle', swingAngle: 220 }],
    windows: [{ id: 'win1', wallId: 'w1', offset: 0.5, width: 1.2, sillHeight: 0.8, headHeight: 2.1, glazing: { panes: 0, opacity: 1.5 } }],
  };

  const bad = validateFloorplan(badPlan);
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.some((e) => e.includes('paintColor')));
  assert.ok(bad.errors.some((e) => e.includes('hinge')));
  assert.ok(bad.errors.some((e) => e.includes('swingAngle')));
  assert.ok(bad.errors.some((e) => e.includes('glazing.panes')));
  assert.ok(bad.errors.some((e) => e.includes('glazing.opacity')));
});

test('AABB vs OBB collision detection distinguishes rotated near-misses from true overlaps', () => {
  // Two 2.0 x 0.6 boxes rotated 45 deg, offset perpendicular by 0.75m -> AABBs overlap, OBBs do not
  const itemA = { id: 'a', kind: 'desk', x: 0, y: 0, width: 2.0, depth: 0.6, height: 0.75, rotationDeg: 45 };
  const shift = 0.75 * Math.SQRT1_2;
  const itemB = { id: 'b', kind: 'desk', x: -shift, y: shift, width: 2.0, depth: 0.6, height: 0.75, rotationDeg: 45 };

  assert.equal(aabbsOverlap(getFurnitureAabb(itemA), getFurnitureAabb(itemB)), true);
  assert.equal(obbsOverlap(getFurnitureObb(itemA), getFurnitureObb(itemB)).overlaps, false);
  assert.deepEqual(detectFurnitureCollisions([itemA, itemB]), []);

  // Shift perpendicular by 0.45m (< 0.6m depth) -> OBBs overlap with ~0.15m penetration
  const hitShift = 0.45 * Math.SQRT1_2;
  const itemC = { id: 'c', kind: 'desk', x: -hitShift, y: hitShift, width: 2.0, depth: 0.6, height: 0.75, rotationDeg: 45 };
  const hits = detectFurnitureCollisions([itemA, itemC]);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].obbOverlap, true);
  assert.ok(Math.abs(hits[0].penetrationDepth - 0.15) < 1e-3);
});

test('checks 0.65m wall/walkway clearances and doorway swing obstructions', () => {
  assert.equal(MIN_WALKWAY_CLEARANCE_M, 0.65);

  const plan = {
    name: 'Clearance Test Room',
    units: 'm',
    ceilingHeight: 2.75,
    rooms: [{ id: 'r1', label: 'Room', type: 'living', polygon: [[0, 0], [6, 0], [6, 5], [0, 5]] }],
    walls: [
      { id: 'w_south', start: [0, 0], end: [6, 0], thickness: 0.2, exterior: true },
      { id: 'w_west', start: [0, 5], end: [0, 0], thickness: 0.2, exterior: true },
    ],
    doors: [
      { id: 'd_entry', wallId: 'w_south', offset: 0.5, width: 0.9, swing: 'left', hinge: 'start', swingAngle: 90 },
      { id: 'd_slide', wallId: 'w_west', offset: 0.5, width: 0.9, swing: 'sliding' },
    ],
    furniture: [
      // Distance to w_south inner edge (y=0.1) is 0.8 - 0.3 - 0.1 = 0.40m (< 0.65m walkway)
      { id: 'f_narrow', kind: 'coffee_table', roomId: 'r1', x: 1.5, y: 0.8, width: 1.0, depth: 0.6, height: 0.42, rotationDeg: 0 },
      // Blocks d_entry swing arc (door center at [3,0], hinge at [2.55,0], sweeps to y=0.9)
      { id: 'f_door_block', kind: 'armchair', roomId: 'r1', x: 3.0, y: 0.65, width: 0.7, depth: 0.5, height: 0.8, rotationDeg: 0 },
      // Overlaps w_west (x in [-0.1, 0.1])
      { id: 'f_wall_hit', kind: 'fiddle_leaf_fig', roomId: 'r1', x: 0.15, y: 3.5, width: 0.48, depth: 0.48, height: 1.35, rotationDeg: 0 },
    ],
  };

  const wallCheck = checkWallClearances(plan);
  assert.equal(wallCheck.wallCollisions.length, 1);
  assert.equal(wallCheck.wallCollisions[0].furnitureId, 'f_wall_hit');
  assert.ok(
    wallCheck.narrowWalkways.some(
      (w) => w.kind === 'furniture_to_wall' && w.a === 'f_narrow' && w.b === 'w_south' && Math.abs(w.distance - 0.4) < 1e-3
    )
  );

  const doorCheck = checkDoorwayObstructions(plan);
  assert.equal(doorCheck.doorwayObstructions.length, 1);
  assert.equal(doorCheck.doorwayObstructions[0].doorId, 'd_entry');
  assert.ok(doorCheck.doorwayObstructions[0].obstructingFurnitureIds.includes('f_door_block'));

  const full = analyzeClearance(plan);
  assert.equal(full.passed, false);
  assert.equal(full.summary.wallCollisionCount, 1);
  assert.equal(full.summary.doorwayObstructionCount, 1);
});

test('solid-face 3D projection supports wall height modes, painter depth sort, and day/night shading', async () => {
  const raw = await fs.readFile(path.join(FIXTURES_DIR, 'two_bedroom_apt.json'), 'utf8');
  const plan = JSON.parse(raw);

  assert.equal(resolveWallHeight({ height: 2.8 }, 2.8, 'full'), 2.8);
  assert.equal(resolveWallHeight({ height: 2.8 }, 2.8, 'cutaway'), 1.4);
  assert.equal(resolveWallHeight({ height: 2.8 }, 2.8, 'low'), 0.42);
  assert.throws(() => resolveWallHeight({ height: 2.8 }, 2.8, 'unknown'), RangeError);

  const fullScene = buildSolidFaces(plan, { wallHeightMode: 'full' });
  const cutawayScene = buildSolidFaces(plan, { wallHeightMode: 'cutaway' });
  const lowScene = buildSolidFaces(plan, { wallHeightMode: 'low' });

  const groups = new Set(fullScene.faces.map((f) => f.group));
  for (const required of ['floor', 'roof', 'wall_exterior', 'wall_interior', 'window_glazing', 'door', 'furniture']) {
    assert.ok(groups.has(required), `Missing solid face group: ${required}`);
  }
  assert.equal(cutawayScene.faces.some((f) => f.group === 'roof'), false);
  assert.equal(lowScene.faces.some((f) => f.group === 'roof'), false);

  const maxWallZ = (scene) =>
    Math.max(
      ...scene.faces
        .filter((f) => f.group === 'wall_exterior' || f.group === 'wall_interior')
        .flatMap((f) => f.vertices.map((v) => v[2]))
    );
  assert.ok(maxWallZ(lowScene) < maxWallZ(cutawayScene));
  assert.ok(maxWallZ(cutawayScene) < maxWallZ(fullScene));

  for (const face of fullScene.faces) {
    const len = Math.hypot(...face.normal);
    assert.ok(Math.abs(len - 1) < 1e-6, `Normal not unit length on ${face.id}`);
  }

  const dayShade = shadeFaceColor('#e2e8f0', [0, 0, 1], 'day');
  const nightShade = shadeFaceColor('#e2e8f0', [0, 0, 1], 'night');
  assert.match(dayShade.shadedColor, /^#[0-9a-f]{6}$/);
  assert.match(nightShade.shadedColor, /^#[0-9a-f]{6}$/);
  assert.ok(dayShade.intensity > nightShade.intensity);

  const projectedDay = projectSolidFaces(cutawayScene, { lighting: 'day', yawDeg: 35, pitchDeg: 32 });
  assert.equal(projectedDay.wallHeightMode, 'cutaway');
  assert.equal(projectedDay.lighting, 'day');
  for (let i = 1; i < projectedDay.faces.length; i++) {
    assert.ok(
      projectedDay.faces[i - 1].depth <= projectedDay.faces[i].depth,
      'Painter depth sort order violated'
    );
  }
});

test('server exposes GET /api/catalog and clearance data in POST /api/analyze', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const catRes = await fetch(`${base}/api/catalog`);
    assert.equal(catRes.status, 200);
    const catData = await catRes.json();
    assert.equal(catData.count, 24);
    assert.equal(catData.items.length, 24);
    assert.equal(catData.categories.length, 8);

    const plantsRes = await fetch(`${base}/api/catalog?category=plants`);
    assert.equal(plantsRes.status, 200);
    const plantsData = await plantsRes.json();
    assert.equal(plantsData.count, 2);

    const raw = await fs.readFile(path.join(FIXTURES_DIR, 'two_bedroom_apt.json'), 'utf8');
    const plan = JSON.parse(raw);

    const analyzeRes = await fetch(`${base}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(plan),
    });
    assert.equal(analyzeRes.status, 200);
    const analyzeData = await analyzeRes.json();
    assert.equal(analyzeData.validation.valid, true);
    assert.ok(analyzeData.clearance);
    assert.equal(analyzeData.clearance.minWalkwayClearance, 0.65);
    assert.equal(analyzeData.clearance.doorSwings.length, plan.doors.length);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
