import { useRef, useEffect } from 'react';
import { Room } from '@/types/floorplan';
import { SCALE, WALL_HEIGHT, LightingMode } from './constants';
import * as THREE from 'three';

interface RoomLightingProps {
  room: Room;
  mode: LightingMode;
}

// Ceiling lamp component for night mode
function CeilingLamp({ position, intensity = 1 }: { position: [number, number, number]; intensity?: number }) {
  return (
    <group position={position}>
      {/* Lamp fixture */}
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[0.15, 0.2, 0.1, 16]} />
        <meshStandardMaterial color="#2a2a2a" metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Light bulb glow */}
      <mesh position={[0, -0.12, 0]}>
        <sphereGeometry args={[0.08, 16, 16]} />
        <meshStandardMaterial 
          color="#fff8e0" 
          emissive="#fff5d0" 
          emissiveIntensity={intensity * 2}
        />
      </mesh>
      {/* Point light */}
      <pointLight
        position={[0, -0.2, 0]}
        intensity={intensity * 1.5}
        color="#fff5e0"
        distance={6}
        decay={2}
        castShadow
        shadow-mapSize={[512, 512]}
      />
    </group>
  );
}

// Spotlight component for night mode
function Spotlight({ position, target, intensity = 1 }: { 
  position: [number, number, number]; 
  target: [number, number, number];
  intensity?: number;
}) {
  const spotlightRef = useRef<THREE.SpotLight>(null);
  const targetRef = useRef<THREE.Object3D>(null);

  useEffect(() => {
    if (spotlightRef.current && targetRef.current) {
      spotlightRef.current.target = targetRef.current;
    }
  }, []);

  return (
    <>
      <spotLight
        ref={spotlightRef}
        position={position}
        intensity={intensity * 2}
        color="#fffae0"
        angle={Math.PI / 6}
        penumbra={0.5}
        distance={10}
        decay={2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0001}
      />
      <object3D ref={targetRef} position={target} />
    </>
  );
}

export function RoomLighting({ room, mode }: RoomLightingProps) {
  const centerX = (room.bounds.x + room.bounds.width / 2) * SCALE - 10;
  const centerZ = (room.bounds.y + room.bounds.height / 2) * SCALE - 10;

  if (mode === 'day') {
    return (
      <>
        {/* Warm ambient fill per room */}
        <pointLight
          position={[centerX, 2.5, centerZ]}
          intensity={0.35}
          color="#FFF0D8"
          distance={8}
          decay={2}
        />
        {/* Soft directional fill for depth */}
        <spotLight
          position={[centerX, WALL_HEIGHT - 0.2, centerZ]}
          intensity={0.5}
          color="#FFF5E8"
          angle={Math.PI / 3}
          penumbra={0.9}
          distance={6}
          decay={2}
        />
      </>
    );
  }

  // Night mode with ceiling lamps + warm spotlights
  return (
    <>
      <CeilingLamp position={[centerX, WALL_HEIGHT - 0.1, centerZ]} intensity={1.2} />
      {/* Warm accent spotlights */}
      <Spotlight 
        position={[centerX - 0.8, WALL_HEIGHT - 0.2, centerZ - 0.8]} 
        target={[centerX - 0.8, 0, centerZ - 0.8]}
        intensity={0.6}
      />
      <Spotlight 
        position={[centerX + 0.8, WALL_HEIGHT - 0.2, centerZ + 0.8]} 
        target={[centerX + 0.8, 0, centerZ + 0.8]}
        intensity={0.6}
      />
    </>
  );
}
