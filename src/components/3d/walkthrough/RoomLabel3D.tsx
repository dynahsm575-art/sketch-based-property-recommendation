import { Html } from '@react-three/drei';
import { HUMAN_HEIGHT } from '../constants';
import { ROOM_LABELS, RoomType } from '@/types/floorplan';

interface RoomLabel3DProps {
  roomType: RoomType;
  areaM2: number;
  position: [number, number, number];
  onDoubleClick: () => void;
}

/**
 * Floating room label in 3D space. Double-click to teleport.
 */
export function RoomLabel3D({ roomType, areaM2, position, onDoubleClick }: RoomLabel3DProps) {
  return (
    <Html position={position} center distanceFactor={6}>
      <div
        onDoubleClick={onDoubleClick}
        className="bg-gradient-to-r from-primary/90 to-purple-600/90 backdrop-blur-sm border border-white/20 px-4 py-2 rounded-xl shadow-lg cursor-pointer select-none hover:scale-105 transition-transform"
      >
        <span className="text-base font-semibold text-primary-foreground whitespace-nowrap drop-shadow-md">
          {ROOM_LABELS[roomType]}
        </span>
        <span className="text-xs text-primary-foreground/80 ml-2 whitespace-nowrap">
          {areaM2.toFixed(1)} m²
        </span>
      </div>
    </Html>
  );
}
