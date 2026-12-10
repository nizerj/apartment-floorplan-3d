/**
 * 2D clearance, collision, and doorway swing obstruction analysis.
 */

import { furnitureCorners } from './geometry.js';

export const MIN_WALKWAY_CLEARANCE_M = 0.65;

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1];
}

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1]];
}

function pointToSegmentDistance(p, a, b) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-18) {
    return Math.hypot(p[0] - a[0], p[1] - a[1]);
  }
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / lenSq));
  const projX = a[0] + t * abx;
  const projY = a[1] + t * aby;
  return Math.hypot(p[0] - projX, p[1] - projY);
}

/**
 * Compute axis-aligned bounding box from any 2D polygon or furniture item.
 * @param {object} item
 * @returns {{ minX: number, minY: number, maxX: number, maxY: number }}
 */
export function getFurnitureAabb(item) {
  const corners = furnitureCorners(item);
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

/**
 * Build an oriented bounding box (OBB) representation for a furniture item.
 * @param {object} item
 */
export function getFurnitureObb(item) {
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
    aabb: getFurnitureAabb(item),
  };
}

/**
 * Build an oriented bounding box (OBB) representation for a wall segment.
 * @param {object} wall
 */
export function getWallObb(wall) {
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
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const corners = [
    [x1 + nx * hd, y1 + ny * hd],
    [x2 + nx * hd, y2 + ny * hd],
    [x2 - nx * hd, y2 - ny * hd],
    [x1 - nx * hd, y1 - ny * hd],
  ];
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
  return {
    id: wall.id,
    center: [cx, cy],
    halfExtents: [hw, hd],
    axes: [
      [ux, uy],
      [nx, ny],
    ],
    corners,
    aabb: { minX, minY, maxX, maxY },
  };
}

/**
 * Check whether two AABBs overlap beyond tolerance.
 * @param {{ minX: number, minY: number, maxX: number, maxY: number }} a
 * @param {{ minX: number, minY: number, maxX: number, maxY: number }} b
 * @param {number} [eps=1e-6]
 * @returns {boolean}
 */
export function aabbsOverlap(a, b, eps = 1e-6) {
  return (
    a.minX < b.maxX - eps &&
    a.maxX > b.minX + eps &&
    a.minY < b.maxY - eps &&
    a.maxY > b.minY + eps
  );
}

/**
 * Separating Axis Theorem (SAT) overlap test for two 2D convex polygons.
 * @param {Array<[number, number]>} polyA
 * @param {Array<[number, number]>} polyB
 * @param {number} [eps=1e-6]
 * @returns {{ overlaps: boolean, penetrationDepth: number }}
 */
export function polygonsOverlap(polyA, polyB, eps = 1e-6) {
  let minPenetration = Infinity;
  const polys = [polyA, polyB];

  for (const poly of polys) {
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
        const p = dot(v, axis);
        if (p < minA) minA = p;
        if (p > maxA) maxA = p;
      }

      let minB = Infinity;
      let maxB = -Infinity;
      for (const v of polyB) {
        const p = dot(v, axis);
        if (p < minB) minB = p;
        if (p > maxB) maxB = p;
      }

      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
      if (overlap <= eps) {
        return { overlaps: false, penetrationDepth: 0 };
      }
      if (overlap < minPenetration) {
        minPenetration = overlap;
      }
    }
  }

  return {
    overlaps: true,
    penetrationDepth: Number.isFinite(minPenetration) ? minPenetration : 0,
  };
}

/**
 * SAT overlap test between two oriented bounding boxes (OBBs).
 * @param {ReturnType<typeof getFurnitureObb>} obbA
 * @param {ReturnType<typeof getFurnitureObb>} obbB
 * @param {number} [eps=1e-6]
 * @returns {{ overlaps: boolean, penetrationDepth: number }}
 */
export function obbsOverlap(obbA, obbB, eps = 1e-6) {
  const axes = [...obbA.axes, ...obbB.axes];
  const delta = sub(obbB.center, obbA.center);
  let minPenetration = Infinity;

  for (const axis of axes) {
    const dist = Math.abs(dot(delta, axis));
    const projA =
      obbA.halfExtents[0] * Math.abs(dot(obbA.axes[0], axis)) +
      obbA.halfExtents[1] * Math.abs(dot(obbA.axes[1], axis));
    const projB =
      obbB.halfExtents[0] * Math.abs(dot(obbB.axes[0], axis)) +
      obbB.halfExtents[1] * Math.abs(dot(obbB.axes[1], axis));
    const overlap = projA + projB - dist;
    if (overlap <= eps) {
      return { overlaps: false, penetrationDepth: 0 };
    }
    if (overlap < minPenetration) {
      minPenetration = overlap;
    }
  }

  return {
    overlaps: true,
    penetrationDepth: Number.isFinite(minPenetration) ? minPenetration : 0,
  };
}

