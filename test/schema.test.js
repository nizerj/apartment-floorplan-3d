import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateFloorplan } from '../src/schema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, '..', 'fixtures');

test('validates synthetic 2BR and 3BR apartment fixtures cleanly', async () => {
  for (const name of ['two_bedroom_apt.json', 'three_bedroom_apt.json']) {
    const raw = await fs.readFile(path.join(FIXTURES_DIR, name), 'utf8');
    const plan = JSON.parse(raw);
    const result = validateFloorplan(plan);
    assert.equal(result.valid, true, `${name} failed validation: ${result.errors.join('; ')}`);
    assert.equal(result.errors.length, 0);
  }
});

test('rejects invalid wall references, zero-length walls, and duplicate room ids', () => {
  const badPlan = {
    name: 'Broken Plan',
    units: 'm',
    ceilingHeight: 2.7,
    rooms: [
      { id: 'r1', label: 'A', type: 'living', polygon: [[0, 0], [4, 0], [4, 4], [0, 4]] },
      { id: 'r1', label: 'B', type: 'kitchen', polygon: [[4, 0], [6, 0], [6, 4], [4, 4]] },
    ],
    walls: [
      { id: 'w1', start: [0, 0], end: [0, 0], thickness: 0.2 },
    ],
    doors: [
      { id: 'd1', wallId: 'missing_wall', offset: 1.5, width: 0.9 },
    ],
    windows: [
      { id: 'win1', wallId: 'w1', offset: 0.5, width: 1.2, sillHeight: 1.5, headHeight: 1.0 },
    ],
  };

  const result = validateFloorplan(badPlan);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('Duplicate room id')));
  assert.ok(result.errors.some((e) => e.includes('zero length')));
  assert.ok(result.errors.some((e) => e.includes('missing_wall')));
  assert.ok(result.errors.some((e) => e.includes('offset')));
  assert.ok(result.errors.some((e) => e.includes('headHeight')));
});
