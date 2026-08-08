import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface DoorWaypointProps {
  position: [number, number, number];
  isNearby: boolean;
  onClick?: () => void;
}

/**
 * Subtle glowing floor indicator near door frames to guide navigation.
 * Pulses gently when the camera is nearby. Clickable to navigate to the door.
 */
export function DoorWaypoint({ position, isNearby, onClick }: DoorWaypointProps) {
  const ringRef = useRef<THREE.Mesh>(null);
  const arrowRef = useRef<THREE.Group>(null);
  const glowRef = useRef<THREE.PointLight>(null);
  const time = useRef(0);

  useFrame((_, delta) => {
    time.current += delta;

    const pulse = 0.5 + Math.sin(time.current * 2) * 0.3;
    
    if (ringRef.current) {
      const mat = ringRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = isNearby ? pulse * 1.5 : pulse * 0.4;
      mat.opacity = isNearby ? 0.7 : 0.3;
    }

    if (arrowRef.current) {
      arrowRef.current.position.y = 0.05 + Math.sin(time.current * 3) * 0.02;
      arrowRef.current.rotation.y = time.current * 0.5;
    }

    if (glowRef.current) {
      glowRef.current.intensity = isNearby ? pulse * 0.8 : pulse * 0.2;
    }
  });

  return (
    <group position={position} onClick={(e) => { e.stopPropagation(); onClick?.(); }}>
      {/* Clickable hit area - invisible larger disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.4]}>
        <circleGeometry args={[0.5, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Ground ring indicator */}
      <mesh 
        ref={ringRef} 
        rotation={[-Math.PI / 2, 0, 0]} 
        position={[0, 0.02, 0.4]}
      >
        <ringGeometry args={[0.15, 0.25, 24]} />
        <meshStandardMaterial
          color="#60a5fa"
          emissive="#60a5fa"
          emissiveIntensity={0.4}
          transparent
          opacity={0.3}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Small directional arrow pointing toward door */}
      <group ref={arrowRef} position={[0, 0.05, 0.4]}>
        <mesh rotation={[-Math.PI / 2, 0, Math.PI]}>
          <coneGeometry args={[0.08, 0.15, 3]} />
          <meshStandardMaterial
            color="#60a5fa"
            emissive="#60a5fa"
            emissiveIntensity={0.6}
            transparent
            opacity={0.5}
          />
        </mesh>
      </group>

      {/* Soft point light glow */}
      <pointLight
        ref={glowRef}
        position={[0, 0.15, 0.4]}
        color="#60a5fa"
        intensity={0.2}
        distance={2}
        decay={2}
      />
    </group>
  );
}
