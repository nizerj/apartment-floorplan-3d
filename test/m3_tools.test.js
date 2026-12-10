import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateFloorplan } from '../src/schema.js';
import { analyzeFloorplan, buildExtrudedMesh, toObj } from '../src/geometry.js';
import { analyzeClearance } from '../src/clearance.js';
import { suggestLayout } from '../src/layout.js';
import { createServer } from '../src/server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_109 = path.resolve(__dirname, '../fixtures/synthetic_109m2_3br.json');

test('synthetic_109m2_3br.json validates cleanly with total room area ≈ 109 m²', async () => {
  const plan = JSON.parse(await fs.readFile(FIXTURE_109, 'utf8'));
  const validation = validateFloorplan(plan);
  assert.equal(validation.valid, true, validation.errors.join('; '));
  assert.equal(validation.errors.length, 0);
  assert.equal(validation.warnings.length, 0);

  const analysis = analyzeFloorplan(plan);
  assert.ok(
    Math.abs(analysis.totals.totalRoomArea - 109) < 0.5,
    `Expected area near 109 m², got ${analysis.totals.totalRoomArea}`
  );

  const types = plan.rooms.map((r) => r.type);
  assert.equal(types.filter((t) => t === 'bedroom').length, 3);
  assert.ok(types.includes('balcony'));
  assert.ok(types.includes('utility'));
  assert.ok(types.includes('hallway'));
  assert.ok(types.filter((t) => t === 'bathroom').length >= 2);
  assert.ok(plan.doors.length >= 9);
  assert.ok(plan.windows.length >= 6);
});

test('suggestLayout populates rooms with catalog items and zero collisions or obstructions', async () => {
  const plan = JSON.parse(await fs.readFile(FIXTURE_109, 'utf8'));
  const result = suggestLayout(plan);

  assert.ok(result.furniture.length >= 15, `Expected at least 15 items, got ${result.furniture.length}`);
  const validation = validateFloorplan(result.plan);
  assert.equal(validation.valid, true, validation.errors.join('; '));

  const clearance = analyzeClearance(result.plan);
  assert.equal(clearance.passed, true);
  assert.equal(clearance.summary.furnitureCollisionCount, 0);
  assert.equal(clearance.summary.wallCollisionCount, 0);
  assert.equal(clearance.summary.narrowWalkwayCount, 0);
  assert.equal(clearance.summary.doorwayObstructionCount, 0);

  const analysis = analyzeFloorplan(result.plan);
  for (const check of analysis.furnitureChecks) {
    assert.equal(check.insideAssignedRoom, true, `Item ${check.id} outside room ${check.roomId}`);
  }

  const furnishedRooms = new Set(result.furniture.map((f) => f.roomId));
  for (const requiredRoom of ['living', 'kitchen', 'service_area', 'balcony', 'bed1', 'bed2', 'bed3', 'suite_bath']) {
    assert.ok(furnishedRooms.has(requiredRoom), `Expected suggested furniture in room "${requiredRoom}"`);
  }
});

test('OBJ export and /api/suggest-layout include walls and suggested furniture geometry', async () => {
  const plan = JSON.parse(await fs.readFile(FIXTURE_109, 'utf8'));
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const sugRes = await fetch(`${base}/api/suggest-layout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(plan),
    });
    assert.equal(sugRes.status, 200);
    const sugData = await sugRes.json();
    assert.equal(sugData.clearance.passed, true);
    assert.ok(sugData.placedCount >= 15);

    const objRes = await fetch(`${base}/api/export.obj`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sugData.plan),
    });
    assert.equal(objRes.status, 200);
    const objText = await objRes.text();
    assert.ok(objText.startsWith('# apartment-floorplan-3d baseline OBJ export'));
    assert.ok(objText.includes('g wall_exterior'));
    assert.ok(objText.includes('g wall_interior'));
    assert.ok(objText.includes('g furniture'));

    const mesh = buildExtrudedMesh(sugData.plan);
    const directObj = toObj(mesh, 'synthetic_109m2');
    assert.ok(directObj.includes('\nv '));
    assert.ok(directObj.includes('\nf '));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
