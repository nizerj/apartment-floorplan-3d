# apartment-floorplan-3d

Parametric 2D apartment floor-plan representation, geometric analyzer, and 3D wall extrusion preview tool built on zero-dependency Node.js 22 and browser Canvas/SVG.

## Implemented

- **Floor-Plan JSON Schema & Validator** (`src/schema.js`): Validates units, ceiling height, room polygons, wall segments (start/end, thickness, height, exterior flags, paint colors), doors (with swing arc metadata), windows (with glazing metadata), and room furniture placements with structured error and warning diagnostics.
- **Exact 2D Geometry & Solid 3D Extrusion** (`src/geometry.js`):
  - Exact shoelace polygon area, signed winding check, perimeter, and centroid calculation.
  - Wall segment length, direction, thickness offset quads, solid-face 3D projection with wall height modes (`full`, `cutaway`, `low`), painter depth sort, day/night shading, and Wavefront `.obj` export.
  - Room containment and bounding-box checks for furniture items.
- **Furniture Catalog, Clearance Engine & Suggested Layout** (`src/catalog.js`, `src/clearance.js`, `src/layout.js`):
  - 24 real-scale furniture items across 8 architectural categories exposed via `GET /api/catalog`.
  - AABB/OBB collision detection, 0.65 m wall/walkway clearance checks, and doorway swing obstruction analysis.
  - Collision-free automatic furnishing (`POST /api/suggest-layout`) that places catalog items into every room while passing all clearance checks.
- **Local HTTP Server & Interactive Studio UI** (`src/server.js`, `public/`):
  - Zero-dependency `http` server serving fixtures, catalog, validation, analysis, suggested layout, and `.obj` export endpoints.
  - Interactive 2D/3D Canvas studio (`Orbit 3D`, `Top 2D`, `Isometric`) with day/night lighting, wall height modes, room focus, drag-and-drop furniture editing, and clearance overlays.
  - **Ruler Tool**: Click two floor points to measure distances in meters with dashed lines, midpoint labels, multiple measurements, and a Clear button.
  - **Wall Paint Mode**: 8-color architectural swatch palette plus custom color picker, click-to-paint individual walls, Paint All, and Reset.
  - **Persistence & Export**: Automatic `localStorage` persistence for furniture placements and wall paint colors per fixture, plus JSON Export/Import and `.OBJ` mesh export.
- **Synthetic Fixtures & Unit Tests** (`fixtures/`, `test/`):
  - Two-bedroom (`two_bedroom_apt.json`), three-bedroom (`three_bedroom_apt.json`), and 109 m² three-bedroom suite (`synthetic_109m2_3br.json` with balcony, suite bathroom, service area, and hallway) synthetic apartment plans.
  - Unit tests using `node:test` and `node:assert/strict` (`schema.test.js`, `geometry.test.js`, `server.test.js`, `catalog_clearance.test.js`, `m3_tools.test.js`).

## Running Locally

Start the local web server (default port `3000`, override with `PORT=8080`):

```bash
npm start
```

Open `http://127.0.0.1:3000` in Chrome.

Run the test suite:

```bash
npm test
```

## Remaining Work (8+ Hour C2 Roadmap)

1. **Watertight Corner-Mitered 3D Mesh Generator**: Replace simple rectangular wall prisms with mitered T/L/X wall junctions, manifold edge stitching, and boolean-subtracted door/window openings (sills, jambs, headers).
2. **Binary `.glb` / `.gltf` 2.0 Exporter**: Pack positions, normals, indices, PBR materials, and node hierarchy into valid glTF 2.0 binary `.glb` containers.
3. **Clearance & Walkability Graph Checker**: Construct a 2D clearance navigation graph across doorways and around furniture footprints to detect blocked circulation paths and ADA/code clearance violations.
4. **Simulated-Annealing Furniture Layout Optimizer**: Optimize furniture placement and orientation within room polygons against circulation clearance, daylight/window access, and functional grouping objectives.
5. **Dimensioned Vector PDF Blueprint Exporter**: Render scaled architectural 2D sheets with exterior/interior dimension chains, room area tags, door swings, and title blocks directly to vector PDF.

### Done When Benchmarks

- Exported `.glb` meshes pass `gltf-validator` with zero errors across 500 randomized valid floor plans.
- Watertight wall meshes verify zero open boundary edges or non-manifold vertices on closed apartments.
- Simulated-annealing furniture optimizer improves composite walkability/clearance score by at least +30% over random valid placements across benchmark apartments.
- Vector PDF blueprints pass `qpdf --check` and include accurate room area annotations and dimension lines.
