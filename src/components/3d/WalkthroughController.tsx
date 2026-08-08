import { useRef, useEffect, useCallback, useMemo, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import { Room, ROOM_LABELS } from '@/types/floorplan';
import { SCALE, WALK_SPEED, HUMAN_HEIGHT, DOOR_GUIDE_RADIUS, CAMERA_FOV } from './constants';
import { useCollision } from './walkthrough/useCollision';
import { CinematicEntry } from './walkthrough/CinematicEntry';
import { DoorWaypoint } from './walkthrough/DoorWaypoint';
import { PathWaypoints } from './walkthrough/PathWaypoints';
import { WalkthroughHUD } from './walkthrough/WalkthroughHUD';
import { RoomLabel3D } from './walkthrough/RoomLabel3D';
import { useDoorSound } from './walkthrough/useDoorSound';

interface WalkthroughControllerProps {
  rooms: Room[];
  onExit: () => void;
  isActive: boolean;
  isAutoTour?: boolean;
}

type WalkthroughPhase = 'cinematic-entry' | 'exploring';

/** Distance at which doors enter ghost mode (opacity 0.3, collision disabled) */
const GHOST_TRIGGER_DISTANCE = 2.0;

/** Distance at which camera gets gentle guidance toward door center */
const DOOR_GUIDE_DISTANCE = 1.8;

/** Strength of the gentle guidance pull toward door openings */
const DOOR_GUIDE_STRENGTH = 0.02;

export function WalkthroughController({ rooms, onExit, isActive }: WalkthroughControllerProps) {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  const [phase, setPhase] = useState<WalkthroughPhase>('cinematic-entry');
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [nearDoorId, setNearDoorId] = useState<string | null>(null);

  // Movement keys tracked via ref (no re-renders)
  const keys = useRef({ w: false, a: false, s: false, d: false });

  // Set of door IDs currently in ghost mode
  const ghostDoorIds = useRef<Set<string>>(new Set());
  // Track which doors already triggered their open sound
  const soundedDoors = useRef<Set<string>>(new Set());

  // ── Navigation-to-door state (bypasses collision) ──
  const navTarget = useRef<{ position: THREE.Vector3; lookAt: THREE.Vector3 } | null>(null);
  const navStart = useRef<THREE.Vector3 | null>(null);
  const navProgress = useRef(0);
  const isNavigating = useRef(false);
  const NAV_SPEED = 3.0; // meters per second

  const { isValidPosition, getCurrentRoom, getEntryPoint, getNearestDoor, getNudgePosition, teleportToRoom, roomBounds } = useCollision(rooms);
  const { playDoorClick } = useDoorSound();

  // (stuck detection removed — collision disabled)

  // Entry animation data
  const entryData = useMemo(() => getEntryPoint(), [getEntryPoint]);

  // Generate floor path waypoints between key rooms
  const guidePaths = useMemo(() => {
    const paths: [number, number][][] = [];
    const typeMap = new Map(roomBounds.map(b => [b.roomType, b]));
    
    const routes: [string, string][] = [
      ['kitchen', 'bedroom'],
      ['living', 'kitchen'],
      ['living', 'bedroom'],
    ];

    for (const [fromType, toType] of routes) {
      const from = typeMap.get(fromType);
      const to = typeMap.get(toType);
      if (!from || !to) continue;

      const points: [number, number][] = [];
      const steps = 6;
      const sx = from.doors.south.centerX;
      const sz = from.doors.south.z + 0.5;
      const ex = to.doors.south.centerX;
      const ez = to.doors.south.z + 0.5;

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        points.push([sx + (ex - sx) * t, sz + (ez - sz) * t]);
      }
      paths.push(points);
    }
    return paths;
  }, [roomBounds]);

  // ─── Set FOV on mount ────────────────────────────────────────────
  useEffect(() => {
    if (isActive && camera instanceof THREE.PerspectiveCamera) {
      camera.fov = CAMERA_FOV;
      camera.updateProjectionMatrix();
    }
  }, [isActive, camera]);

  // ─── Reset phase on activation ───────────────────────────────────
  useEffect(() => {
    if (isActive) {
      setPhase('cinematic-entry');
      ghostDoorIds.current.clear();
      soundedDoors.current.clear();
    }
  }, [isActive]);

  // ─── Keyboard listeners ──────────────────────────────────────────
  useEffect(() => {
    if (!isActive) return;

    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keys.current.w = true;
      if (k === 'a' || e.key === 'ArrowLeft') keys.current.a = true;
      if (k === 's' || e.key === 'ArrowDown') keys.current.s = true;
      if (k === 'd' || e.key === 'ArrowRight') keys.current.d = true;
      if (e.key === 'Escape') onExit();
    };

    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keys.current.w = false;
      if (k === 'a' || e.key === 'ArrowLeft') keys.current.a = false;
      if (k === 's' || e.key === 'ArrowDown') keys.current.s = false;
      if (k === 'd' || e.key === 'ArrowRight') keys.current.d = false;
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [onExit, isActive]);

  // ─── Per-frame: ghost mode + movement + door guidance ────────────
  useFrame((_, delta) => {
    if (!isActive || phase !== 'exploring') return;

    // Lock Y to human height
    camera.position.y = HUMAN_HEIGHT;

    // ── 0. If navigating to a door, do straight-line interpolation (NO collision) ──
    if (isNavigating.current && navTarget.current && navStart.current) {
      const totalDist = navStart.current.distanceTo(navTarget.current.position);
      const step = (NAV_SPEED * delta) / Math.max(totalDist, 0.01);
      navProgress.current = Math.min(navProgress.current + step, 1);

      // Smooth easing
      const t = navProgress.current < 0.5
        ? 2 * navProgress.current * navProgress.current
        : 1 - Math.pow(-2 * navProgress.current + 2, 2) / 2;

      camera.position.lerpVectors(navStart.current, navTarget.current.position, t);
      camera.position.y = HUMAN_HEIGHT;
      camera.lookAt(navTarget.current.lookAt);

      if (navProgress.current >= 1) {
        isNavigating.current = false;
        navTarget.current = null;
        navStart.current = null;
        navProgress.current = 0;
      }

      // Track current room even while navigating
      const room = getCurrentRoom(camera.position);
      const id = room?.id ?? null;
      if (id !== currentRoomId) setCurrentRoomId(id);
      return; // Skip normal movement while navigating
    }

    // ── 1. Global proximity check → update ghost door set ──────────
    const newGhosts = new Set<string>();
    let closestDoorBoundsId: string | null = null;
    let closestDist = Infinity;
    let closestDoorPos: THREE.Vector3 | null = null;

    for (const bounds of roomBounds) {
      const doorPos = new THREE.Vector3(
        bounds.doors.south.centerX,
        HUMAN_HEIGHT,
        bounds.doors.south.z
      );
      const dist = camera.position.distanceTo(doorPos);

      if (dist < GHOST_TRIGGER_DISTANCE) {
        const doorId = `${bounds.id}-south`;
        newGhosts.add(doorId);

        // Play sound once per approach
        if (!soundedDoors.current.has(doorId)) {
          soundedDoors.current.add(doorId);
          playDoorClick();
        }
      }

      if (dist < DOOR_GUIDE_RADIUS && dist < closestDist) {
        closestDist = dist;
        closestDoorBoundsId = bounds.id;
        closestDoorPos = doorPos;
      }
    }

    // Clear sound tracking for doors we've moved away from
    for (const id of soundedDoors.current) {
      if (!newGhosts.has(id)) soundedDoors.current.delete(id);
    }

    ghostDoorIds.current = newGhosts;

    // Track nearest door for waypoint highlight
    if (closestDoorBoundsId !== nearDoorId) setNearDoorId(closestDoorBoundsId);

    // ── 2. Camera-relative WASD movement ───────────────────────────
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const right = new THREE.Vector3();
    right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    const move = new THREE.Vector3(0, 0, 0);

    if (keys.current.w) move.add(forward.clone().multiplyScalar(WALK_SPEED));
    if (keys.current.s) move.add(forward.clone().multiplyScalar(-WALK_SPEED));
    if (keys.current.a) move.add(right.clone().multiplyScalar(-WALK_SPEED));
    if (keys.current.d) move.add(right.clone().multiplyScalar(WALK_SPEED));

    // ── 2b. Door trigger zone: gentle guidance toward door center ──
    if (closestDoorPos && closestDist < DOOR_GUIDE_DISTANCE && move.lengthSq() > 0) {
      const toDoor = closestDoorPos.clone().sub(camera.position);
      toDoor.y = 0;
      toDoor.normalize();
      const strength = DOOR_GUIDE_STRENGTH * (1 - closestDist / DOOR_GUIDE_DISTANCE);
      move.add(toDoor.multiplyScalar(strength));
    }

    if (move.lengthSq() === 0) {
      const room = getCurrentRoom(camera.position);
      const id = room?.id ?? null;
      if (id !== currentRoomId) setCurrentRoomId(id);
      return;
    }

    // ── 3. Free movement — NO collision detection ─────
    const desired = camera.position.clone().add(move);
    desired.y = HUMAN_HEIGHT;
    camera.position.copy(desired);

    // ── 4. Track current room ──────────────────────────────────────
    const room = getCurrentRoom(camera.position);
    const id = room?.id ?? null;
    if (id !== currentRoomId) setCurrentRoomId(id);
  });

  // ─── Cinematic entry complete handler ────────────────────────────
  const handleEntryComplete = useCallback(() => {
    setPhase('exploring');
  }, []);

  // ─── Home reset: return to entry overview position ───────────────
  const handleHomeReset = useCallback(() => {
    if (entryData) {
      camera.position.copy(entryData.position);
      camera.lookAt(entryData.target);
    }
  }, [entryData, camera]);

  // ─── Double-click teleport to a specific room ────────────────────
  const handleTeleportToRoom = useCallback((roomId: string) => {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;
    const bounds = roomBounds.find(b => b.id === roomId);
    if (!bounds) return;
    camera.position.set(bounds.centerX, HUMAN_HEIGHT, bounds.centerZ);
  }, [rooms, roomBounds, camera]);

  // ─── Navigate to door: straight-line, collision-free ─────────────
  const handleNavigateToDoor = useCallback((boundsId: string) => {
    const bounds = roomBounds.find(b => b.id === boundsId);
    if (!bounds) return;

    const doorCenterX = bounds.doors.south.centerX;
    const doorZ = bounds.doors.south.z;

    // Determine which side the camera is on and place target 1m in front
    const camZ = camera.position.z;
    const offsetZ = camZ > doorZ ? 1.0 : -1.0;

    const targetPos = new THREE.Vector3(doorCenterX, HUMAN_HEIGHT, doorZ + offsetZ);
    const lookAtPos = new THREE.Vector3(doorCenterX, HUMAN_HEIGHT, doorZ);

    navStart.current = camera.position.clone();
    navTarget.current = { position: targetPos, lookAt: lookAtPos };
    navProgress.current = 0;
    isNavigating.current = true;

    playDoorClick();
  }, [roomBounds, camera, playDoorClick]);

  // ─── Derived UI data ────────────────────────────────────────────
  const currentBounds = roomBounds.find(b => b.id === currentRoomId);
  const currentRoomData = rooms.find(r => r.id === currentRoomId);
  const areaM2 = currentRoomData
    ? (currentRoomData.bounds.width / 40) * (currentRoomData.bounds.height / 40)
    : 0;

  if (!isActive) return null;

  return (
    <>
      {/* Cinematic entry */}
      {phase === 'cinematic-entry' && entryData && (
        <CinematicEntry
          startPosition={entryData.position}
          targetPosition={entryData.target}
          onComplete={handleEntryComplete}
          isActive={phase === 'cinematic-entry'}
        />
      )}

      {/* PointerLockControls — ZERO angle limits for full 360° freedom */}
      {phase === 'exploring' && (
        <PointerLockControls
          ref={controlsRef}
          minPolarAngle={0}
          maxPolarAngle={Math.PI}
        />
      )}

      {/* Waypoint indicators near doors — click to navigate */}
      {phase === 'exploring' && roomBounds.map((bounds) => (
        <DoorWaypoint
          key={`wp-${bounds.id}`}
          position={[bounds.doors.south.centerX, 0, bounds.doors.south.z]}
          isNearby={nearDoorId === bounds.id}
          onClick={() => handleNavigateToDoor(bounds.id)}
        />
      ))}

      {/* Guided floor paths between rooms */}
      {phase === 'exploring' && guidePaths.map((points, i) => (
        <PathWaypoints key={`path-${i}`} points={points} />
      ))}

      {/* Current room label — double-click to teleport */}
      {currentBounds && currentRoomData && (
        <RoomLabel3D
          roomType={currentRoomData.type}
          areaM2={areaM2}
          position={[currentBounds.centerX, HUMAN_HEIGHT + 1.5, currentBounds.centerZ]}
          onDoubleClick={() => handleTeleportToRoom(currentRoomData.id)}
        />
      )}

      {/* Home reset icon */}
      {phase === 'exploring' && (
        <WalkthroughHUD onHomeReset={handleHomeReset} />
      )}
    </>
  );
}