/**
 * Exact minimum Euclidean distance between two 2D convex polygons (0 if overlapping).
 * @param {Array<[number, number]>} polyA
 * @param {Array<[number, number]>} polyB
 * @returns {number}
 */
export function polygonDistance(polyA, polyB) {
  if (polygonsOverlap(polyA, polyB, 1e-9).overlaps) {
    return 0;
  }
  let minDist = Infinity;
  for (let i = 0; i < polyA.length; i++) {
    const p = polyA[i];
    for (let j = 0; j < polyB.length; j++) {
      const q1 = polyB[j];
      const q2 = polyB[(j + 1) % polyB.length];
      const d = pointToSegmentDistance(p, q1, q2);
      if (d < minDist) minDist = d;
    }
  }
  for (let i = 0; i < polyB.length; i++) {
    const p = polyB[i];
    for (let j = 0; j < polyA.length; j++) {
      const q1 = polyA[j];
      const q2 = polyA[(j + 1) % polyA.length];
      const d = pointToSegmentDistance(p, q1, q2);
      if (d < minDist) minDist = d;
    }
  }
  return minDist;
}

/**
 * Detect pairwise AABB/OBB collisions among furniture items.
 * @param {Array<object>} furniture
 * @returns {Array<{ itemA: string, itemB: string, aabbOverlap: boolean, obbOverlap: boolean, penetrationDepth: number }>}
 */
export function detectFurnitureCollisions(furniture = []) {
  const obbs = furniture.map(getFurnitureObb);
  const collisions = [];

  for (let i = 0; i < obbs.length; i++) {
    for (let j = i + 1; j < obbs.length; j++) {
      const a = obbs[i];
      const b = obbs[j];
      if (!aabbsOverlap(a.aabb, b.aabb)) {
        continue;
      }
      const obbCheck = obbsOverlap(a, b);
      if (obbCheck.overlaps) {
        collisions.push({
          itemA: a.id,
          itemB: b.id,
          aabbOverlap: true,
          obbOverlap: true,
          penetrationDepth: Number(obbCheck.penetrationDepth.toFixed(4)),
        });
      }
    }
  }

  return collisions;
}

/**
 * Check wall collisions and minimum walkway passage clearance (default 0.65m).
 * Furniture placed within `flushTolerance` (default 0.20m) of a wall is treated as wall-flush rather than a narrow passage.
 * @param {object} plan
 * @param {{ minClearance?: number, flushTolerance?: number }} [options]
 */
export function checkWallClearances(plan, options = {}) {
  const minClearance = options.minClearance ?? MIN_WALKWAY_CLEARANCE_M;
  const flushTolerance = options.flushTolerance ?? 0.2;

  const furnitureObbs = (plan.furniture ?? []).map(getFurnitureObb);
  const wallObbs = (plan.walls ?? []).map(getWallObb);

  const wallCollisions = [];
  const narrowWalkways = [];

  for (const item of furnitureObbs) {
    for (const wall of wallObbs) {
      const overlap = obbsOverlap(item, wall);
      if (overlap.overlaps) {
        wallCollisions.push({
          furnitureId: item.id,
          wallId: wall.id,
          penetrationDepth: Number(overlap.penetrationDepth.toFixed(4)),
        });
        continue;
      }
      const dist = polygonDistance(item.corners, wall.corners);
      if (dist > flushTolerance && dist < minClearance) {
        narrowWalkways.push({
          kind: 'furniture_to_wall',
          a: item.id,
          b: wall.id,
          distance: Number(dist.toFixed(4)),
          required: minClearance,
        });
      }
    }
  }

  for (let i = 0; i < furnitureObbs.length; i++) {
    for (let j = i + 1; j < furnitureObbs.length; j++) {
      const a = furnitureObbs[i];
      const b = furnitureObbs[j];
      if (a.roomId && b.roomId && a.roomId !== b.roomId) {
        continue;
      }
      if (obbsOverlap(a, b).overlaps) {
        continue;
      }
      const dist = polygonDistance(a.corners, b.corners);
      if (dist > 0 && dist < minClearance) {
        narrowWalkways.push({
          kind: 'furniture_to_furniture',
          a: a.id,
          b: b.id,
          distance: Number(dist.toFixed(4)),
          required: minClearance,
        });
      }
    }
  }

  return {
    minClearance,
    wallCollisions,
    narrowWalkways,
  };
}

function buildSectorPolygon(hingePoint, radius, startAngle, deltaAngle, segments = 24) {
  const pts = [hingePoint];
  for (let i = 0; i <= segments; i++) {
    const theta = startAngle + (deltaAngle * i) / segments;
    pts.push([
      hingePoint[0] + radius * Math.cos(theta),
      hingePoint[1] + radius * Math.sin(theta),
    ]);
  }
  return pts;
}

