import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateFloorplan } from './schema.js';
import { analyzeFloorplan, buildExtrudedMesh, toObj } from './geometry.js';
import { CATALOG_CATEGORIES, getCatalogByCategory } from './catalog.js';
import { analyzeClearance } from './clearance.js';
import { suggestLayout } from './layout.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const FIXTURES_DIR = path.join(ROOT_DIR, 'fixtures');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return JSON.parse(raw);
}

async function listFixtures() {
  const entries = await fs.readdir(FIXTURES_DIR, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith('.json'))
    .map((e) => e.name)
    .sort();
}

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const pathname = url.pathname;

      if (req.method === 'GET' && pathname === '/api/catalog') {
        const category = url.searchParams.get('category') || undefined;
        const items = getCatalogByCategory(category);
        return sendJson(res, 200, {
          count: items.length,
          categories: CATALOG_CATEGORIES,
          items,
        });
      }

      if (req.method === 'GET' && pathname === '/api/fixtures') {
        const fixtures = await listFixtures();
        return sendJson(res, 200, { fixtures });
      }

      if (req.method === 'GET' && pathname.startsWith('/api/fixtures/')) {
        const name = path.basename(pathname.slice('/api/fixtures/'.length));
        if (!name.endsWith('.json')) {
          return sendJson(res, 400, { error: 'Fixture name must end with .json' });
        }
        const filePath = path.join(FIXTURES_DIR, name);
        const content = await fs.readFile(filePath, 'utf8');
        const plan = JSON.parse(content);
        const validation = validateFloorplan(plan);
        const analysis = validation.valid ? analyzeFloorplan(plan) : null;
        const mesh = validation.valid ? buildExtrudedMesh(plan) : null;
        const clearance = validation.valid ? analyzeClearance(plan) : null;
        return sendJson(res, 200, { plan, validation, analysis, mesh, clearance });
      }

      if (req.method === 'POST' && pathname === '/api/validate') {
        const plan = await readJsonBody(req);
        const validation = validateFloorplan(plan);
        return sendJson(res, validation.valid ? 200 : 422, validation);
      }

      if (req.method === 'POST' && pathname === '/api/analyze') {
        const plan = await readJsonBody(req);
        const validation = validateFloorplan(plan);
        if (!validation.valid) {
          return sendJson(res, 422, { validation });
        }
        const analysis = analyzeFloorplan(plan);
        const mesh = buildExtrudedMesh(plan);
        const clearance = analyzeClearance(plan);
        return sendJson(res, 200, { validation, analysis, mesh, clearance });
      }

      if (req.method === 'POST' && pathname === '/api/suggest-layout') {
        const plan = await readJsonBody(req);
        const validation = validateFloorplan(plan);
        if (!validation.valid) {
          return sendJson(res, 422, { validation });
        }
        const { plan: suggestedPlan, furniture, clearance } = suggestLayout(plan);
        const analysis = analyzeFloorplan(suggestedPlan);
        const mesh = buildExtrudedMesh(suggestedPlan);
        return sendJson(res, 200, {
          plan: suggestedPlan,
          furniture,
          placedCount: furniture.length,
          validation,
          analysis,
          mesh,
          clearance,
        });
      }

      if (req.method === 'POST' && pathname === '/api/export.obj') {
        const plan = await readJsonBody(req);
        const validation = validateFloorplan(plan);
        if (!validation.valid) {
          return sendJson(res, 422, { validation });
        }
        const mesh = buildExtrudedMesh(plan);
        const objText = toObj(mesh, plan.name.replace(/\s+/g, '_'));
        res.writeHead(200, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Disposition': 'attachment; filename="apartment_extrusion.obj"',
          'Content-Length': Buffer.byteLength(objText),
        });
        return res.end(objText);
      }

      if (req.method === 'GET') {
        const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        const safePath = path.normalize(path.join(PUBLIC_DIR, rel));
        if (!safePath.startsWith(PUBLIC_DIR)) {
          res.writeHead(403);
          return res.end('Forbidden');
        }
        const ext = path.extname(safePath);
        const content = await fs.readFile(safePath);
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
          'Content-Length': content.length,
        });
        return res.end(content);
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        return sendJson(res, 404, { error: 'Resource not found' });
      }
      if (err instanceof SyntaxError) {
        return sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
      sendJson(res, 500, { error: err?.message ?? 'Internal server error' });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '127.0.0.1';
  const server = createServer();
  server.listen(port, host, () => {
    console.log(`apartment-floorplan-3d listening on http://${host}:${port}`);
  });
}
