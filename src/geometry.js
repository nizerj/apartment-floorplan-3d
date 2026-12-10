/**
 * Exact 2D polygon geometry (shoelace area/perimeter) and simple 3D wall extrusion builder.
 */

import { getCatalogItem } from './catalog.js';

/**
 * Compute signed polygon area via the shoelace formula.
 * Positive values indicate counter-clockwise winding in standard XY coordinates.
 * @param {Array<[number, number]>} polygon
 * @returns {number}
 */
export function signedPolygonArea(polygon) {
  if (!Array.isArray(polygon) || polygon.length < 3) {
    return 0;
  }
  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const [x1, y1] = polygon[i];
    const [x2, y2] = polygon[(i + 1) % polygon.length];
    sum += x1 * y2 - x2 * y1;
  }
  return 0.5 * sum;
}

/**
 * Compute exact unsigned polygon area via the shoelace formula.
 * @param {Array<[number, number]>} polygon
 * @returns {number}
 */
export function polygonArea(polygon) {
  return Math.abs(signedPolygonArea(polygon));
}

/**
 * Compute exact closed polygon perimeter.
 * @param {Array<[number, number]>} polygon
 * @returns {number}
 */
export function polygonPerimeter(polygon) {
  if (!Array.isArray(polygon) || polygon.length < 2) {
    return 0;
  }
  let total = 0;
  for (let i = 0; i < polygon.length; i++) {
    const [x1, y1] = polygon[i];
    const [x2, y2] = polygon[(i + 1) % polygon.length];
    total += Math.hypot(x2 - x1, y2 - y1);
  }
  return total;
}

/**
 * Compute polygon centroid (falls back to vertex average if degenerate).
 * @param {Array<[number, number]>} polygon
 * @returns {[number, number]}
 */