/**
 * Compute door swing arc geometry (hinge point, sweep radius/angle, and 2D sector polygon).
 * @param {object} door
 * @param {object} wall
 */
export function computeDoorSwingArc(door, wall) {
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
      hingePoints: [],
      sectorPolygons: [],
      thresholdQuad,
    };
  }

  const radSweep = (swingAngleDeg * Math.PI) / 180;
  const buildLeaf = (leafHinge, closedDir, radius) => {
    const startAngle = Math.atan2(closedDir[1], closedDir[0]);
    const cross = closedDir[0] * swingNormal[1] - closedDir[1] * swingNormal[0];
    const sweepSign = cross >= 0 ? 1 : -1;
    const deltaAngle = sweepSign * radSweep;
    return {
      hingePoint: leafHinge,
      sectorPoly: buildSectorPolygon(leafHinge, radius, startAngle, deltaAngle),
    };
  };

  if (swingType === 'double' || hinge === 'center') {
    const r = door.width / 2;
    const leftLeaf = buildLeaf(pStart, [ux, uy], r);
    const rightLeaf = buildLeaf(pEnd, [-ux, -uy], r);
    return {
      doorId: door.id,
      wallId: wall.id,
      swing: swingType,
      hinge,
      swingAngle: swingAngleDeg,
      radius: r,
      hingePoints: [leftLeaf.hingePoint, rightLeaf.hingePoint],
      sectorPolygons: [leftLeaf.sectorPoly, rightLeaf.sectorPoly],
      thresholdQuad,
    };
  }

  const leafHinge = hinge === 'end' ? pEnd : pStart;
  const closedDir = hinge === 'end' ? [-ux, -uy] : [ux, uy];
  const leaf = buildLeaf(leafHinge, closedDir, door.width);

  return {
    doorId: door.id,
    wallId: wall.id,
    swing: swingType,
    hinge,
    swingAngle: swingAngleDeg,
    radius: door.width,
    hingePoints: [leaf.hingePoint],
    sectorPolygons: [leaf.sectorPoly],
    thresholdQuad,
  };
}

/**
 * Check whether any furniture obstructs doorway thresholds or swing arcs.
 * @param {object} plan
 */
export function checkDoorwayObstructions(plan) {
  const wallMap = new Map((plan.walls ?? []).map((w) => [w.id, w]));
  const furnitureObbs = (plan.furniture ?? []).map(getFurnitureObb);
  const doorSwings = [];
  const doorwayObstructions = [];

  for (const door of plan.doors ?? []) {
    const wall = wallMap.get(door.wallId);
    if (!wall) continue;
    const arc = computeDoorSwingArc(door, wall);
    const testPolys = [arc.thresholdQuad, ...arc.sectorPolygons];
    const obstructingIds = [];
    let minDist = Infinity;

    for (const item of furnitureObbs) {
      let itemObstructs = false;
      for (const poly of testPolys) {
        if (polygonsOverlap(poly, item.corners).overlaps) {
          itemObstructs = true;
          minDist = 0;
        } else {
          const d = polygonDistance(poly, item.corners);
          if (d < minDist) minDist = d;
        }
      }
      if (itemObstructs) {
        obstructingIds.push(item.id);
      }
    }

    const obstructed = obstructingIds.length > 0;
    const entry = {
      doorId: arc.doorId,
      wallId: arc.wallId,
      swing: arc.swing,
      hinge: arc.hinge,
      swingAngle: arc.swingAngle,
      radius: arc.radius,
      hingePoints: arc.hingePoints,
      obstructed,
      obstructingFurnitureIds: obstructingIds,
      minFurnitureDistance: Number.isFinite(minDist) ? Number(minDist.toFixed(4)) : null,
    };
    doorSwings.push(entry);
    if (obstructed) {
      doorwayObstructions.push(entry);
    }
  }

  return { doorSwings, doorwayObstructions };
}

/**
 * Run full clearance analysis: furniture collisions, wall/walkway checks, and doorway obstructions.
 * @param {object} plan
 * @param {{ minClearance?: number, flushTolerance?: number }} [options]
 */
export function analyzeClearance(plan, options = {}) {
  const furnitureCollisions = detectFurnitureCollisions(plan.furniture ?? []);
  const { minClearance, wallCollisions, narrowWalkways } = checkWallClearances(plan, options);
  const { doorSwings, doorwayObstructions } = checkDoorwayObstructions(plan);

  const passed =
    furnitureCollisions.length === 0 &&
    wallCollisions.length === 0 &&
    narrowWalkways.length === 0 &&
    doorwayObstructions.length === 0;

  return {
    minWalkwayClearance: minClearance,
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
