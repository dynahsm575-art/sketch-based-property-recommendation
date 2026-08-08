import { useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { Room } from '@/types/floorplan';
import { SCALE, WALL_THICKNESS, DOOR_WIDTH, COLLISION_RADIUS, DOOR_GUIDE_RADIUS, HUMAN_HEIGHT } from '../constants';

interface DoorZone {
  minX: number;
  maxX: number;
  z: number;
  centerX: number;
}

interface RoomBounds {
  id: string;
  roomType: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  doors: {
    south: DoorZone;
  };
}

export function useCollision(rooms: Room[]) {
  const roomBounds = useMemo<RoomBounds[]>(() => {
    return rooms.map(room => {
      const x1 = room.bounds.x * SCALE - 10;
      const z1 = room.bounds.y * SCALE - 10;
      const x2 = (room.bounds.x + room.bounds.width) * SCALE - 10;
      const z2 = (room.bounds.y + room.bounds.height) * SCALE - 10;
      const centerX = (x1 + x2) / 2;
      const centerZ = (z1 + z2) / 2;

      return {
        id: room.id,
        roomType: room.type,
        minX: x1,
        maxX: x2,
        minZ: z1,
        maxZ: z2,
        centerX,
        centerZ,
        doors: {
          south: {
            minX: centerX - DOOR_WIDTH / 2 - 0.5,
            maxX: centerX + DOOR_WIDTH / 2 + 0.5,
            z: z2,
            centerX,
          },
        },
      };
    });
  }, [rooms]);

  // Check if a position is valid (inside a room or in a doorway)
  // Uses strict COLLISION_RADIUS (0.15) for narrow passage support
  const isValidPosition = useCallback((pos: THREE.Vector3, openDoorIds?: Set<string>): boolean => {
    const padding = COLLISION_RADIUS;

    for (const bounds of roomBounds) {
      // Inside room — allow up to 0.1m from walls (WALL_THICKNESS margin)
      if (
        pos.x >= bounds.minX + padding &&
        pos.x <= bounds.maxX - padding &&
        pos.z >= bounds.minZ + padding &&
        pos.z <= bounds.maxZ - padding
      ) {
        return true;
      }

      // South door zone — very generous pass-through allowing 0.1m from door surface
      const door = bounds.doors.south;
      const isGhost = openDoorIds?.has(`${bounds.id}-south`);
      const extraX = isGhost ? 1.2 : 0.8;
      const extraZ = isGhost ? 2.5 : 1.8;

      if (
        pos.x >= door.minX - extraX &&
        pos.x <= door.maxX + extraX &&
        pos.z >= bounds.maxZ - padding - 1.0 &&
        pos.z <= bounds.maxZ + padding + extraZ
      ) {
        return true;
      }
    }

    return false;
  }, [roomBounds]);

  // Get which room camera is currently in
  const getCurrentRoom = useCallback((pos: THREE.Vector3): RoomBounds | null => {
    for (const bounds of roomBounds) {
      if (
        pos.x >= bounds.minX - 0.3 &&
        pos.x <= bounds.maxX + 0.3 &&
        pos.z >= bounds.minZ - 0.3 &&
        pos.z <= bounds.maxZ + 0.3
      ) {
        return bounds;
      }
    }
    return null;
  }, [roomBounds]);

  // Find the nearest door position relative to camera
  const getNearestDoor = useCallback((pos: THREE.Vector3): { position: THREE.Vector3; distance: number } | null => {
    let nearest: { position: THREE.Vector3; distance: number } | null = null;

    for (const bounds of roomBounds) {
      const doorPos = new THREE.Vector3(bounds.doors.south.centerX, pos.y, bounds.doors.south.z);
      const dist = pos.distanceTo(doorPos);

      if (dist < DOOR_GUIDE_RADIUS && (!nearest || dist < nearest.distance)) {
        nearest = { position: doorPos, distance: dist };
      }
    }

    return nearest;
  }, [roomBounds]);

  // Get the entry point — prioritize Living Room, fallback to first room (index 0)
  const getEntryPoint = useCallback((): { position: THREE.Vector3; target: THREE.Vector3 } | null => {
    if (roomBounds.length === 0) return null;

    // Priority: find living room
    let entryRoom = roomBounds.find(b => b.roomType === 'living');
    
    // Fallback: first room created (index 0)
    if (!entryRoom) {
      entryRoom = roomBounds[0];
    }

    // Spawn 1.5m outside the south door, facing the door directly
    const doorZ = entryRoom.doors.south.z;
    const doorCenterX = entryRoom.doors.south.centerX;

    return {
      position: new THREE.Vector3(doorCenterX, HUMAN_HEIGHT, doorZ + 1.5),
      target: new THREE.Vector3(doorCenterX, HUMAN_HEIGHT, doorZ),
    };
  }, [roomBounds]);

  // Nudge: if stuck near a door, teleport slightly through it
  const getNudgePosition = useCallback((pos: THREE.Vector3, direction: THREE.Vector3): THREE.Vector3 | null => {
    for (const bounds of roomBounds) {
      const door = bounds.doors.south;
      const doorPos = new THREE.Vector3(door.centerX, HUMAN_HEIGHT, door.z);
      const dist = pos.distanceTo(doorPos);

      if (dist < 1.5) {
        // Determine which side of the door we're on and nudge through
        const nudge = pos.z < door.z
          ? new THREE.Vector3(door.centerX, HUMAN_HEIGHT, door.z + 0.8)
          : new THREE.Vector3(door.centerX, HUMAN_HEIGHT, door.z - 0.8);
        return nudge;
      }
    }
    return null;
  }, [roomBounds]);

  // Teleport to a specific room's center
  const teleportToRoom = useCallback((roomType: string): THREE.Vector3 | null => {
    const room = roomBounds.find(b => b.roomType === roomType);
    if (!room) {
      // Fallback to any room that isn't current
      const fallback = roomBounds[roomBounds.length > 1 ? 1 : 0];
      if (!fallback) return null;
      return new THREE.Vector3(fallback.centerX, HUMAN_HEIGHT, fallback.centerZ);
    }
    return new THREE.Vector3(room.centerX, HUMAN_HEIGHT, room.centerZ);
  }, [roomBounds]);

  return { roomBounds, isValidPosition, getCurrentRoom, getNearestDoor, getEntryPoint, getNudgePosition, teleportToRoom };
}
