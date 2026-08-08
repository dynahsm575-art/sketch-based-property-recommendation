import { useState, useCallback } from 'react';
import { Room, Wall, FloorPlan, RoomType, Point, Furniture, FurnitureType, FURNITURE_SIZES, Opening, OpeningType } from '@/types/floorplan';

const generateId = () => Math.random().toString(36).substring(2, 11);

const GRID_SIZE = 20; // pixels per grid unit

export function useFloorPlan() {
  const [floorPlan, setFloorPlan] = useState<FloorPlan>({
    rooms: [],
    walls: [],
    gridSize: GRID_SIZE,
  });

  const snapToGrid = useCallback((point: Point): Point => {
    return {
      x: Math.round(point.x / GRID_SIZE) * GRID_SIZE,
      y: Math.round(point.y / GRID_SIZE) * GRID_SIZE,
    };
  }, []);

  const addRoom = useCallback((bounds: { x: number; y: number; width: number; height: number }, type: RoomType) => {
    const roomId = generateId();
    
    // Create walls for the room
    const walls: Wall[] = [
      // Top wall
      {
        id: generateId(),
        start: { x: bounds.x, y: bounds.y },
        end: { x: bounds.x + bounds.width, y: bounds.y },
        thickness: 10,
        openings: [],
      },
      // Right wall
      {
        id: generateId(),
        start: { x: bounds.x + bounds.width, y: bounds.y },
        end: { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
        thickness: 10,
        openings: [],
      },
      // Bottom wall
      {
        id: generateId(),
        start: { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
        end: { x: bounds.x, y: bounds.y + bounds.height },
        thickness: 10,
        openings: [],
      },
      // Left wall
      {
        id: generateId(),
        start: { x: bounds.x, y: bounds.y + bounds.height },
        end: { x: bounds.x, y: bounds.y },
        thickness: 10,
        openings: [],
      },
    ];

    // Auto-place furniture based on room type
    const furniture = getAutoFurniture(type, bounds);

    const newRoom: Room = {
      id: roomId,
      type,
      walls,
      bounds,
      furniture,
      color: getRoomColor(type),
    };

    setFloorPlan((prev) => ({
      ...prev,
      rooms: [...prev.rooms, newRoom],
      walls: [...prev.walls, ...walls],
    }));

    return newRoom;
  }, []);

  const addFurniture = useCallback((roomId: string, type: FurnitureType, position: Point) => {
    const size = FURNITURE_SIZES[type];
    const furniture: Furniture = {
      id: generateId(),
      type,
      position,
      rotation: 0,
      width: size.width * GRID_SIZE,
      height: size.height * GRID_SIZE,
    };

    setFloorPlan((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room) =>
        room.id === roomId
          ? { ...room, furniture: [...room.furniture, furniture] }
          : room
      ),
    }));

    return furniture;
  }, []);

  const addOpening = useCallback((wallId: string, type: OpeningType, position: number) => {
    const opening: Opening = {
      id: generateId(),
      type,
      position,
      width: type === 'door' ? 40 : 60,
    };

    setFloorPlan((prev) => ({
      ...prev,
      walls: prev.walls.map((wall) =>
        wall.id === wallId
          ? { ...wall, openings: [...wall.openings, opening] }
          : wall
      ),
      rooms: prev.rooms.map((room) => ({
        ...room,
        walls: room.walls.map((wall) =>
          wall.id === wallId
            ? { ...wall, openings: [...wall.openings, opening] }
            : wall
        ),
      })),
    }));

    return opening;
  }, []);

  const removeRoom = useCallback((roomId: string) => {
    setFloorPlan((prev) => {
      const room = prev.rooms.find((r) => r.id === roomId);
      const wallIds = room?.walls.map((w) => w.id) || [];
      
      return {
        ...prev,
        rooms: prev.rooms.filter((r) => r.id !== roomId),
        walls: prev.walls.filter((w) => !wallIds.includes(w.id)),
      };
    });
  }, []);

  const clearFloorPlan = useCallback(() => {
    setFloorPlan({
      rooms: [],
      walls: [],
      gridSize: GRID_SIZE,
    });
  }, []);

  return {
    floorPlan,
    snapToGrid,
    addRoom,
    addFurniture,
    addOpening,
    removeRoom,
    clearFloorPlan,
  };
}

