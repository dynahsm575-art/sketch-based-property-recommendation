export type RoomType = 'bedroom' | 'living' | 'kitchen' | 'bathroom' | 'office' | 'dining';

export type ToolCategory = 'rooms' | 'furniture' | 'openings' | 'select';

export type FurnitureType = 'bed' | 'sofa' | 'dining-table' | 'desk' | 'toilet' | 'sink' | 'stove' | 'fridge' | 'nightstand' | 'wardrobe' | 'coffee-table' | 'tv-unit' | 'rug' | 'shower' | 'cabinet-upper' | 'cabinet-lower' | 'chair';

export type Theme = 'modern' | 'classic' | 'minimal' | 'luxury';

// Variants per furniture type. Not every variant exists for every type — render falls back to default when unknown.
export type BedVariant = 'modern' | 'classic' | 'luxury';
export type SofaVariant = 'l-shape' | '2-seat' | '3-seat' | 'classic';
export type TableVariant = 'round' | 'dining' | 'coffee';
export type StoveVariant = 'modern' | 'classic' | 'luxury';
export type FridgeVariant = 'modern' | 'classic' | 'luxury';
export type FixtureVariant = 'modern' | 'classic' | 'luxury';
export type FurnitureVariant = BedVariant | SofaVariant | TableVariant | StoveVariant | FridgeVariant | FixtureVariant | 'default';

export type OpeningType = 'door' | 'window' | 'arch';

export type FloorMaterial = 'warm-oak' | 'white-marble' | 'polished-porcelain';
export type WallMaterial = 'matte-plaster' | 'wood-paneling';
export type WallColor = 'default' | 'sage-green' | 'navy-blue' | 'warm-beige' | 'charcoal-grey';

export interface Point {
  x: number;
  y: number;
}

export interface Wall {
  id: string;
  start: Point;
  end: Point;
  thickness: number;
  openings: Opening[];
}

export interface RoomMaterials {
  floor: FloorMaterial;
  wall: WallMaterial;
  wallColor: WallColor;
}

export interface Room {
  id: string;
  type: RoomType;
  walls: Wall[];
  bounds: { x: number; y: number; width: number; height: number };
  furniture: Furniture[];
  color: string;
  materials?: RoomMaterials;
}

export interface Furniture {
  id: string;
  type: FurnitureType;
  position: Point;
  rotation: number;
  width: number;
  height: number;
  variant?: FurnitureVariant;
  theme?: Theme;
  /** When true, theme changes won't override this item's variant/theme. */
  locked?: boolean;
}

export interface Opening {
  id: string;
  type: OpeningType;
  position: number; // 0-1 position along the wall
  width: number;
}

export interface FloorPlan {
  rooms: Room[];
  walls: Wall[];
  gridSize: number;
  theme?: Theme;
}

export const THEME_LABELS: Record<Theme, string> = {
  modern: 'Modern',
  classic: 'Classic',
  minimal: 'Minimal',
  luxury: 'Luxury',
};

export const ROOM_COLORS: Record<RoomType, string> = {
  bedroom: '#6366f1',
  living: '#8b5cf6',
  kitchen: '#f59e0b',
  bathroom: '#06b6d4',
  office: '#10b981',
  dining: '#ec4899',
};

export const ROOM_LABELS: Record<RoomType, string> = {
  bedroom: 'Bedroom',
  living: 'Living Room',
  kitchen: 'Kitchen',
  bathroom: 'Bathroom',
  office: 'Office',
  dining: 'Dining Room',
};

export const WALL_COLOR_PALETTE: Record<WallColor, string> = {
  'default': '', // Will use room type default
  'sage-green': '#9caf88',
  'navy-blue': '#2c3e50',
  'warm-beige': '#d4b896',
  'charcoal-grey': '#4a4a4a',
};

export const FURNITURE_SIZES: Record<FurnitureType, { width: number; height: number }> = {
  bed: { width: 2, height: 2.5 },
  sofa: { width: 2.5, height: 1 },
  'dining-table': { width: 1.5, height: 1 },
  desk: { width: 1.5, height: 0.8 },
  toilet: { width: 0.5, height: 0.7 },
  sink: { width: 0.6, height: 0.5 },
  stove: { width: 0.8, height: 0.6 },
  fridge: { width: 0.8, height: 0.8 },
  nightstand: { width: 0.5, height: 0.5 },
  wardrobe: { width: 1.5, height: 0.6 },
  'coffee-table': { width: 1.2, height: 0.6 },
  'tv-unit': { width: 1.8, height: 0.5 },
  rug: { width: 2.5, height: 1.8 },
  shower: { width: 1, height: 1 },
  'cabinet-upper': { width: 1.5, height: 0.4 },
  'cabinet-lower': { width: 1.5, height: 0.6 },
  chair: { width: 0.5, height: 0.5 },
};
