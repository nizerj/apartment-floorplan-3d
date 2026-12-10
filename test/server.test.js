import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../src/server.js';

test('HTTP server serves fixtures, analysis, and OBJ export', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const listRes = await fetch(`${base}/api/fixtures`);
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.deepEqual(listData.fixtures, [
      'synthetic_109m2_3br.json',
      'three_bedroom_apt.json',
      'two_bedroom_apt.json',
    ]);

    const fixRes = await fetch(`${base}/api/fixtures/two_bedroom_apt.json`);
    assert.equal(fixRes.status, 200);
    const fixData = await fixRes.json();
    assert.equal(fixData.validation.valid, true);
    assert.equal(fixData.analysis.totals.totalRoomArea, 82.5);

    const objRes = await fetch(`${base}/api/export.obj`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fixData.plan),
    });
    assert.equal(objRes.status, 200);
    const objText = await objRes.text();
    assert.ok(objText.startsWith('# apartment-floorplan-3d baseline OBJ export'));

    const htmlRes = await fetch(`${base}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('apartment-floorplan-3d'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
