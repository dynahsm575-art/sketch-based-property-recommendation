import { useMemo, useState, useCallback } from 'react';
import { Room, RoomType, FloorMaterial, WallMaterial, WallColor, WALL_COLOR_PALETTE, ROOM_LABELS, Theme } from '@/types/floorplan';
import { SCALE, WALL_HEIGHT, WALL_THICKNESS, BASEBOARD_HEIGHT, WALL_CAP_HEIGHT, DOOR_WIDTH, LightingMode } from './constants';
import { Furniture3D } from './Furniture3D';
import { Door3D } from './Door3D';
import { Html } from '@react-three/drei';

interface Room3DProps {
  room: Room;
  hideCeiling?: boolean;
  floorMaterial: FloorMaterial;
  wallMaterial: WallMaterial;
  wallColor: WallColor;
  lightingMode: LightingMode;
  isSelected?: boolean;
  onSelect?: (roomId: string) => void;
  enhancedMode?: boolean;
  selectedFurnitureId?: string | null;
  onSelectFurniture?: (furnitureId: string | null) => void;
  onDoorOpenStart?: () => void;
  theme?: Theme;
}

// Wall component with thickness, caps, and baseboards - reduced specular/glare
function WallWithDetails({ 
  position, 
  size, 
  color, 
  isWoodPanel,
  hasDoorOpening = false,
  enhancedMode = false
}: {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  isWoodPanel: boolean;
  hasDoorOpening?: boolean;
  enhancedMode?: boolean;
}) {
  const [width, height, depth] = size;
  const isVertical = depth > width;

  // Matte dark finish - no gloss, no specular
  const wallRoughness = isWoodPanel ? 0.85 : 0.98;
  const wallMetalness = 0;

  if (hasDoorOpening) {
    const doorWidth = DOOR_WIDTH;
    const doorHeight = 2.2;
    const sideWidth = (width - doorWidth) / 2;
    
    return (
      <group position={[position[0], height / 2, position[2]]}>
        {/* Left side of door */}
        <mesh position={[-(width / 2 - sideWidth / 2), 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[sideWidth, height, depth]} />
          <meshStandardMaterial 
            color={color} 
            roughness={wallRoughness}
            metalness={wallMetalness}
          />
        </mesh>
        
        {/* Right side of door */}
        <mesh position={[(width / 2 - sideWidth / 2), 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[sideWidth, height, depth]} />
          <meshStandardMaterial 
            color={color} 
            roughness={wallRoughness}
            metalness={wallMetalness}
          />
        </mesh>
        
        {/* Top of door */}
        <mesh position={[0, (height - (height - doorHeight)) / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[doorWidth, height - doorHeight, depth]} />
          <meshStandardMaterial 
            color={color} 
            roughness={wallRoughness}
            metalness={wallMetalness}
          />
        </mesh>

        {/* Wall cap (crown molding) - darkened */}
        <mesh position={[0, height / 2 + WALL_CAP_HEIGHT / 2, 0]} castShadow>
          <boxGeometry args={[width + 0.02, WALL_CAP_HEIGHT, depth + 0.02]} />
          <meshStandardMaterial color="#c8c0b8" roughness={0.9} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={[position[0], height / 2, position[2]]}>
      {/* Main wall body */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial 
          color={color} 
          roughness={wallRoughness}
          metalness={wallMetalness}
        />
      </mesh>

      {/* Wall cap (crown molding) - darkened */}
      <mesh position={[0, height / 2 + WALL_CAP_HEIGHT / 2, 0]} castShadow>
        <boxGeometry args={[width + 0.02, WALL_CAP_HEIGHT, depth + 0.02]} />
        <meshStandardMaterial color="#c8c0b8" roughness={0.9} />
      </mesh>

      {/* Baseboard - dark wood */}
      <mesh position={[0, -height / 2 + BASEBOARD_HEIGHT / 2, isVertical ? 0 : (depth / 2 + 0.01)]} castShadow>
        <boxGeometry args={[width + 0.02, BASEBOARD_HEIGHT, isVertical ? depth + 0.02 : 0.02]} />
        <meshStandardMaterial color="#2e2418" roughness={0.85} />
      </mesh>
      {!isVertical && (
        <mesh position={[0, -height / 2 + BASEBOARD_HEIGHT / 2, -(depth / 2 + 0.01)]} castShadow>
          <boxGeometry args={[width + 0.02, BASEBOARD_HEIGHT, 0.02]} />
          <meshStandardMaterial color="#2e2418" roughness={0.85} />
        </mesh>
      )}
    </group>
  );
}

// Bathroom fixtures
function BathroomFixtures({ width, depth }: { width: number; depth: number }) {
  return (
    <group>
      {/* Mirror */}
      <mesh position={[0, 1.6, -depth / 2 + 0.1]} castShadow>
        <boxGeometry args={[0.6, 0.8, 0.02]} />
        <meshStandardMaterial color="#e0e8f0" roughness={0.05} metalness={0.9} />
      </mesh>
      {/* Mirror frame */}
      <mesh position={[0, 1.6, -depth / 2 + 0.09]}>
        <boxGeometry args={[0.65, 0.85, 0.01]} />
        <meshStandardMaterial color="#4a3728" roughness={0.6} />
      </mesh>
    </group>
  );
}

// Kitchen fixtures
function KitchenFixtures({ width, depth }: { width: number; depth: number }) {
  return (
    <group>
      {/* Countertop along back wall */}
      <mesh position={[0, 0.9, -depth / 2 + 0.3]} receiveShadow castShadow>
        <boxGeometry args={[width * 0.9, 0.04, 0.6]} />
        <meshStandardMaterial color="#e8e4e1" roughness={0.1} metalness={0.15} />
      </mesh>
      {/* Base cabinets */}
      <mesh position={[0, 0.43, -depth / 2 + 0.3]} receiveShadow castShadow>
        <boxGeometry args={[width * 0.9, 0.86, 0.55]} />
        <meshStandardMaterial color="#e8e0d8" roughness={0.7} />
      </mesh>
    </group>
  );
}

// Theme visual palettes — only applied when user hasn't customized
const THEME_PALETTE: Record<Theme, { floor: string; wall: string; floorRoughness: number; floorMetalness: number }> = {
  modern:  { floor: '#D8D6D2', wall: '#F2F2F0', floorRoughness: 0.35, floorMetalness: 0.1 },
  classic: { floor: '#A67C52', wall: '#E8DCC4', floorRoughness: 0.55, floorMetalness: 0.02 },
  minimal: { floor: '#EDEAE4', wall: '#FAFAF7', floorRoughness: 0.4,  floorMetalness: 0.05 },
  luxury:  { floor: '#1a1612', wall: '#15110d', floorRoughness: 0.18, floorMetalness: 0.35 },
};

function getFloorMaterial(type: RoomType, material: FloorMaterial, enhancedMode: boolean, theme?: Theme) {
  const materialProps = {
    'warm-oak': { color: '#A67C52', roughness: enhancedMode ? 0.35 : 0.45, metalness: enhancedMode ? 0.06 : 0.03 },
    'white-marble': { color: '#E8E5E0', roughness: enhancedMode ? 0.06 : 0.1, metalness: enhancedMode ? 0.15 : 0.1 },
    'polished-porcelain': { color: '#DDD9D4', roughness: enhancedMode ? 0.1 : 0.15, metalness: enhancedMode ? 0.1 : 0.08 },
  };

  const props = materialProps[material];

  // Apply theme tint when material is at default warm-oak (heuristic: user hasn't customized)
  if (theme && type !== 'bathroom') {
    const t = THEME_PALETTE[theme];
    return <meshStandardMaterial color={t.floor} roughness={t.floorRoughness} metalness={t.floorMetalness} />;
  }

  switch (type) {
    case 'bathroom':
      return <meshStandardMaterial color={'#D9D9D9'} roughness={0.2} metalness={0.05} />;
    default:
      return <meshStandardMaterial color={props.color} roughness={props.roughness} metalness={props.metalness} />;
  }
}

function getWallColor(type: RoomType, material: WallMaterial, wallColor: WallColor, theme?: Theme): string {
  if (material === 'wood-paneling') {
    return '#5a3e1a';
  }

  if (wallColor !== 'default') {
    return WALL_COLOR_PALETTE[wallColor];
  }

  if (theme) {
    return THEME_PALETTE[theme].wall;
  }

  // Soft off-white / muted neutral tones
  switch (type) {
    case 'bedroom':  return '#E8E4DF';
    case 'living':   return '#F0EBE3';
    case 'kitchen':  return '#EDEBE6';
    case 'bathroom': return '#E5EAEA';
    case 'office':   return '#E8EBE6';
    case 'dining':   return '#EDE8E3';
    default:         return '#F5F5F5';
  }
}

export function Room3D({ 
  room, 
  hideCeiling, 
  floorMaterial, 
  wallMaterial,
  wallColor,
  lightingMode,
  isSelected,
  onSelect,
  enhancedMode = false,
  selectedFurnitureId,
  onSelectFurniture,
  onDoorOpenStart,
  theme
}: Room3DProps) {
  const { bounds, type, furniture } = room;
  const [openDoors, setOpenDoors] = useState<Set<string>>(new Set());
  
  const centerX = (bounds.x + bounds.width / 2) * SCALE;
  const centerZ = (bounds.y + bounds.height / 2) * SCALE;
  const width = bounds.width * SCALE;
  const depth = bounds.height * SCALE;

  const floorMat = useMemo(() => getFloorMaterial(type, floorMaterial, enhancedMode, theme), [type, floorMaterial, enhancedMode, theme]);
  const wallColorValue = useMemo(() => getWallColor(type, wallMaterial, wallColor, theme), [type, wallMaterial, wallColor, theme]);

  const handleClick = useCallback((e: any) => {
    e.stopPropagation();
    onSelect?.(room.id);
  }, [room.id, onSelect]);

  const handleDoorOpenChange = useCallback((doorId: string, isOpen: boolean) => {
    setOpenDoors(prev => {
      const next = new Set(prev);
      if (isOpen) {
        next.add(doorId);
      } else {
        next.delete(doorId);
      }
      return next;
    });
  }, []);

  const handleFurnitureClick = useCallback((e: any, furnitureId: string) => {
    e.stopPropagation();
    onSelectFurniture?.(furnitureId);
  }, [onSelectFurniture]);

  const hasDoorOnSouth = true;

  // Calculate area in square meters (40px = 1m)
  const areaM2 = (bounds.width / 40) * (bounds.height / 40);

  return (
    <group position={[centerX - 10, 0, centerZ - 10]} onClick={handleClick}>
      {/* Selection indicator */}
      {isSelected && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <planeGeometry args={[width + 0.1, depth + 0.1]} />
            <meshBasicMaterial color="#3b82f6" transparent opacity={0.2} />
          </mesh>
          <Html position={[0, WALL_HEIGHT + 0.5, 0]} center>
            <div className="bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-sm font-medium shadow-lg whitespace-nowrap">
              Editing: {ROOM_LABELS[type]}
            </div>
          </Html>
        </>
      )}

      {/* Room label with area - always visible */}
      <Html position={[0, 0.3, 0]} center>
        <div className="pointer-events-none text-center">
          <div className="text-white text-sm font-medium drop-shadow-lg bg-black/40 px-2 py-1 rounded">
            {ROOM_LABELS[type]}
          </div>
          <div className="text-blue-300 text-xs font-medium drop-shadow-lg bg-black/30 px-2 py-0.5 rounded mt-0.5">
            {areaM2.toFixed(1)} m²
          </div>
        </div>
      </Html>

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        {floorMat}
      </mesh>

      {/* Walls with 15cm thickness — inset slightly to eliminate joint seams */}
      <WallWithDetails 
        position={[0, 0, -depth / 2]} 
        size={[width + WALL_THICKNESS, WALL_HEIGHT, WALL_THICKNESS]} 
        color={wallColorValue}
        isWoodPanel={wallMaterial === 'wood-paneling'}
        enhancedMode={enhancedMode}
      />
      <WallWithDetails 
        position={[0, 0, depth / 2]} 
        size={[width + WALL_THICKNESS, WALL_HEIGHT, WALL_THICKNESS]} 
        color={wallColorValue}
        isWoodPanel={wallMaterial === 'wood-paneling'}
        hasDoorOpening={hasDoorOnSouth}
        enhancedMode={enhancedMode}
      />
      <WallWithDetails 
        position={[-width / 2, 0, 0]} 
        size={[WALL_THICKNESS, WALL_HEIGHT, depth + WALL_THICKNESS]} 
        color={wallColorValue}
        isWoodPanel={wallMaterial === 'wood-paneling'}
        enhancedMode={enhancedMode}
      />
      <WallWithDetails 
        position={[width / 2, 0, 0]} 
        size={[WALL_THICKNESS, WALL_HEIGHT, depth + WALL_THICKNESS]} 
        color={wallColorValue}
        isWoodPanel={wallMaterial === 'wood-paneling'}
        enhancedMode={enhancedMode}
      />

      {/* Door on south wall */}
      <Door3D 
        position={[0, 0, depth / 2]}
        wallDirection="z"
        doorId={`${room.id}-south`}
        onOpenChange={(isOpen) => handleDoorOpenChange('south', isOpen)}
        onDoorOpenStart={onDoorOpenStart}
      />

      {/* Ceiling - matte dark */}
      {!hideCeiling && (
        <mesh position={[0, WALL_HEIGHT, 0]} receiveShadow>
          <boxGeometry args={[width, 0.08, depth]} />
          <meshStandardMaterial color="#d8d4d0" roughness={0.98} />
        </mesh>
      )}

      {/* Auto-spawn bathroom/kitchen fixtures */}
      {type === 'bathroom' && <BathroomFixtures width={width} depth={depth} />}
      {type === 'kitchen' && <KitchenFixtures width={width} depth={depth} />}

      {/* Furniture with selection support */}
      {furniture.map((item) => (
        <Furniture3D 
          key={`${item.id}-${item.variant ?? 'def'}-${theme ?? 'modern'}`}
          furniture={item} 
          roomCenter={{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }}
          roomType={type}
          isSelected={selectedFurnitureId === item.id}
          onClick={(e) => handleFurnitureClick(e, item.id)}
          theme={theme}
        />
      ))}
    </group>
  );
}
