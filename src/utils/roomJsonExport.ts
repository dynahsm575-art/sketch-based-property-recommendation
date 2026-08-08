import { Room } from '@/types/floorplan';

export interface RoomJson {
  id: string;
  roomType: string;
  sqft: number;
  coordinates: { x: number; y: number };
}

/**
 * Convert rooms array to the standardized JSON structure.
 * Area is calculated from bounds (40px = 1m, so width/40 × height/40 = area in m²).
 */
export function roomsToJson(rooms: Room[]): RoomJson[] {
  return rooms.map(room => {
    const widthM = room.bounds.width / 40;
    const heightM = room.bounds.height / 40;
    const areaM2 = widthM * heightM;
    const sqft = Math.round(areaM2 * 10.7639);

    return {
      id: room.id,
      roomType: room.type,
      sqft,
      coordinates: {
        x: room.bounds.x,
        y: room.bounds.y,
      },
    };
  });
}

/**
 * Export full floor plan rooms as a JSON string.
 */
export function exportRoomsJson(rooms: Room[]): string {
  return JSON.stringify(roomsToJson(rooms), null, 2);
}
