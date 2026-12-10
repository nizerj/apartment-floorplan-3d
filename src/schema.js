/**
 * 2D apartment floor-plan JSON schema validator.
 */

const VALID_UNITS = new Set(['m', 'cm', 'mm']);
const VALID_ROOM_TYPES = new Set([
  'living',
  'kitchen',
  'bedroom',
  'bathroom',
  'hallway',
  'dining',
  'study',
  'utility',
  'balcony',
  'entry',
]);
const VALID_SWINGS = new Set(['left', 'right', 'double', 'sliding']);

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPoint2D(pt) {
  return (
    Array.isArray(pt) &&
    pt.length === 2 &&
    isFiniteNumber(pt[0]) &&
    isFiniteNumber(pt[1])
  );
}

function pointsEqual(a, b, eps = 1e-6) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]) <= eps;
}

/**
 * Validate a floor-plan JSON object.
 * @param {unknown} plan
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validateFloorplan(plan) {
  const errors = [];
  const warnings = [];

  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    return { valid: false, errors: ['Floorplan root must be a JSON object.'], warnings };
  }

  if (typeof plan.name !== 'string' || plan.name.trim().length === 0) {
    errors.push('Field "name" must be a non-empty string.');
  }

  const units = plan.units ?? 'm';
  if (!VALID_UNITS.has(units)) {
    errors.push(`Field "units" must be one of ${[...VALID_UNITS].join(', ')}.`);
  }

  if (!isFiniteNumber(plan.ceilingHeight) || plan.ceilingHeight <= 0) {
    errors.push('Field "ceilingHeight" must be a positive number.');
  } else if (units === 'm' && (plan.ceilingHeight < 2.0 || plan.ceilingHeight > 6.0)) {
    warnings.push(`Unusual ceilingHeight (${plan.ceilingHeight} m) outside typical 2.0-6.0 m range.`);
  }

  const roomIds = new Set();
  if (!Array.isArray(plan.rooms) || plan.rooms.length === 0) {
    errors.push('Field "rooms" must be a non-empty array.');
  } else {
    plan.rooms.forEach((room, idx) => {
      const prefix = `rooms[${idx}]`;
      if (!room || typeof room !== 'object') {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      if (typeof room.id !== 'string' || room.id.trim().length === 0) {
        errors.push(`${prefix}.id must be a non-empty string.`);
      } else if (roomIds.has(room.id)) {
        errors.push(`Duplicate room id "${room.id}".`);
      } else {
        roomIds.add(room.id);
      }

      if (typeof room.label !== 'string' || room.label.trim().length === 0) {
        errors.push(`${prefix}.label must be a non-empty string.`);
      }
      if (typeof room.type !== 'string' || !VALID_ROOM_TYPES.has(room.type)) {
        warnings.push(`${prefix}.type "${room.type}" is non-standard.`);
      }

      if (!Array.isArray(room.polygon) || room.polygon.length < 3) {
        errors.push(`${prefix}.polygon must be an array of at least 3 [x, y] points.`);
      } else {
        room.polygon.forEach((pt, pIdx) => {
          if (!isPoint2D(pt)) {
            errors.push(`${prefix}.polygon[${pIdx}] must be a [x, y] numeric pair.`);
          }
        });
        if (room.polygon.length >= 3 && room.polygon.every(isPoint2D)) {
          for (let i = 0; i < room.polygon.length; i++) {
            const next = room.polygon[(i + 1) % room.polygon.length];
            if (pointsEqual(room.polygon[i], next)) {
              warnings.push(`${prefix}.polygon has consecutive duplicate vertex at index ${i}.`);
            }
          }
        }
      }
    });
  }

  const wallIds = new Set();
  if (!Array.isArray(plan.walls) || plan.walls.length === 0) {
    errors.push('Field "walls" must be a non-empty array.');
  } else {
    plan.walls.forEach((wall, idx) => {
      const prefix = `walls[${idx}]`;
      if (!wall || typeof wall !== 'object') {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      if (typeof wall.id !== 'string' || wall.id.trim().length === 0) {
        errors.push(`${prefix}.id must be a non-empty string.`);
      } else if (wallIds.has(wall.id)) {
        errors.push(`Duplicate wall id "${wall.id}".`);
      } else {
        wallIds.add(wall.id);
      }

      if (!isPoint2D(wall.start)) {
        errors.push(`${prefix}.start must be a [x, y] numeric pair.`);
      }
      if (!isPoint2D(wall.end)) {
        errors.push(`${prefix}.end must be a [x, y] numeric pair.`);
      }
      if (isPoint2D(wall.start) && isPoint2D(wall.end) && pointsEqual(wall.start, wall.end)) {
        errors.push(`${prefix} has zero length (start equals end).`);
      }
      if (!isFiniteNumber(wall.thickness) || wall.thickness <= 0) {
        errors.push(`${prefix}.thickness must be a positive number.`);
      }
      if (wall.height !== undefined && (!isFiniteNumber(wall.height) || wall.height <= 0)) {
        errors.push(`${prefix}.height must be a positive number when provided.`);
      }
      if (wall.exterior !== undefined && typeof wall.exterior !== 'boolean') {
        errors.push(`${prefix}.exterior must be a boolean when provided.`);
      }
    });
  }

  const doors = plan.doors ?? [];
  if (!Array.isArray(doors)) {
    errors.push('Field "doors" must be an array when provided.');
  } else {
    const doorIds = new Set();
    doors.forEach((door, idx) => {
      const prefix = `doors[${idx}]`;
      if (!door || typeof door !== 'object') {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      if (typeof door.id !== 'string' || door.id.trim().length === 0) {
        errors.push(`${prefix}.id must be a non-empty string.`);
      } else if (doorIds.has(door.id)) {
        errors.push(`Duplicate door id "${door.id}".`);
      } else {
        doorIds.add(door.id);
      }
      if (typeof door.wallId !== 'string' || !wallIds.has(door.wallId)) {
        errors.push(`${prefix}.wallId "${door.wallId}" does not reference a valid wall.`);
      }
      if (!isFiniteNumber(door.offset) || door.offset < 0 || door.offset > 1) {
        errors.push(`${prefix}.offset must be a normalized wall fraction in [0, 1].`);
      }
      if (!isFiniteNumber(door.width) || door.width <= 0) {
        errors.push(`${prefix}.width must be a positive number.`);
      }
      if (door.height !== undefined && (!isFiniteNumber(door.height) || door.height <= 0)) {
        errors.push(`${prefix}.height must be a positive number when provided.`);
      }
      if (door.swing !== undefined && !VALID_SWINGS.has(door.swing)) {
        errors.push(`${prefix}.swing must be one of ${[...VALID_SWINGS].join(', ')}.`);
      }
    });
  }

  const windows = plan.windows ?? [];
  if (!Array.isArray(windows)) {
    errors.push('Field "windows" must be an array when provided.');
  } else {
    const winIds = new Set();
    windows.forEach((win, idx) => {
      const prefix = `windows[${idx}]`;
      if (!win || typeof win !== 'object') {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      if (typeof win.id !== 'string' || win.id.trim().length === 0) {
        errors.push(`${prefix}.id must be a non-empty string.`);
      } else if (winIds.has(win.id)) {
        errors.push(`Duplicate window id "${win.id}".`);
      } else {
        winIds.add(win.id);
      }
      if (typeof win.wallId !== 'string' || !wallIds.has(win.wallId)) {
        errors.push(`${prefix}.wallId "${win.wallId}" does not reference a valid wall.`);
      }
      if (!isFiniteNumber(win.offset) || win.offset < 0 || win.offset > 1) {
        errors.push(`${prefix}.offset must be a normalized wall fraction in [0, 1].`);
      }
      if (!isFiniteNumber(win.width) || win.width <= 0) {
        errors.push(`${prefix}.width must be a positive number.`);
      }
      if (!isFiniteNumber(win.sillHeight) || win.sillHeight < 0) {
        errors.push(`${prefix}.sillHeight must be a non-negative number.`);
      }
      if (!isFiniteNumber(win.headHeight) || win.headHeight <= win.sillHeight) {
        errors.push(`${prefix}.headHeight must be greater than sillHeight.`);
      }
    });
  }

  const furniture = plan.furniture ?? [];
  if (!Array.isArray(furniture)) {
    errors.push('Field "furniture" must be an array when provided.');
  } else {
    const itemIds = new Set();
    furniture.forEach((item, idx) => {
      const prefix = `furniture[${idx}]`;
      if (!item || typeof item !== 'object') {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      if (typeof item.id !== 'string' || item.id.trim().length === 0) {
        errors.push(`${prefix}.id must be a non-empty string.`);
      } else if (itemIds.has(item.id)) {
        errors.push(`Duplicate furniture id "${item.id}".`);
      } else {
        itemIds.add(item.id);
      }
      if (typeof item.kind !== 'string' || item.kind.trim().length === 0) {
        errors.push(`${prefix}.kind must be a non-empty string.`);
      }
      if (item.roomId !== undefined && !roomIds.has(item.roomId)) {
        errors.push(`${prefix}.roomId "${item.roomId}" does not reference a valid room.`);
      }
      for (const field of ['x', 'y']) {
        if (!isFiniteNumber(item[field])) {
          errors.push(`${prefix}.${field} must be a finite number.`);
        }
      }
      for (const dim of ['width', 'depth', 'height']) {
        if (!isFiniteNumber(item[dim]) || item[dim] <= 0) {
          errors.push(`${prefix}.${dim} must be a positive number.`);
        }
      }
      if (item.rotationDeg !== undefined && !isFiniteNumber(item.rotationDeg)) {
        errors.push(`${prefix}.rotationDeg must be a finite number.`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
