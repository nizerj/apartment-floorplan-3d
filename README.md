# apartment-floorplan-3d

Parametric 2D apartment floor-plan representation, geometric analyzer, and 3D wall extrusion preview tool built on zero-dependency Node.js 22 and browser Canvas/SVG.

## Implemented Baseline (v0.1)

- **Floor-Plan JSON Schema & Validator** (`src/schema.js`): Validates units, ceiling height, room polygons, wall segments (start/end, thickness, height, exterior flags), doors, windows, and room furniture placements with structured error and warning diagnostics.
- **Exact 2D Geometry & Simple 3D Extrusion** (`src/geometry.js`):
  - Exact shoelace polygon area, signed winding check, perimeter, and centroid calculation.
  - Wall segment length, direction, thickness offset quads, and simple prism wall extrusion into vertex/face/edge buffers and Wavefront `.obj` text.
  - Room containment and bounding-box checks for furniture items.
- **Local HTTP Server & Interactive Chrome UI** (`src/server.js`, `public/`):
  - Zero-dependency `http` server serving fixtures, validation/analysis endpoints, and an interactive dual-pane UI (SVG 2D architectural plan + Canvas isometric 3D wireframe/solid preview with yaw/pitch/zoom controls and `.obj` download).
- **Synthetic Fixtures & Unit Tests** (`fixtures/`, `test/`):
  - Two-bedroom (`two_bedroom_apt.json`) and three-bedroom (`three_bedroom_apt.json`) synthetic apartment plans.
  - Unit tests using `node:test` and `node:assert/strict`.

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
