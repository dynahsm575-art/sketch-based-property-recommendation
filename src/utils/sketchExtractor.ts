import { FloorPlan, Room, RoomType } from '@/types/floorplan';

const GRID_SIZE = 20;
const PX_TO_M2_FACTOR = 40 * 40; // 1600 px² = 1 m² (40px per meter)

export interface SketchRoom {
  id: string;
  type: RoomType;
  area: number; // in m²
  neighbors: RoomType[];
  centerX: number;
  centerY: number;
}

export interface SketchData {
  totalArea: number;
  roomCount: number;
  rooms: SketchRoom[];
  adjacencyList: Record<string, RoomType[]>;
}

/**
 * Compute area in m² from pixel bounds.
 * Each grid cell (20×20 px) maps to ~1 m².
 */
function computeAreaM2(room: Room): number {
  const pxArea = room.bounds.width * room.bounds.height;
  return Math.round((pxArea / PX_TO_M2_FACTOR) * 10) / 10;
}

/**
 * Two rooms are adjacent if they share a wall segment
 * (i.e. edges overlap within a tolerance).
 */
function areRoomsAdjacent(a: Room, b: Room, tolerance = 12): boolean {
  const ax1 = a.bounds.x, ay1 = a.bounds.y;
  const ax2 = ax1 + a.bounds.width, ay2 = ay1 + a.bounds.height;
  const bx1 = b.bounds.x, by1 = b.bounds.y;
  const bx2 = bx1 + b.bounds.width, by2 = by1 + b.bounds.height;

  // Check shared vertical edge (left/right adjacency)
  const sharedVertical =
    (Math.abs(ax2 - bx1) <= tolerance || Math.abs(bx2 - ax1) <= tolerance) &&
    Math.max(ay1, by1) < Math.min(ay2, by2);

  // Check shared horizontal edge (top/bottom adjacency)
  const sharedHorizontal =
    (Math.abs(ay2 - by1) <= tolerance || Math.abs(by2 - ay1) <= tolerance) &&
    Math.max(ax1, bx1) < Math.min(ax2, bx2);

  return sharedVertical || sharedHorizontal;
}

/**
 * Extract structured data from the user's 2D floor plan sketch.
 */
export function extractSketchData(floorPlan: FloorPlan): SketchData {
  const rooms = floorPlan.rooms;

  // Build adjacency
  const adjacencyList: Record<string, RoomType[]> = {};
  const sketchRooms: SketchRoom[] = rooms.map((room) => {
    adjacencyList[room.id] = [];
    return {
      id: room.id,
      type: room.type,
      area: computeAreaM2(room),
      neighbors: [],
      centerX: room.bounds.x + room.bounds.width / 2,
      centerY: room.bounds.y + room.bounds.height / 2,
    };
  });

  // Determine adjacency pairs
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      if (areRoomsAdjacent(rooms[i], rooms[j])) {
        adjacencyList[rooms[i].id].push(rooms[j].type);
        adjacencyList[rooms[j].id].push(rooms[i].type);
        sketchRooms[i].neighbors.push(rooms[j].type);
        sketchRooms[j].neighbors.push(rooms[i].type);
      }
    }
  }

  const totalArea = sketchRooms.reduce((sum, r) => sum + r.area, 0);

  return {
    totalArea: Math.round(totalArea * 10) / 10,
    roomCount: rooms.length,
    rooms: sketchRooms,
    adjacencyList,
  };
}
