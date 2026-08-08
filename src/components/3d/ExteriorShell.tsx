import { useMemo } from 'react';
import { FloorPlan } from '@/types/floorplan';
import { SCALE, WALL_HEIGHT, WALL_THICKNESS } from './constants';
import * as THREE from 'three';

interface ExteriorShellProps {
  floorPlan: FloorPlan;
  showRoof?: boolean;
}

export function ExteriorShell({ floorPlan, showRoof = true }: ExteriorShellProps) {
  const exteriorBounds = useMemo(() => {
    if (floorPlan.rooms.length === 0) return null;

    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    
    for (const room of floorPlan.rooms) {
      const x1 = room.bounds.x * SCALE - 10;
      const z1 = room.bounds.y * SCALE - 10;
      const x2 = (room.bounds.x + room.bounds.width) * SCALE - 10;
      const z2 = (room.bounds.y + room.bounds.height) * SCALE - 10;
      
      minX = Math.min(minX, x1);
      minZ = Math.min(minZ, z1);
      maxX = Math.max(maxX, x2);
      maxZ = Math.max(maxZ, z2);
    }

    return { minX, minZ, maxX, maxZ };
  }, [floorPlan.rooms]);

  if (!exteriorBounds) return null;

  const { minX, minZ, maxX, maxZ } = exteriorBounds;
  const width = maxX - minX + WALL_THICKNESS * 2;
  const depth = maxZ - minZ + WALL_THICKNESS * 2;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;

  // Exterior material - Light grey travertine stone
  const exteriorMaterial = (
    <meshStandardMaterial 
      color="#d4cfc9" 
      roughness={0.75} 
      metalness={0.02}
    />
  );

  return (
    <group>
      {/* Roof parapet / ledge */}
      {showRoof && (
        <>
          <mesh position={[centerX, WALL_HEIGHT + 0.15, centerZ]} castShadow receiveShadow>
            <boxGeometry args={[width + 0.2, 0.3, depth + 0.2]} />
            <meshStandardMaterial color="#b8b0a8" roughness={0.6} />
          </mesh>

          {/* Decorative cornice under parapet */}
          <mesh position={[centerX, WALL_HEIGHT + 0.02, centerZ]} castShadow>
            <boxGeometry args={[width + 0.15, 0.08, depth + 0.15]} />
            <meshStandardMaterial color="#c5bdb5" roughness={0.65} />
          </mesh>
        </>
      )}

      {/* Entrance step - positioned at front */}
      <mesh position={[centerX, 0.05, maxZ + 0.3]} receiveShadow castShadow>
        <boxGeometry args={[1.2, 0.1, 0.6]} />
        <meshStandardMaterial color="#8b8580" roughness={0.8} />
      </mesh>
      <mesh position={[centerX, 0.15, maxZ + 0.6]} receiveShadow castShadow>
        <boxGeometry args={[1.4, 0.1, 0.6]} />
        <meshStandardMaterial color="#9a9590" roughness={0.8} />
      </mesh>

      {/* Window decorative frames on exterior walls */}
      {floorPlan.rooms.map((room, idx) => {
        const roomCenterX = (room.bounds.x + room.bounds.width / 2) * SCALE - 10;
        const roomCenterZ = (room.bounds.y + room.bounds.height / 2) * SCALE - 10;
        
        // Check if room has exterior wall
        const hasNorthWall = room.bounds.y * SCALE - 10 <= minZ + 0.1;
        const hasSouthWall = (room.bounds.y + room.bounds.height) * SCALE - 10 >= maxZ - 0.1;
        const hasWestWall = room.bounds.x * SCALE - 10 <= minX + 0.1;
        const hasEastWall = (room.bounds.x + room.bounds.width) * SCALE - 10 >= maxX - 0.1;

        return (
          <group key={room.id}>
            {/* Window frames on exterior walls */}
            {hasNorthWall && (
              <WindowFrame 
                position={[roomCenterX, WALL_HEIGHT / 2, minZ - WALL_THICKNESS / 2 - 0.01]} 
                rotation={[0, 0, 0]}
              />
            )}
            {hasSouthWall && (
              <WindowFrame 
                position={[roomCenterX, WALL_HEIGHT / 2, maxZ + WALL_THICKNESS / 2 + 0.01]} 
                rotation={[0, Math.PI, 0]}
              />
            )}
          </group>
        );
      })}
    </group>
  );
}

function WindowFrame({ position, rotation }: { position: [number, number, number]; rotation: [number, number, number] }) {
  return (
    <group position={position} rotation={rotation}>
      {/* Window frame */}
      <mesh castShadow>
        <boxGeometry args={[0.9, 1.2, 0.08]} />
        <meshStandardMaterial color="#e8e0d8" roughness={0.6} />
      </mesh>
      {/* Window glass */}
      <mesh position={[0, 0, 0.03]}>
        <boxGeometry args={[0.75, 1.0, 0.02]} />
        <meshStandardMaterial 
          color="#87ceeb" 
          transparent 
          opacity={0.3} 
          roughness={0.05}
          metalness={0.1}
        />
      </mesh>
      {/* Window sill */}
      <mesh position={[0, -0.65, 0.06]} castShadow>
        <boxGeometry args={[1.0, 0.06, 0.15]} />
        <meshStandardMaterial color="#d4cfc9" roughness={0.7} />
      </mesh>
    </group>
  );
}
