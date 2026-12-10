import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  polygonArea,
  signedPolygonArea,
  polygonPerimeter,
  polygonCentroid,
  pointInPolygon,
  analyzeFloorplan,
  buildExtrudedMesh,
  toObj,
} from '../src/geometry.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, '..', 'fixtures');

test('shoelace area and perimeter on rectangle and L-shaped polygon', () => {
  const rect = [[0, 0], [5, 0], [5, 3], [0, 3]];
  assert.equal(signedPolygonArea(rect), 15);
  assert.equal(polygonArea(rect), 15);
  assert.equal(polygonPerimeter(rect), 16);
  assert.deepEqual(polygonCentroid(rect), [2.5, 1.5]);

  // L-shape: 4x4 square minus 2x2 upper-right cutout = 12 m²
  const lShape = [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]];
  assert.equal(polygonArea(lShape), 12);
  assert.equal(polygonPerimeter(lShape), 16);
  assert.equal(pointInPolygon([1, 1], lShape), true);
  assert.equal(pointInPolygon([3, 3], lShape), false);
});

test('analyzes 2BR apartment fixture areas and furniture containment', async () => {
  const raw = await fs.readFile(path.join(FIXTURES_DIR, 'two_bedroom_apt.json'), 'utf8');
  const plan = JSON.parse(raw);
  const analysis = analyzeFloorplan(plan);

  assert.equal(analysis.totals.roomCount, 6);
  assert.equal(analysis.totals.totalRoomArea, 82.5);
  assert.equal(analysis.bounds.width, 11);
  assert.equal(analysis.bounds.depth, 7.5);
  for (const check of analysis.furnitureChecks) {
    assert.equal(check.insideAssignedRoom, true, `Furniture ${check.id} should sit inside room ${check.roomId}`);
  }
});

test('builds 3D prism mesh and Wavefront OBJ output', async () => {
  const raw = await fs.readFile(path.join(FIXTURES_DIR, 'three_bedroom_apt.json'), 'utf8');
  const plan = JSON.parse(raw);
  const mesh = buildExtrudedMesh(plan);

  // 11 walls + 7 furniture boxes = 18 boxes -> 8 vertices each = 144 vertices, 6 faces each = 108 faces
  assert.equal(mesh.vertices.length, (plan.walls.length + plan.furniture.length) * 8);
  assert.equal(mesh.faces.length, (plan.walls.length + plan.furniture.length) * 6);
  assert.equal(mesh.openings.length, plan.doors.length + plan.windows.length);

  const obj = toObj(mesh, 'three_br');
  assert.ok(obj.includes('o three_br'));
  assert.ok(obj.includes('g wall_exterior'));
  assert.ok(obj.includes('g wall_interior'));
  assert.ok(obj.includes('g furniture'));
});