export function polygonCentroid(polygon) {
  if (!Array.isArray(polygon) || polygon.length === 0) {
    return [0, 0];
  }
  const area = signedPolygonArea(polygon);
  if (Math.abs(area) < 1e-9) {
    const sx = polygon.reduce((acc, p) => acc + p[0], 0);
    const sy = polygon.reduce((acc, p) => acc + p[1], 0);
    return [sx / polygon.length, sy / polygon.length];
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < polygon.length; i++) {
    const [x1, y1] = polygon[i];
    const [x2, y2] = polygon[(i + 1) % polygon.length];
    const cross = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  const factor = 1 / (6 * area);
  return [cx * factor, cy * factor];
}

/**
 * Ray-casting point-in-polygon check.
 * @param {[number, number]} point
 * @param {Array<[number, number]>} polygon
 * @returns {boolean}
 */
export function pointInPolygon(point, polygon) {
  const [px, py] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersects =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-18) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Compute 2D footprint rectangle corners for a furniture item.
 * @param {{ x: number, y: number, width: number, depth: number, rotationDeg?: number }} item
 * @returns {Array<[number, number]>}
 */
export function furnitureCorners(item) {
  const hw = item.width / 2;
  const hd = item.depth / 2;
  const rad = ((item.rotationDeg ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const local = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];
  return local.map(([lx, ly]) => [
    item.x + lx * cos - ly * sin,
    item.y + lx * sin + ly * cos,
  ]);
}

/**
 * Compute comprehensive 2D metrics for a floorplan.
 * @param {object} plan
 */
export function analyzeFloorplan(plan) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const updateBounds = ([x, y]) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  const rooms = (plan.rooms ?? []).map((room) => {
    room.polygon.forEach(updateBounds);
    const area = polygonArea(room.polygon);
    const perimeter = polygonPerimeter(room.polygon);
    const centroid = polygonCentroid(room.polygon);
    return {
      id: room.id,
      label: room.label,
      type: room.type,
      area: Number(area.toFixed(4)),
      perimeter: Number(perimeter.toFixed(4)),
      centroid: [Number(centroid[0].toFixed(4)), Number(centroid[1].toFixed(4))],
      winding: signedPolygonArea(room.polygon) >= 0 ? 'ccw' : 'cw',
    };
  });

  const wallMap = new Map();
  const walls = (plan.walls ?? []).map((wall) => {
    updateBounds(wall.start);
    updateBounds(wall.end);
    const dx = wall.end[0] - wall.start[0];
    const dy = wall.end[1] - wall.start[1];
    const length = Math.hypot(dx, dy);
    const summary = {
      id: wall.id,
      length: Number(length.toFixed(4)),
      thickness: wall.thickness,
      height: wall.height ?? plan.ceilingHeight,
      exterior: Boolean(wall.exterior),
    };
    wallMap.set(wall.id, wall);
    return summary;
  });

  const roomMap = new Map((plan.rooms ?? []).map((r) => [r.id, r]));
  const furnitureChecks = (plan.furniture ?? []).map((item) => {
    const corners = furnitureCorners(item);
    const room = item.roomId ? roomMap.get(item.roomId) : null;
    const insideRoom = room
      ? corners.every((c) => pointInPolygon(c, room.polygon))
      : null;
    return {
      id: item.id,
      kind: item.kind,
      roomId: item.roomId ?? null,
      footprintArea: Number((item.width * item.depth).toFixed(4)),
      insideAssignedRoom: insideRoom,
    };
  });

  const totalRoomArea = rooms.reduce((acc, r) => acc + r.area, 0);
  const totalWallLength = walls.reduce((acc, w) => acc + w.length, 0);
  const exteriorWallLength = walls
    .filter((w) => w.exterior)
    .reduce((acc, w) => acc + w.length, 0);

  if (!Number.isFinite(minX)) {
    minX = minY = maxX = maxY = 0;
  }

  return {
    name: plan.name,
    units: plan.units ?? 'm',
    ceilingHeight: plan.ceilingHeight,
    bounds: {
      minX: Number(minX.toFixed(4)),
      minY: Number(minY.toFixed(4)),
      maxX: Number(maxX.toFixed(4)),
      maxY: Number(maxY.toFixed(4)),
      width: Number((maxX - minX).toFixed(4)),
      depth: Number((maxY - minY).toFixed(4)),
    },
    totals: {
      roomCount: rooms.length,
      wallCount: walls.length,
      doorCount: (plan.doors ?? []).length,
      windowCount: (plan.windows ?? []).length,
      furnitureCount: (plan.furniture ?? []).length,
      totalRoomArea: Number(totalRoomArea.toFixed(4)),
      totalWallLength: Number(totalWallLength.toFixed(4)),
      exteriorWallLength: Number(exteriorWallLength.toFixed(4)),
    },
    rooms,
    walls,
    furnitureChecks,
  };
}

function appendBox(vertices, faces, edges, baseQuad, z0, z1, group) {
  const baseIndex = vertices.length;
  for (const [x, y] of baseQuad) {
    vertices.push([Number(x.toFixed(5)), Number(y.toFixed(5)), Number(z0.toFixed(5))]);
  }
  for (const [x, y] of baseQuad) {
    vertices.push([Number(x.toFixed(5)), Number(y.toFixed(5)), Number(z1.toFixed(5))]);
  }
  // 0..3 bottom, 4..7 top
  faces.push({ indices: [baseIndex + 0, baseIndex + 3, baseIndex + 2, baseIndex + 1], group });
  faces.push({ indices: [baseIndex + 4, baseIndex + 5, baseIndex + 6, baseIndex + 7], group });
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    faces.push({
      indices: [baseIndex + i, baseIndex + next, baseIndex + 4 + next, baseIndex + 4 + i],
      group,
    });
    edges.push([baseIndex + i, baseIndex + next]);
    edges.push([baseIndex + 4 + i, baseIndex + 4 + next]);
    edges.push([baseIndex + i, baseIndex + 4 + i]);
  }
}

/**
 * Build simple 3D prism extrusion geometry for walls, floor slabs, and furniture boxes.
 * Note: Baseline v0 extrudes each wall segment as an independent prism and places opening markers.
 * @param {object} plan
 * @returns {{ vertices: Array<[number, number, number]>, faces: Array<{indices: number[], group: string}>, edges: Array<[number, number]>, openings: Array<object> }}
 */
