import {
  Theme,
  FurnitureType,
  FurnitureVariant,
  RoomType,
  Furniture,
  FURNITURE_SIZES,
} from '@/types/floorplan';

const GRID_SIZE = 20;

/* ---------- Variant catalog ---------- */

export interface VariantOption {
  id: FurnitureVariant;
  label: string;
  // Multiplier on FURNITURE_SIZES (footprint).
  scale: { w: number; h: number };
}

export const FURNITURE_VARIANTS: Partial<Record<FurnitureType, VariantOption[]>> = {
  bed: [
    { id: 'modern', label: 'Modern Bed', scale: { w: 1.0, h: 1.0 } },
    { id: 'classic', label: 'Classic Bed', scale: { w: 1.05, h: 1.05 } },
    { id: 'luxury', label: 'Luxury Bed', scale: { w: 1.25, h: 1.15 } },
  ],
  sofa: [
    { id: '2-seat', label: '2-Seat Sofa', scale: { w: 0.75, h: 1.0 } },
    { id: '3-seat', label: '3-Seat Sofa', scale: { w: 1.0, h: 1.0 } },
    { id: 'l-shape', label: 'L-Shape Sofa', scale: { w: 1.2, h: 1.6 } },
    { id: 'classic', label: 'Classic Sofa', scale: { w: 1.05, h: 1.1 } },
  ],
  'dining-table': [
    { id: 'dining', label: 'Dining Table', scale: { w: 1.2, h: 1.0 } },
    { id: 'round', label: 'Round Table', scale: { w: 1.0, h: 1.0 } },
    { id: 'coffee', label: 'Coffee Table', scale: { w: 0.8, h: 0.7 } },
  ],
  'coffee-table': [
    { id: 'coffee', label: 'Coffee Table', scale: { w: 1.0, h: 1.0 } },
    { id: 'round', label: 'Round Coffee', scale: { w: 0.9, h: 0.9 } },
  ],
  stove: [
    { id: 'modern', label: 'Modern Stove', scale: { w: 1.0, h: 1.0 } },
    { id: 'classic', label: 'Classic Range', scale: { w: 1.1, h: 1.05 } },
    { id: 'luxury', label: 'Pro Range', scale: { w: 1.25, h: 1.15 } },
  ],
  fridge: [
    { id: 'modern', label: 'Modern Fridge', scale: { w: 1.0, h: 1.0 } },
    { id: 'classic', label: 'Top-Freezer', scale: { w: 1.0, h: 1.0 } },
    { id: 'luxury', label: 'French Door', scale: { w: 1.3, h: 1.05 } },
  ],
  toilet: [
    { id: 'modern', label: 'Modern WC', scale: { w: 1.0, h: 1.0 } },
    { id: 'classic', label: 'Classic WC', scale: { w: 1.05, h: 1.05 } },
    { id: 'luxury', label: 'Luxury WC', scale: { w: 1.1, h: 1.1 } },
  ],
  sink: [
    { id: 'modern', label: 'Modern Sink', scale: { w: 1.0, h: 1.0 } },
    { id: 'classic', label: 'Pedestal', scale: { w: 1.0, h: 1.0 } },
    { id: 'luxury', label: 'Vanity', scale: { w: 1.3, h: 1.1 } },
  ],
  shower: [
    { id: 'modern', label: 'Walk-in', scale: { w: 1.0, h: 1.0 } },
    { id: 'classic', label: 'Tub Shower', scale: { w: 1.1, h: 1.0 } },
    { id: 'luxury', label: 'Rain Shower', scale: { w: 1.2, h: 1.2 } },
  ],
};

export function getDefaultVariant(type: FurnitureType): FurnitureVariant {
  const opts = FURNITURE_VARIANTS[type];
  return opts && opts.length ? opts[0].id : 'default';
}

export function getVariantOption(type: FurnitureType, variant?: FurnitureVariant): VariantOption | null {
  const opts = FURNITURE_VARIANTS[type];
  if (!opts) return null;
  return opts.find(o => o.id === variant) ?? opts[0];
}

/* ---------- Theme palette ---------- */

export interface ThemePalette {
  // base wood / frame color
  wood: string;
  woodDark: string;
  // upholstery / fabric
  fabric: string;
  fabricAccent: string;
  // metals / hardware
  metal: string;
  // overall scale multiplier (luxury = bigger)
  sizeMultiplier: number;
  // material roughness baseline
  roughness: number;
  metalness: number;
}

