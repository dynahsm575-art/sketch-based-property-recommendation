import { useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { DOOR_FEEDBACK_RADIUS, DOOR_WIDTH, DOOR_HEIGHT } from './constants';

/** Distance at which door fully opens + enters ghost mode */
const GHOST_TRIGGER = 2.0;

interface Door3DProps {
  position: [number, number, number];
  rotation?: number;
  wallDirection: 'x' | 'z';
  doorId?: string;
  onOpenChange?: (isOpen: boolean) => void;
  onDoorOpenStart?: () => void;
}

export function Door3D({ position, rotation = 0, wallDirection, doorId, onOpenChange, onDoorOpenStart }: Door3DProps) {
  const doorRef = useRef<THREE.Group>(null);
  const handleRef = useRef<THREE.Mesh>(null);
  const [doorAngle, setDoorAngle] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isFeedback, setIsFeedback] = useState(false);
  const [ghostOpacity, setGhostOpacity] = useState(1);
  const targetAngle = useRef(0);
  const worldPos = useRef(new THREE.Vector3());
  const feedbackTime = useRef(0);
  const hasPlayedSound = useRef(false);
  const { camera } = useThree();

  useFrame((_, delta) => {
    if (!doorRef.current) return;

    // World-space distance check
    doorRef.current.getWorldPosition(worldPos.current);
    const distance = camera.position.distanceTo(worldPos.current);

    // ── Feedback zone (handle shake/glow) ──
    const inFeedback = distance < DOOR_FEEDBACK_RADIUS && distance >= GHOST_TRIGGER;
    if (inFeedback !== isFeedback) setIsFeedback(inFeedback);

    if (inFeedback && handleRef.current) {
      feedbackTime.current += delta * 12;
      handleRef.current.rotation.z = Math.sin(feedbackTime.current) * 0.04;
    } else if (handleRef.current) {
      handleRef.current.rotation.z = 0;
      feedbackTime.current = 0;
    }

    // ── Ghost mode: open door + fade to 0.3 opacity ──
    const shouldOpen = distance < GHOST_TRIGGER;

    if (shouldOpen !== isOpen) {
      setIsOpen(shouldOpen);
      onOpenChange?.(shouldOpen);
      if (shouldOpen && !hasPlayedSound.current) {
        hasPlayedSound.current = true;
        onDoorOpenStart?.();
      }
      if (!shouldOpen) hasPlayedSound.current = false;
    }

    targetAngle.current = shouldOpen ? Math.PI / 2 : 0;

    // Smooth rotation
    const angleDiff = targetAngle.current - doorAngle;
    if (Math.abs(angleDiff) > 0.01) {
      setDoorAngle(prev => prev + angleDiff * 0.08);
    }

    // Ghost opacity: 0.3 when open, 1.0 when closed
    const targetOpacity = shouldOpen ? 0.3 : 1;
    const opDiff = targetOpacity - ghostOpacity;
    if (Math.abs(opDiff) > 0.01) {
      setGhostOpacity(prev => prev + opDiff * 0.1);
    }
  });

  const isTransparent = ghostOpacity < 0.99;

  return (
    <group ref={doorRef} position={position}>
      {/* Door frame */}
      <mesh position={[0, DOOR_HEIGHT / 2, 0]}>
        <boxGeometry args={[DOOR_WIDTH + 0.1, DOOR_HEIGHT + 0.1, 0.08]} />
        <meshStandardMaterial color="#4a3728" roughness={0.7} />
      </mesh>

      {/* Rotating door panel — hinged on left side */}
      <group position={[-DOOR_WIDTH / 2, 0, 0]} rotation={[0, doorAngle * (wallDirection === 'z' ? 1 : -1), 0]}>
        <mesh position={[DOOR_WIDTH / 2, DOOR_HEIGHT / 2, 0]} castShadow>
          <boxGeometry args={[DOOR_WIDTH, DOOR_HEIGHT, 0.05]} />
          <meshStandardMaterial
            color="#8b6914"
            roughness={0.6}
            transparent={isTransparent}
            opacity={ghostOpacity}
          />
        </mesh>

        {/* Panel details */}
        {[-0.5, 0.2].map((y, i) => (
          <mesh key={i} position={[DOOR_WIDTH / 2, DOOR_HEIGHT * (0.5 + y * 0.3), 0.03]} castShadow>
            <boxGeometry args={[DOOR_WIDTH * 0.35, DOOR_HEIGHT * 0.25, 0.02]} />
            <meshStandardMaterial
              color="#7a5a10"
              roughness={0.7}
              transparent={isTransparent}
              opacity={ghostOpacity}
            />
          </mesh>
        ))}

        {/* Handle with feedback glow */}
        <mesh
          ref={handleRef}
          position={[DOOR_WIDTH * 0.85, DOOR_HEIGHT * 0.5, 0.05]}
          castShadow
        >
          <boxGeometry args={[0.02, 0.12, 0.04]} />
          <meshStandardMaterial
            color={isFeedback ? "#e0c060" : "#c0c0c0"}
            metalness={0.8}
            roughness={0.2}
            emissive={isFeedback ? "#e0c060" : "#000000"}
            emissiveIntensity={isFeedback ? 0.5 : 0}
          />
        </mesh>
      </group>
    </group>
  );
}
