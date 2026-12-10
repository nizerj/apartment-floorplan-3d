/**
 * Exact 2D polygon geometry (shoelace area/perimeter) and simple 3D wall extrusion builder.
 */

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