export const THEME_PALETTES: Record<Theme, ThemePalette> = {
  modern: {
    wood: '#3d3d3d',
    woodDark: '#1f1f1f',
    fabric: '#cfd6dc',
    fabricAccent: '#9aa6b2',
    metal: '#9ea4ab',
    sizeMultiplier: 1.0,
    roughness: 0.55,
    metalness: 0.15,
  },
  classic: {
    wood: '#6b4423',
    woodDark: '#3d2817',
    fabric: '#a37550',
    fabricAccent: '#d6b58a',
    metal: '#a07d3a',
    sizeMultiplier: 1.0,
    roughness: 0.8,
    metalness: 0.05,
  },
  minimal: {
    wood: '#d8d3cb',
    woodDark: '#a39a8d',
    fabric: '#e8e4dc',
    fabricAccent: '#bfb8ad',
    metal: '#bfbfbf',
    sizeMultiplier: 0.95,
    roughness: 0.7,
    metalness: 0.05,
  },
  luxury: {
    wood: '#2a1810',
    woodDark: '#120806',
    fabric: '#5e2238',
    fabricAccent: '#c9a84c',
    metal: '#d4af37',
    sizeMultiplier: 1.15,
    roughness: 0.35,
    metalness: 0.45,
  },
};

/* ---------- Dynamic sizing ----------
   Scales footprint based on room area AND theme.
*/
export function getDynamicFootprint(
  type: FurnitureType,
  variant: FurnitureVariant | undefined,
  roomBounds: { width: number; height: number },
  theme: Theme,
): { width: number; height: number } {
  const baseSize = FURNITURE_SIZES[type];
  const v = getVariantOption(type, variant);
  const variantScale = v ? v.scale : { w: 1, h: 1 };
  const themeScale = THEME_PALETTES[theme].sizeMultiplier;

  // Room area in m² (canvas px / 40 px-per-meter assumed).
  const roomAreaM2 = (roomBounds.width / 40) * (roomBounds.height / 40);
  // Soft scale: 12 m² → 1.0, 6 m² → ~0.85, 25 m² → ~1.18
const roomScale = Math.max(0.6, Math.min(1.4, 0.4 + roomAreaM2 / 25));

  const widthMeters = baseSize.width * variantScale.w * themeScale * roomScale;
  const heightMeters = baseSize.height * variantScale.h * themeScale * roomScale;

  return {
    width: widthMeters * GRID_SIZE,
    height: heightMeters * GRID_SIZE,
  };
}

/* ---------- Smart placement ----------
   Greedy non-overlapping arrangement against walls. Rejects pieces that don't fit.
*/

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const WALL_PAD = 8; // canvas px ≈ 0.2m

function rectsOverlap(a: Rect, b: Rect, gap = 6): boolean {
  return !(
    a.x + a.width + gap <= b.x ||
    b.x + b.width + gap <= a.x ||
    a.y + a.height + gap <= b.y ||
    b.y + b.height + gap <= a.y
  );
}

function fitsInRoom(rect: Rect, room: Rect): boolean {
  return (
    rect.x >= room.x + WALL_PAD &&
    rect.y >= room.y + WALL_PAD &&
    rect.x + rect.width <= room.x + room.width - WALL_PAD &&
    rect.y + rect.height <= room.y + room.height - WALL_PAD
  );
}

type Anchor =
  | 'top-wall'
  | 'bottom-wall'
  | 'left-wall'
  | 'right-wall'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'center';

function anchorPosition(
  anchor: Anchor,
  size: { width: number; height: number },
  room: Rect,
): { x: number; y: number } {
  const cx = room.x + room.width / 2 - size.width / 2;
  const cy = room.y + room.height / 2 - size.height / 2;
  switch (anchor) {
    case 'top-wall':
      return { x: cx, y: room.y + WALL_PAD };
    case 'bottom-wall':
      return { x: cx, y: room.y + room.height - size.height - WALL_PAD };
    case 'left-wall':
      return { x: room.x + WALL_PAD, y: cy };
    case 'right-wall':
      return { x: room.x + room.width - size.width - WALL_PAD, y: cy };
    case 'top-left':
      return { x: room.x + WALL_PAD, y: room.y + WALL_PAD };
    case 'top-right':
      return { x: room.x + room.width - size.width - WALL_PAD, y: room.y + WALL_PAD };
    case 'bottom-left':
      return { x: room.x + WALL_PAD, y: room.y + room.height - size.height - WALL_PAD };
    case 'bottom-right':
      return {
        x: room.x + room.width - size.width - WALL_PAD,
        y: room.y + room.height - size.height - WALL_PAD,
      };
    case 'center':
    default:
      return { x: cx, y: cy };
  }
}

interface PlacementSpec {
  type: FurnitureType;
  variant?: FurnitureVariant;
  // Try anchors in order; first one that fits wins.
  anchors: Anchor[];
  // Optional manual offsets after anchor.
  offset?: { x: number; y: number };
  rotation?: number;
  required?: boolean; // if false, may be skipped silently
}

const generateId = () => Math.random().toString(36).substring(2, 11);