export function buildExtrudedMesh(plan) {
  const vertices = [];
  const faces = [];
  const edges = [];
  const openings = [];

  const wallMap = new Map();
  for (const wall of plan.walls ?? []) {
    wallMap.set(wall.id, wall);
    const [x1, y1] = wall.start;
    const [x2, y2] = wall.end;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) continue;
    const nx = (-dy / len) * (wall.thickness / 2);
    const ny = (dx / len) * (wall.thickness / 2);
    const quad = [
      [x1 + nx, y1 + ny],
      [x2 + nx, y2 + ny],
      [x2 - nx, y2 - ny],
      [x1 - nx, y1 - ny],
    ];
    const h = wall.height ?? plan.ceilingHeight;
    appendBox(vertices, faces, edges, quad, 0, h, wall.exterior ? 'wall_exterior' : 'wall_interior');
  }

  for (const door of plan.doors ?? []) {
    const wall = wallMap.get(door.wallId);
    if (!wall) continue;
    const cx = wall.start[0] + (wall.end[0] - wall.start[0]) * door.offset;
    const cy = wall.start[1] + (wall.end[1] - wall.start[1]) * door.offset;
    const dx = wall.end[0] - wall.start[0];
    const dy = wall.end[1] - wall.start[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy * (wall.thickness * 0.6);
    const ny = ux * (wall.thickness * 0.6);
    const hw = door.width / 2;
    const quad = [
      [cx - ux * hw + nx, cy - uy * hw + ny],
      [cx + ux * hw + nx, cy + uy * hw + ny],
      [cx + ux * hw - nx, cy + uy * hw - ny],
      [cx - ux * hw - nx, cy - uy * hw - ny],
    ];
    const dh = door.height ?? Math.min(2.1, plan.ceilingHeight);
    openings.push({ kind: 'door', id: door.id, quad, z0: 0, z1: dh });
  }

  for (const win of plan.windows ?? []) {
    const wall = wallMap.get(win.wallId);
    if (!wall) continue;
    const cx = wall.start[0] + (wall.end[0] - wall.start[0]) * win.offset;
    const cy = wall.start[1] + (wall.end[1] - wall.start[1]) * win.offset;
    const dx = wall.end[0] - wall.start[0];
    const dy = wall.end[1] - wall.start[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy * (wall.thickness * 0.6);
    const ny = ux * (wall.thickness * 0.6);
    const hw = win.width / 2;
    const quad = [
      [cx - ux * hw + nx, cy - uy * hw + ny],
      [cx + ux * hw + nx, cy + uy * hw + ny],
      [cx + ux * hw - nx, cy + uy * hw - ny],
      [cx - ux * hw - nx, cy - uy * hw - ny],
    ];
    openings.push({ kind: 'window', id: win.id, quad, z0: win.sillHeight, z1: win.headHeight });
  }

  for (const item of plan.furniture ?? []) {
    const quad = furnitureCorners(item);
    appendBox(vertices, faces, edges, quad, 0, item.height, 'furniture');
  }

  return { vertices, faces, edges, openings };
}

/**
 * Serialize extruded mesh into Wavefront OBJ text.
 * @param {{ vertices: Array<[number, number, number]>, faces: Array<{indices: number[], group: string}> }} mesh
 * @param {string} [objectName]
 * @returns {string}
 */
export function toObj(mesh, objectName = 'apartment') {
  const lines = [`# apartment-floorplan-3d baseline OBJ export`, `o ${objectName}`];
  for (const [x, y, z] of mesh.vertices) {
    // Map architectural Z-up to Y-up for standard OBJ viewers: (x, z, -y)
    lines.push(`v ${x} ${z} ${-y}`);
  }
  let currentGroup = '';
  for (const face of mesh.faces) {
    if (face.group !== currentGroup) {
      currentGroup = face.group;
      lines.push(`g ${currentGroup}`);
    }
    const oneBased = face.indices.map((idx) => idx + 1).join(' ');
    lines.push(`f ${oneBased}`);
  }
  return lines.join('\n') + '\n';
}

export const WALL_HEIGHT_MODES = Object.freeze(['full', 'cutaway', 'low']);

export const LIGHTING_PRESETS = Object.freeze({
  day: Object.freeze({
    mode: 'day',
    ambient: 0.44,
    diffuse: 0.56,
    direction: [0.45, -0.55, 0.7],
    tint: [1.0, 0.98, 0.94],
  }),
  night: Object.freeze({
    mode: 'night',
    ambient: 0.24,
    diffuse: 0.36,
    direction: [-0.35, 0.45, 0.82],
    tint: [0.72, 0.82, 1.0],
  }),
});

const DEFAULT_ROOM_FLOOR_COLORS = {
  living: '#475569',
  kitchen: '#57534e',
  bedroom: '#4338ca',
  bathroom: '#0f766e',
  hallway: '#334155',
  dining: '#4c1d95',
  study: '#1e3a8a',
  utility: '#3f3f46',
  balcony: '#365314',
  entry: '#334155',
};

/**
 * Resolve effective wall height for a wall height display mode ('full', 'cutaway', 'low').
 * @param {{ height?: number }} wall
 * @param {number} ceilingHeight
 * @param {'full' | 'cutaway' | 'low'} [mode='full']
 * @returns {number}
 */
export function resolveWallHeight(wall, ceilingHeight, mode = 'full') {
  if (!WALL_HEIGHT_MODES.includes(mode)) {
    throw new RangeError(`Invalid wall height mode "${mode}". Expected one of: ${WALL_HEIGHT_MODES.join(', ')}.`);
  }
  const baseHeight = wall?.height ?? ceilingHeight;
  if (mode === 'cutaway') {
    return Number((baseHeight * 0.5).toFixed(4));
  }
  if (mode === 'low') {
    return Number(Math.min(baseHeight * 0.15, 0.45).toFixed(4));
  }
  return Number(baseHeight.toFixed(4));
}

function normalizeVec3([x, y, z]) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function computeQuadNormal(verts) {
  const [a, b, c] = verts;
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return normalizeVec3([
    ab[1] * ac[2] - ab[2] * ac[1],
    ab[2] * ac[0] - ab[0] * ac[2],
    ab[0] * ac[1] - ab[1] * ac[0],
  ]);
}

function computeFaceCentroid(verts) {
  const n = verts.length || 1;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const [x, y, z] of verts) {
    sx += x;
    sy += y;
    sz += z;
  }
  return [sx / n, sy / n, sz / n];
}