function getRoomColor(type: RoomType): string {
  const colors: Record<RoomType, string> = {
    bedroom: 'rgba(99, 102, 241, 0.15)',
    living: 'rgba(139, 92, 246, 0.15)',
    kitchen: 'rgba(245, 158, 11, 0.15)',
    bathroom: 'rgba(6, 182, 212, 0.15)',
    office: 'rgba(16, 185, 129, 0.15)',
    dining: 'rgba(236, 72, 153, 0.15)',
  };
  return colors[type];
}

function getAutoFurniture(type: RoomType, bounds: { x: number; y: number; width: number; height: number }): Furniture[] {
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  const GRID_SIZE = 20;

  const createFurniture = (furnitureType: FurnitureType, x: number, y: number, rotation = 0): Furniture => ({
    id: generateId(),
    type: furnitureType,
    position: { x, y },
    rotation,
    width: FURNITURE_SIZES[furnitureType].width * GRID_SIZE,
    height: FURNITURE_SIZES[furnitureType].height * GRID_SIZE,
  });

  switch (type) {
    case 'bedroom':
      return [
        createFurniture('bed', centerX - GRID_SIZE * 2, centerY - GRID_SIZE),
        createFurniture('nightstand', bounds.x + 20, centerY - GRID_SIZE * 0.5),
        createFurniture('nightstand', bounds.x + bounds.width - 30, centerY - GRID_SIZE * 0.5),
        createFurniture('wardrobe', centerX - GRID_SIZE * 1.5, bounds.y + 20),
      ];
    case 'living':
      return [
        createFurniture('sofa', centerX - GRID_SIZE * 2.5, centerY + GRID_SIZE),
        createFurniture('coffee-table', centerX - GRID_SIZE * 1.2, centerY - GRID_SIZE * 0.5),
        createFurniture('tv-unit', centerX - GRID_SIZE * 1.8, bounds.y + 20),
        createFurniture('rug', centerX - GRID_SIZE * 2.5, centerY - GRID_SIZE),
      ];
    case 'kitchen':
      return [
        createFurniture('stove', bounds.x + 20, bounds.y + 20),
        createFurniture('sink', bounds.x + bounds.width / 2 - 10, bounds.y + 20),
        createFurniture('fridge', bounds.x + bounds.width - 40, bounds.y + 20),
        createFurniture('cabinet-upper', bounds.x + 20, bounds.y + bounds.height - 30),
        createFurniture('cabinet-lower', bounds.x + bounds.width / 2 - 15, bounds.y + bounds.height - 35),
      ];
    case 'bathroom':
      return [
        createFurniture('toilet', bounds.x + 20, bounds.y + 20),
        createFurniture('sink', bounds.x + bounds.width - 40, bounds.y + 20),
        createFurniture('shower', bounds.x + bounds.width - 40, bounds.y + bounds.height - 40),
      ];
    case 'office':
      return [
        createFurniture('desk', centerX - GRID_SIZE, centerY - GRID_SIZE),
        createFurniture('chair', centerX - GRID_SIZE * 0.5, centerY + GRID_SIZE),
      ];
    case 'dining':
      return [
        createFurniture('dining-table', centerX - GRID_SIZE, centerY - GRID_SIZE),
        createFurniture('chair', centerX - GRID_SIZE * 1.5, centerY - GRID_SIZE * 2),
        createFurniture('chair', centerX + GRID_SIZE * 0.5, centerY - GRID_SIZE * 2),
        createFurniture('chair', centerX - GRID_SIZE * 1.5, centerY + GRID_SIZE),
        createFurniture('chair', centerX + GRID_SIZE * 0.5, centerY + GRID_SIZE),
      ];
    default:
      return [];
  }
}
