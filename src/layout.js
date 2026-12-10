/**
 * Automated collision-free furniture layout generator using the real-scale catalog
 * and clearance engine.
 */

import { getCatalogItem } from './catalog.js';
import { furnitureCorners, pointInPolygon, polygonArea } from './geometry.js';
import {
  analyzeClearance,
  getFurnitureObb,
  getWallObb,
  obbsOverlap,
  polygonDistance,
} from './clearance.js';

function getRoomBounds(polygon) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of polygon) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, depth: maxY - minY };
}

function getRoomCatalogPlan(room, area) {
  switch (room.type) {
    case 'living':
      return ['sofa', 'coffee_table', 'dining_table', 'armchair', 'fiddle_leaf_fig'];
    case 'dining':
      return ['dining_table', 'fiddle_leaf_fig'];
    case 'kitchen':
      return ['kitchen_counter', 'refrigerator', 'range_stove'];
    case 'bedroom':
      if (area >= 13.5) {
        return ['king_bed', 'desk', 'monstera_planter'];
      }
      if (area >= 10.5) {
        return ['queen_bed', 'desk', 'fiddle_leaf_fig'];
      }
      return ['single_bed', 'desk'];
    case 'study':
      return ['desk', 'office_chair', 'fiddle_leaf_fig'];
    case 'bathroom':
      return ['vanity_sink', 'toilet', 'bathtub'];
    case 'utility':
      return ['washer_dryer', 'pantry_cabinet'];
    case 'balcony':
      return ['armchair', 'monstera_planter', 'fiddle_leaf_fig'];
    case 'hallway':
    case 'entry':
      return ['fiddle_leaf_fig'];
    default:
      return ['armchair'];
  }
}

const CENTER_PREFERRED_KINDS = new Set(['dining_table', 'dining_round', 'coffee_table', 'kitchen_island']);

function round3(v) {
  return Math.round(v * 1000) / 1000;
}

function generateCandidatePoses(bounds, spec) {
  const poses = [];
  const wallInset = 0.16;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;

  for (const rotationDeg of [0, 90, 180, 270]) {
    const effW = rotationDeg % 180 === 0 ? spec.width : spec.depth;
    const effD = rotationDeg % 180 === 0 ? spec.depth : spec.width;
    const hw = effW / 2;
    const hd = effD / 2;

    const xMin = bounds.minX + wallInset + hw;
    const xMax = bounds.maxX - wallInset - hw;
    const yMin = bounds.minY + wallInset + hd;
    const yMax = bounds.maxY - wallInset - hd;

    if (xMin > xMax + 1e-4 || yMin > yMax + 1e-4) {
      continue;
    }

    const xs = new Set();
    const ys = new Set();
    xs.add(round3(xMin));
    xs.add(round3(xMax));
    xs.add(round3(Math.max(xMin, Math.min(xMax, cx))));
    ys.add(round3(yMin));
    ys.add(round3(yMax));
    ys.add(round3(Math.max(yMin, Math.min(yMax, cy))));

    const step = 0.35;
    for (let x = xMin; x <= xMax + 1e-6; x += step) {
      xs.add(round3(Math.min(x, xMax)));
    }
    for (let y = yMin; y <= yMax + 1e-6; y += step) {
      ys.add(round3(Math.min(y, yMax)));
    }

    for (const x of xs) {
      for (const y of ys) {
        const distCenter = Math.hypot(x - cx, y - cy);
        const edgeDist = Math.min(x - xMin, xMax - x, y - yMin, yMax - y);
        const score = CENTER_PREFERRED_KINDS.has(spec.id) ? distCenter : edgeDist;
        poses.push({ x, y, rotationDeg, score });
      }
    }
  }

  poses.sort((a, b) => a.score - b.score);
  return poses;
}

/**
 * Generate a collision-free suggested furniture layout for every room in a floorplan.
 * Reuses src/clearance.js so all placed items pass collision, wall, walkway, and doorway checks.
 * @param {object} plan
 * @returns {{ plan: object, furniture: Array<object>, clearance: object }}
 */
export function suggestLayout(plan) {
  const placed = [];
  const wallObbs = (plan.walls ?? []).map(getWallObb);
  const kindCounts = new Map();

  for (const room of plan.rooms ?? []) {
    const area = polygonArea(room.polygon);
    const bounds = getRoomBounds(room.polygon);
    const candidateKinds = getRoomCatalogPlan(room, area);

    for (const kind of candidateKinds) {
      const spec = getCatalogItem(kind);
      if (!spec) continue;

      const poses = generateCandidatePoses(bounds, spec);
      let chosen = null;

      for (const pose of poses) {
        const count = (kindCounts.get(kind) ?? 0) + 1;
        const candidate = {
          id: `sug_${kind}_${count}`,
          kind: spec.id,
          roomId: room.id,
          x: pose.x,
          y: pose.y,
          width: spec.width,
          depth: spec.depth,
          height: spec.height,
          rotationDeg: pose.rotationDeg,
          color: spec.color,
        };

        const corners = furnitureCorners(candidate);
        if (!corners.every((c) => pointInPolygon(c, room.polygon))) {
          continue;
        }

        // Fast pre-check against walls before running full clearance analysis
        const candObb = getFurnitureObb(candidate);
        let hitsWall = false;
        for (const wObb of wallObbs) {
          if (obbsOverlap(candObb, wObb).overlaps) {
            hitsWall = true;
            break;
          }
          const d = polygonDistance(candObb.corners, wObb.corners);
          if (d > 0.2 && d < 0.65) {
            hitsWall = true;
            break;
          }
        }
        if (hitsWall) continue;

        const trialPlan = {
          ...plan,
          furniture: [...placed, candidate],
        };
        const clearance = analyzeClearance(trialPlan);
        if (clearance.passed) {
          chosen = candidate;
          kindCounts.set(kind, count);
          break;
        }
      }

      if (chosen) {
        placed.push(chosen);
      }
    }
  }

  const nextPlan = {
    ...plan,
    furniture: placed,
  };
  const clearance = analyzeClearance(nextPlan);
  return {
    plan: nextPlan,
    furniture: placed,
    clearance,
  };
}