function ensureCcw2D(poly) {
  return signedPolygonArea(poly) >= 0 ? poly : [...poly].reverse();
}

function pointInTriangle2D(p, a, b, c) {
  const cross = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
  const d1 = cross(a, b, p);
  const d2 = cross(b, c, p);
  const d3 = cross(c, a, p);
  const hasNeg = d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9;
  const hasPos = d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9;
  return !(hasNeg && hasPos);
}

function triangulatePolygon2D(polygon) {
  const ccw = ensureCcw2D(polygon);
  if (ccw.length === 4) {
    return [ccw];
  }
  if (ccw.length === 3) {
    return [ccw];
  }
  const remaining = ccw.map((pt) => [...pt]);
  const pieces = [];
  let guard = 0;
  while (remaining.length > 3 && guard < remaining.length * 4) {
    guard++;
    let clipped = false;
    for (let i = 0; i < remaining.length; i++) {
      const prev = remaining[(i - 1 + remaining.length) % remaining.length];
      const curr = remaining[i];
      const next = remaining[(i + 1) % remaining.length];
      const cross = (curr[0] - prev[0]) * (next[1] - prev[1]) - (curr[1] - prev[1]) * (next[0] - prev[0]);
      if (cross <= 1e-9) continue;
      let containsOther = false;
      for (let j = 0; j < remaining.length; j++) {
        if (j === i || j === (i - 1 + remaining.length) % remaining.length || j === (i + 1) % remaining.length) {
          continue;
        }
        if (pointInTriangle2D(remaining[j], prev, curr, next)) {
          containsOther = true;
          break;
        }
      }
      if (!containsOther) {
        pieces.push([prev, curr, next]);
        remaining.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) break;
  }
  if (remaining.length >= 3) {
    pieces.push(remaining.slice(0, 3));
  }
  return pieces;
}

function appendSolidBoxFaces(faces, baseQuad, z0, z1, options) {
  const ccw = ensureCcw2D(baseQuad);
  const bottom = ccw.map(([x, y]) => [x, y, z0]);
  const top = ccw.map(([x, y]) => [x, y, z1]);
  const { idPrefix, group, color, topColor, bottomColor, sideColors, opacity = 1 } = options;

  const pushFace = (suffix, vertices, faceColor, faceOpacity = opacity) => {
    const normal = computeQuadNormal(vertices);
    faces.push({
      id: `${idPrefix}_${suffix}`,
      group,
      vertices,
      normal,
      centroid: computeFaceCentroid(vertices),
      color: faceColor,
      opacity: faceOpacity,
    });
  };

  pushFace('bottom', [bottom[0], bottom[3], bottom[2], bottom[1]], bottomColor ?? color);
  pushFace('top', [top[0], top[1], top[2], top[3]], topColor ?? color);

  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    const sideColor = sideColors?.[i] ?? color;
    pushFace(`side_${i}`, [bottom[i], bottom[next], top[next], top[i]], sideColor);
  }
}

