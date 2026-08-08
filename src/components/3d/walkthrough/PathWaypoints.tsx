import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface PathWaypointsProps {
  /** Ordered list of [x, z] positions forming a path on the floor */
  points: [number, number][];
}

/**
 * Subtle glowing dots on the floor forming a path between rooms.
 * Each dot pulses in sequence to create a "follow me" effect.
 */
export function PathWaypoints({ points }: PathWaypointsProps) {
  const groupRef = useRef<THREE.Group>(null);
  const time = useRef(0);

  useFrame((_, delta) => {
    time.current += delta;
    if (!groupRef.current) return;

    groupRef.current.children.forEach((child, i) => {
      const mesh = child as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      // Sequential pulse: each dot lights up in order
      const phase = (time.current * 1.5 - i * 0.4) % (points.length * 0.4);
      const brightness = phase >= 0 && phase < 0.6 ? 0.8 : 0.2;
      mat.emissiveIntensity = brightness;
      mat.opacity = 0.3 + brightness * 0.4;
    });
  });

  if (points.length < 2) return null;

  return (
    <group ref={groupRef}>
      {points.map(([x, z], i) => (
        <mesh
          key={i}
          position={[x, 0.02, z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <circleGeometry args={[0.06, 16]} />
          <meshStandardMaterial
            color="#34d399"
            emissive="#34d399"
            emissiveIntensity={0.2}
            transparent
            opacity={0.3}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}