function placeItems(
  specs: PlacementSpec[],
  roomBounds: Rect,
  theme: Theme,
): Furniture[] {
  const placed: Furniture[] = [];
  const placedRects: Rect[] = [];

  for (const spec of specs) {
    const variant = spec.variant ?? getDefaultVariant(spec.type);
    const size = getDynamicFootprint(spec.type, variant, roomBounds, theme);

    // Skip if larger than room
    if (
      size.width > roomBounds.width - WALL_PAD * 2 ||
      size.height > roomBounds.height - WALL_PAD * 2
    ) {
      continue;
    }

    let chosen: { x: number; y: number } | null = null;
    for (const anchor of spec.anchors) {
      let pos = anchorPosition(anchor, size, roomBounds);
      if (spec.offset) {
        pos = { x: pos.x + spec.offset.x, y: pos.y + spec.offset.y };
      }
      const rect: Rect = { x: pos.x, y: pos.y, width: size.width, height: size.height };
      if (!fitsInRoom(rect, roomBounds)) continue;
      if (placedRects.some(p => rectsOverlap(rect, p))) continue;
      chosen = pos;
      break;
    }

    if (!chosen) continue;
placedRects.push({ x: chosen.x, y: chosen.y, width: size.width, height: size.height });
    placed.push({
      id: generateId(),
      type: spec.type,
      variant,
      theme,
      position: chosen,
      rotation: spec.rotation ?? 0,
      width: size.width,
      height: size.height,
    });
  }

  return placed;
}

export function getThemedAutoFurniture(
  roomType: RoomType,
  bounds: Rect,
  theme: Theme,
): Furniture[] {
  switch (roomType) {
    case 'living': {
      const sofaVariant: FurnitureVariant =
        theme === 'luxury'
          ? 'l-shape'
          : theme === 'classic'
            ? 'classic'
            : theme === 'minimal'
              ? '2-seat'
              : '3-seat';
return placeItems(
  [
    { type: 'tv-unit', anchors: ['top-wall'] },
    { type: 'sofa', variant: sofaVariant, anchors: ['bottom-wall', 'center'], rotation: Math.PI, offset: { x: 0, y: -30 } },
    { type: 'coffee-table', anchors: ['center'] },
    { type: 'rug', anchors: ['center'] },
  ],
  bounds,
  theme,
);}
    case 'kitchen':
  return placeItems(
    [
      { type: 'cabinet-upper', anchors: ['top-wall'] },
      { type: 'stove', anchors: ['top-left'], offset: { x: 30, y: 30 } },
      { type: 'sink', anchors: ['top-wall'], offset: { x: 0, y: 30 } },
      { type: 'fridge', anchors: ['top-right'], offset: { x: 0, y: 30 } },
      { type: 'cabinet-lower', anchors: ['bottom-wall'] },
    ],
    bounds,
    theme,
  );
    case 'bedroom': {
      const bedVariant: FurnitureVariant =
        theme === 'luxury' ? 'luxury' : theme === 'classic' ? 'classic' : 'modern';
      return placeItems(
        [
          { type: 'wardrobe', anchors: ['bottom-wall'] },
          { type: 'bed', variant: bedVariant, anchors: ['top-wall', 'center'] },
          { type: 'nightstand', anchors: ['top-left'] },
          { type: 'nightstand', anchors: ['top-right'] },
        ],
        bounds,
        theme,
      );
    }
    case 'office':
      return placeItems(
        [
          { type: 'desk', anchors: ['top-wall'] },
          { type: 'chair', anchors: ['center'] },
        ],
        bounds,
        theme,
      );
    case 'dining': {
      const tableVariant: FurnitureVariant = theme === 'luxury' ? 'round' : 'dining';
      return placeItems(
        [
          { type: 'dining-table', variant: tableVariant, anchors: ['center'] },
          { type: 'chair', anchors: ['top-left'] },
          { type: 'chair', anchors: ['top-right'] },
          { type: 'chair', anchors: ['bottom-left'] },
          { type: 'chair', anchors: ['bottom-right'] },
        ],
        bounds,
        theme,
      );
    }
    default:
      return [];
  }
}

/* ---------- Manual placement helper (sidebar click) ----------
   Finds a free spot near requested position, snapped inside the room.
*/
export function findFreePosition(
  roomBounds: Rect,
  existing: Furniture[],
  size: { width: number; height: number },
  preferred: { x: number; y: number },
): { x: number; y: number } {
  const clamp = (p: { x: number; y: number }) => ({
    x: Math.max(roomBounds.x + WALL_PAD, Math.min(p.x, roomBounds.x + roomBounds.width - size.width - WALL_PAD)),
    y: Math.max(roomBounds.y + WALL_PAD, Math.min(p.y, roomBounds.y + roomBounds.height - size.height - WALL_PAD)),
  });

  const occupied: Rect[] = existing.map(f => ({
    x: f.position.x,
    y: f.position.y,
    width: f.width,
    height: f.height,
  }));

  const test = (p: { x: number; y: number }): boolean => {
    const rect: Rect = { x: p.x, y: p.y, width: size.width, height: size.height };
    if (!fitsInRoom(rect, roomBounds)) return false;
    return !occupied.some(o => rectsOverlap(rect, o));
  };

  let pos = clamp(preferred);
  if (test(pos)) return pos;

  // Spiral search around preferred.
  const step = 16;
  for (let r = 1; r < 30; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const candidate = clamp({ x: preferred.x + dx * step, y: preferred.y + dy * step });
        if (test(candidate)) return candidate;
      }
    }
  }
  return pos; // last resort, may overlap
}