function resolveWallColors(wall) {
  const defaultInterior = wall.exterior ? '#cbd5e1' : '#e2e8f0';
  const defaultExterior = wall.exterior ? '#94a3b8' : '#e2e8f0';
  if (typeof wall.paintColor === 'string') {
    return {
      interior: wall.interiorColor ?? wall.paintColor,
      exterior: wall.exteriorColor ?? wall.paintColor,
      cap: wall.paintColor,
    };
  }
  if (wall.paintColor && typeof wall.paintColor === 'object') {
    const interior = wall.interiorColor ?? wall.paintColor.interior ?? defaultInterior;
    const exterior = wall.exteriorColor ?? wall.paintColor.exterior ?? defaultExterior;
    return { interior, exterior, cap: interior };
  }
  return {
    interior: wall.interiorColor ?? defaultInterior,
    exterior: wall.exteriorColor ?? defaultExterior,
    cap: wall.interiorColor ?? defaultInterior,
  };
}

/**
 * Build 3D solid faces (roof, floor, walls, doors, windows, furniture) with unit surface normals.
 * @param {object} plan
 * @param {{ wallHeightMode?: 'full' | 'cutaway' | 'low', includeRoof?: boolean, includeOpenings?: boolean }} [options]
 */
export function buildSolidFaces(plan, options = {}) {
  const wallHeightMode = options.wallHeightMode ?? 'full';
  if (!WALL_HEIGHT_MODES.includes(wallHeightMode)) {
    throw new RangeError(`Invalid wall height mode "${wallHeightMode}". Expected one of: ${WALL_HEIGHT_MODES.join(', ')}.`);
  }
  const includeRoof = options.includeRoof ?? wallHeightMode === 'full';
  const includeOpenings = options.includeOpenings ?? true;

  const faces = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const trackXY = ([x, y]) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const room of plan.rooms ?? []) {
    room.polygon.forEach(trackXY);
    const floorColor = room.floorColor ?? DEFAULT_ROOM_FLOOR_COLORS[room.type] ?? '#334155';
    const pieces = triangulatePolygon2D(room.polygon);
    pieces.forEach((poly2d, idx) => {
      const floorVerts = poly2d.map(([x, y]) => [x, y, 0]);
      faces.push({
        id: `floor_${room.id}_${idx}`,
        group: 'floor',
        roomId: room.id,
        vertices: floorVerts,
        normal: [0, 0, 1],
        centroid: computeFaceCentroid(floorVerts),
        color: floorColor,
        opacity: 1,
      });

      if (includeRoof) {
        const roofVerts = poly2d.map(([x, y]) => [x, y, plan.ceilingHeight]);
        faces.push({
          id: `roof_${room.id}_${idx}`,
          group: 'roof',
          roomId: room.id,
          vertices: roofVerts,
          normal: [0, 0, 1],
          centroid: computeFaceCentroid(roofVerts),
          color: '#cbd5e1',
          opacity: 0.9,
        });
      }
    });
  }

  const wallMap = new Map();
  for (const wall of plan.walls ?? []) {
    wallMap.set(wall.id, wall);
    trackXY(wall.start);
    trackXY(wall.end);
    const [x1, y1] = wall.start;
    const [x2, y2] = wall.end;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) continue;
    const nx = (-dy / len) * (wall.thickness / 2);
    const ny = (dx / len) * (wall.thickness / 2);
    // Ordered CCW in XY: start-right -> end-right -> end-left -> start-left
    const quad = [
      [x1 - nx, y1 - ny],
      [x2 - nx, y2 - ny],
      [x2 + nx, y2 + ny],
      [x1 + nx, y1 + ny],
    ];
    const h = resolveWallHeight(wall, plan.ceilingHeight, wallHeightMode);
    const colors = resolveWallColors(wall);
    appendSolidBoxFaces(faces, quad, 0, h, {
      idPrefix: `wall_${wall.id}`,
      group: wall.exterior ? 'wall_exterior' : 'wall_interior',
      color: colors.interior,
      topColor: colors.cap,
      sideColors: [colors.exterior, colors.cap, colors.interior, colors.cap],
      opacity: 1,
    });
  }

  if (includeOpenings) {
    for (const win of plan.windows ?? []) {
      const wall = wallMap.get(win.wallId);
      if (!wall) continue;
      const wallH = resolveWallHeight(wall, plan.ceilingHeight, wallHeightMode);
      const z0 = win.sillHeight;
      const z1 = Math.min(win.headHeight, wallH);
      if (z1 <= z0) continue;

      const dx = wall.end[0] - wall.start[0];
      const dy = wall.end[1] - wall.start[1];
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy * Math.min(0.03, wall.thickness * 0.25);
      const ny = ux * Math.min(0.03, wall.thickness * 0.25);
      const cx = wall.start[0] + dx * win.offset;
      const cy = wall.start[1] + dy * win.offset;
      const hw = win.width / 2;
      const quad = [
        [cx - ux * hw - nx, cy - uy * hw - ny],
        [cx + ux * hw - nx, cy + uy * hw - ny],
        [cx + ux * hw + nx, cy + uy * hw + ny],
        [cx - ux * hw + nx, cy - uy * hw + ny],
      ];
      const glazingObj = typeof win.glazing === 'object' && win.glazing ? win.glazing : null;
      const glassColor = glazingObj?.tint ?? '#7dd3fc';
      const glassOpacity = glazingObj?.opacity ?? 0.38;

      appendSolidBoxFaces(faces, quad, z0, z1, {
        idPrefix: `window_${win.id}`,
        group: 'window_glazing',
        color: glassColor,
        opacity: glassOpacity,
      });
    }

    for (const door of plan.doors ?? []) {
      const wall = wallMap.get(door.wallId);
      if (!wall) continue;
      const wallH = resolveWallHeight(wall, plan.ceilingHeight, wallHeightMode);
      const z1 = Math.min(door.height ?? Math.min(2.1, plan.ceilingHeight), wallH);
      if (z1 <= 0) continue;

      const dx = wall.end[0] - wall.start[0];
      const dy = wall.end[1] - wall.start[1];
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy * Math.min(0.03, wall.thickness * 0.25);
      const ny = ux * Math.min(0.03, wall.thickness * 0.25);
      const cx = wall.start[0] + dx * door.offset;
      const cy = wall.start[1] + dy * door.offset;
      const hw = door.width / 2;
      const quad = [
        [cx - ux * hw - nx, cy - uy * hw - ny],
        [cx + ux * hw - nx, cy + uy * hw - ny],
        [cx + ux * hw + nx, cy + uy * hw + ny],
        [cx - ux * hw + nx, cy - uy * hw + ny],
      ];

      appendSolidBoxFaces(faces, quad, 0, z1, {
        idPrefix: `door_${door.id}`,
        group: 'door',
        color: '#d97706',
        opacity: 0.9,
      });
    }
  }

  for (const item of plan.furniture ?? []) {
    const quad = furnitureCorners(item);
    quad.forEach(trackXY);
    const catalogSpec = getCatalogItem(item.kind);
    const color = item.color ?? catalogSpec?.color ?? '#64748b';
    appendSolidBoxFaces(faces, quad, 0, item.height, {
      idPrefix: `furniture_${item.id}`,
      group: 'furniture',
      color,
      opacity: 1,
    });
  }

  if (!Number.isFinite(minX)) {
    minX = minY = maxX = maxY = 0;
  }

  return {
    wallHeightMode,
    includeRoof,
    ceilingHeight: plan.ceilingHeight,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      depth: maxY - minY,
    },
    faces,
  };
}

