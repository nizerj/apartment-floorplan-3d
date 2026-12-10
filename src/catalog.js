/**
 * Real-scale architectural furniture and fixture catalog (dimensions in meters).
 */

export const FURNITURE_CATALOG = Object.freeze([
  // Sofas & Seating
  {
    id: 'sofa',
    name: 'Three-Seat Sofa',
    category: 'sofas',
    width: 2.2,
    depth: 0.92,
    height: 0.82,
    color: '#5c6b73',
  },
  {
    id: 'sofa_loveseat',
    name: 'Two-Seat Loveseat',
    category: 'sofas',
    width: 1.65,
    depth: 0.88,
    height: 0.82,
    color: '#6b705c',
  },
  {
    id: 'sectional_sofa',
    name: 'L-Shaped Sectional Sofa',
    category: 'sofas',
    width: 2.5,
    depth: 1.65,
    height: 0.82,
    color: '#4f5d66',
  },
  {
    id: 'armchair',
    name: 'Lounge Armchair',
    category: 'sofas',
    width: 0.85,
    depth: 0.85,
    height: 0.82,
    color: '#b5835a',
  },

  // Dining & Living Tables
  {
    id: 'dining_table',
    name: 'Six-Seat Dining Table',
    category: 'dining',
    width: 1.6,
    depth: 0.9,
    height: 0.76,
    color: '#7a4f2b',
  },
  {
    id: 'dining_round',
    name: 'Round Dining Table',
    category: 'dining',
    width: 1.15,
    depth: 1.15,
    height: 0.76,
    color: '#8f5e36',
  },
  {
    id: 'coffee_table',
    name: 'Coffee Table',
    category: 'dining',
    width: 1.1,
    depth: 0.65,
    height: 0.42,
    color: '#8d5b34',
  },

  // Beds
  {
    id: 'king_bed',
    name: 'King Bed',
    category: 'beds',
    width: 1.95,
    depth: 2.08,
    height: 1.0,
    color: '#3d4c5c',
  },
  {
    id: 'queen_bed',
    name: 'Queen Bed',
    category: 'beds',
    width: 1.62,
    depth: 2.05,
    height: 0.95,
    color: '#4a5568',
  },
  {
    id: 'single_bed',
    name: 'Single Bed',
    category: 'beds',
    width: 0.95,
    depth: 1.95,
    height: 0.9,
    color: '#5a6a7a',
  },

  // Desks & Study
  {
    id: 'desk',
    name: 'Standard Work Desk',
    category: 'desks',
    width: 1.45,
    depth: 0.7,
    height: 0.75,
    color: '#8a5d3b',
  },
  {
    id: 'desk_l',
    name: 'L-Shaped Corner Desk',
    category: 'desks',
    width: 1.65,
    depth: 1.35,
    height: 0.75,
    color: '#40342b',
  },
  {
    id: 'office_chair',
    name: 'Ergonomic Office Chair',
    category: 'desks',
    width: 0.62,
    depth: 0.62,
    height: 1.08,
    color: '#2b3036',
  },

  // Kitchen Counters & Storage
  {
    id: 'kitchen_counter',
    name: 'Straight Kitchen Counter',
    category: 'kitchen',
    width: 2.4,
    depth: 0.65,
    height: 0.9,
    color: '#d6d3cd',
  },
  {
    id: 'kitchen_island',
    name: 'Kitchen Island',
    category: 'kitchen',
    width: 1.4,
    depth: 0.8,
    height: 0.9,
    color: '#e5e0d8',
  },
  {
    id: 'pantry_cabinet',
    name: 'Tall Pantry Cabinet',
    category: 'kitchen',
    width: 0.8,
    depth: 0.6,
    height: 2.1,
    color: '#c4bdb3',
  },

  // Appliances
  {
    id: 'refrigerator',
    name: 'Double-Door Refrigerator',
    category: 'appliances',
    width: 0.75,
    depth: 0.74,
    height: 1.82,
    color: '#cfd4d9',
  },
  {
    id: 'range_stove',
    name: 'Four-Burner Range Stove',
    category: 'appliances',
    width: 0.6,
    depth: 0.62,
    height: 0.9,
    color: '#d8dce0',
  },
  {
    id: 'washer_dryer',
    name: 'Front-Load Washer Dryer',
    category: 'appliances',
    width: 0.6,
    depth: 0.62,
    height: 0.85,
    color: '#f0f2f4',
  },

  // Bathroom Fixtures
  {
    id: 'bathtub',
    name: 'Standard Alcove Bathtub',
    category: 'bathroom',
    width: 1.7,
    depth: 0.75,
    height: 0.55,
    color: '#f1f5f9',
  },
  {
    id: 'vanity_sink',
    name: 'Bathroom Vanity and Sink',
    category: 'bathroom',
    width: 0.9,
    depth: 0.5,
    height: 0.85,
    color: '#e2e8f0',
  },
  {
    id: 'toilet',
    name: 'Two-Piece Toilet',
    category: 'bathroom',
    width: 0.42,
    depth: 0.7,
    height: 0.78,
    color: '#f8fafc',
  },

  // Plants
  {
    id: 'fiddle_leaf_fig',
    name: 'Potted Fiddle-Leaf Fig',
    category: 'plants',
    width: 0.48,
    depth: 0.48,
    height: 1.35,
    color: '#3b7a4b',
  },
  {
    id: 'monstera_planter',
    name: 'Potted Monstera',
    category: 'plants',
    width: 0.58,
    depth: 0.58,
    height: 0.95,
    color: '#2d6a4f',
  },
]);

export const CATALOG_CATEGORIES = Object.freeze([
  ...new Set(FURNITURE_CATALOG.map((item) => item.category)),
]);

const CATALOG_MAP = new Map(FURNITURE_CATALOG.map((item) => [item.id, item]));

/**
 * Look up a catalog item by its id.
 * @param {string} id
 * @returns {object | null}
 */
export function getCatalogItem(id) {
  return CATALOG_MAP.get(id) ?? null;
}

/**
 * Return catalog items filtered by category, or all items when category is omitted.
 * @param {string} [category]
 * @returns {Array<object>}
 */
export function getCatalogByCategory(category) {
  if (!category) {
    return [...FURNITURE_CATALOG];
  }
  return FURNITURE_CATALOG.filter((item) => item.category === category);
}
