import { useRef, useState, useEffect, useCallback } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { HUMAN_HEIGHT } from '../constants';

interface CinematicEntryProps {
  startPosition: THREE.Vector3;
  targetPosition: THREE.Vector3;
  onComplete: () => void;
  isActive: boolean;
}

// Smooth easing function (ease-in-out cubic)
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function CinematicEntry({ startPosition, targetPosition, onComplete, isActive }: CinematicEntryProps) {
  const { camera } = useThree();
  const progress = useRef(0);
  const duration = 3.5; // seconds
  const hasStarted = useRef(false);

  // Intermediate point for a smooth arc (slightly elevated)
  const midPoint = useRef(
    new THREE.Vector3(
      (startPosition.x + targetPosition.x) / 2,
      HUMAN_HEIGHT + 1.5,
      (startPosition.z + targetPosition.z) / 2 + 1
    )
  );

  useEffect(() => {
    if (isActive && !hasStarted.current) {
      hasStarted.current = true;
      progress.current = 0;
      camera.position.copy(startPosition);
      camera.lookAt(targetPosition);
    }
  }, [isActive, camera, startPosition, targetPosition]);

  useFrame((_, delta) => {
    if (!isActive || progress.current >= 1) return;

    progress.current = Math.min(progress.current + delta / duration, 1);
    const t = easeInOutCubic(progress.current);

    // Quadratic bezier curve for smooth arc entry
    const p0 = startPosition;
    const p1 = midPoint.current;
    const p2 = targetPosition;

    const x = (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x;
    const y = (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y;
    const z = (1 - t) * (1 - t) * p0.z + 2 * (1 - t) * t * p1.z + t * t * p2.z;

    camera.position.set(x, y, z);

    // Smoothly look at target
    const lookTarget = new THREE.Vector3(
      targetPosition.x,
      HUMAN_HEIGHT,
      targetPosition.z - 1
    );
    camera.lookAt(lookTarget);

    if (progress.current >= 1) {
      camera.position.set(targetPosition.x, HUMAN_HEIGHT, targetPosition.z);
      onComplete();
    }
  });

  return null;
}