function parseHexColor(hex) {
  if (typeof hex !== 'string' || !hex.startsWith('#')) {
    return [148, 163, 184];
  }
  const clean = hex.slice(1);
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [148, 163, 184];
}

function toHexColor(r, g, b) {
  const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${clampByte(r)}${clampByte(g)}${clampByte(b)}`;
}

/**
 * Apply directional + ambient day/night lighting shading to a base hex color given a unit normal.
 * @param {string} hexColor
 * @param {[number, number, number]} normal
 * @param {'day' | 'night' | object} [lighting='day']
 * @returns {{ shadedColor: string, intensity: number }}
 */
export function shadeFaceColor(hexColor, normal, lighting = 'day') {
  const preset =
    typeof lighting === 'string'
      ? (LIGHTING_PRESETS[lighting] ?? LIGHTING_PRESETS.day)
      : { ...LIGHTING_PRESETS.day, ...lighting };
  const dir = normalizeVec3(preset.direction);
  const nDotL = Math.max(0, normal[0] * dir[0] + normal[1] * dir[1] + normal[2] * dir[2]);
  const intensity = preset.ambient + preset.diffuse * nDotL;
  const [r, g, b] = parseHexColor(hexColor);
  const tint = preset.tint ?? [1, 1, 1];
  const shadedColor = toHexColor(r * intensity * tint[0], g * intensity * tint[1], b * intensity * tint[2]);
  return {
    shadedColor,
    intensity: Number(intensity.toFixed(4)),
  };
}

/**
 * Project solid 3D faces to 2D canvas coordinates with painter's-algorithm depth sorting and day/night shading.
 * @param {object} planOrScene
 * @param {{
 *   yawDeg?: number,
 *   pitchDeg?: number,
 *   scale?: number,
 *   viewportWidth?: number,
 *   viewportHeight?: number,
 *   wallHeightMode?: 'full' | 'cutaway' | 'low',
 *   includeRoof?: boolean,
 *   includeOpenings?: boolean,
 *   lighting?: 'day' | 'night' | object,
 *   backfaceCull?: boolean
 * }} [options]
 */
export function projectSolidFaces(planOrScene, options = {}) {
  const scene = Array.isArray(planOrScene?.faces)
    ? planOrScene
    : buildSolidFaces(planOrScene, {
        wallHeightMode: options.wallHeightMode ?? 'full',
        includeRoof: options.includeRoof,
        includeOpenings: options.includeOpenings,
      });

  const yaw = ((options.yawDeg ?? 35) * Math.PI) / 180;
  const pitch = ((options.pitchDeg ?? 32) * Math.PI) / 180;
  const scale = options.scale ?? 38;
  const width = options.viewportWidth ?? 640;
  const height = options.viewportHeight ?? 440;
  const lighting = options.lighting ?? 'day';
  const backfaceCull = options.backfaceCull ?? false;

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const cx = scene.bounds.minX + scene.bounds.width / 2;
  const cy = scene.bounds.minY + scene.bounds.depth / 2;
  const cz = (scene.ceilingHeight ?? 2.75) / 2;

  // Unit vector pointing from scene toward camera in world space
  const viewDir = [sinY * cosP, cosY * cosP, sinP];

  const projectPoint = ([vx, vy, vz]) => {
    const x = vx - cx;
    const y = vy - cy;
    const z = vz - cz;
    const rx = x * cosY - y * sinY;
    const ry = x * sinY + y * cosY;
    const rz = z * cosP - ry * sinP;
    const depth = z * sinP + ry * cosP;
    return [
      Number((width / 2 + rx * scale).toFixed(2)),
      Number((height / 2 - rz * scale).toFixed(2)),
      Number(depth.toFixed(5)),
    ];
  };

  const projectedFaces = [];
  for (const face of scene.faces) {
    const facingDot =
      face.normal[0] * viewDir[0] +
      face.normal[1] * viewDir[1] +
      face.normal[2] * viewDir[2];
    const facingCamera = facingDot > 0;
    if (backfaceCull && !facingCamera && face.group !== 'floor') {
      continue;
    }
    const projectedPoints = face.vertices.map(projectPoint);
    const avgDepth =
      projectedPoints.reduce((acc, p) => acc + p[2], 0) / (projectedPoints.length || 1);
    const { shadedColor, intensity } = shadeFaceColor(face.color, face.normal, lighting);

    projectedFaces.push({
      id: face.id,
      group: face.group,
      projectedPoints,
      depth: Number(avgDepth.toFixed(5)),
      normal: face.normal,
      facingCamera,
      color: face.color,
      shadedColor,
      intensity,
      opacity: face.opacity,
    });
  }

  // Painter's algorithm: farthest (smallest depth) first, closest (largest depth) last
  projectedFaces.sort((a, b) => a.depth - b.depth);

  return {
    wallHeightMode: scene.wallHeightMode,
    lighting: typeof lighting === 'string' ? lighting : (lighting.mode ?? 'custom'),
    faces: projectedFaces,
  };
}
