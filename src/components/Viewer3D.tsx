import { useRef, useState, useCallback, useMemo, useEffect } from 'react';
import { useDoorSound } from './3d/walkthrough/useDoorSound';
import { Canvas, useFrame, useThree, ThreeEvent } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Environment, ContactShadows, SoftShadows, Sky, Stars, Html } from '@react-three/drei';
import { EffectComposer, Vignette, BrightnessContrast, Bloom, SMAA } from '@react-three/postprocessing';
import { motion, AnimatePresence } from 'framer-motion';
import * as THREE from 'three';
import { FloorPlan, FloorMaterial, WallMaterial, WallColor, ROOM_LABELS, WALL_COLOR_PALETTE, FurnitureType, Furniture, FURNITURE_SIZES } from '@/types/floorplan';
import { Play, Eye, EyeOff, X, Sun, Moon, Palette, Check, Trash2, Footprints, Home, Volume2, VolumeX } from 'lucide-react';
import { useAmbientSound } from './3d/useAmbientSound';
import { SCALE, LightingMode, HUMAN_HEIGHT } from './3d/constants';
import { Room3D } from './3d/Room3D';
import { RoomLighting } from './3d/RoomLighting';
import { ExteriorShell } from './3d/ExteriorShell';
import { WalkthroughController } from './3d/WalkthroughController';
import { AIRenderOverlay } from './3d/AIRenderOverlay';
import { Furniture3D } from './3d/Furniture3D';

interface Viewer3DProps {
  floorPlan: FloorPlan;
  isWalkthrough: boolean;
  onToggleWalkthrough: () => void;
  activeFurnitureTool?: string | null;
  activeVariant?: string;
  onPlaceFurniture?: (roomId: string, furnitureType: FurnitureType, position: { x: number; y: number }) => void;
  onDeleteFurniture?: (roomId: string, furnitureId: string) => void;
  onSelectFurniture?: (roomId: string | null, furnitureId: string | null) => void;
  selectedFurniture?: { roomId: string; furnitureId: string } | null;
}

// Unified orbit controls + smooth camera transitions on roof toggle.
// Uses an imperative ref to OrbitControls so we can animate target+position
// without fighting user input — animation only runs briefly on toggle.
function SceneCamera({
  showRoof,
  floorPlan,
  isWalkthrough,
  showOrbitIntro,
  onIntroComplete,
}: {
  showRoof: boolean;
  floorPlan: FloorPlan;
  isWalkthrough: boolean;
  showOrbitIntro: boolean;
  onIntroComplete: () => void;
}) {
  const controlsRef = useRef<any>(null);
  const { camera } = useThree();

  // Compute apartment center + span
  const { center, span } = useMemo(() => {
    if (!floorPlan.rooms.length) {
      return { center: new THREE.Vector3(0, 0, 0), span: 20 };
    }
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const r of floorPlan.rooms) {
      const x1 = r.bounds.x * SCALE - 10;
      const z1 = r.bounds.y * SCALE - 10;
      const x2 = (r.bounds.x + r.bounds.width) * SCALE - 10;
      const z2 = (r.bounds.y + r.bounds.height) * SCALE - 10;
      minX = Math.min(minX, x1); minZ = Math.min(minZ, z1);
      maxX = Math.max(maxX, x2); maxZ = Math.max(maxZ, z2);
    }
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const s = Math.max(maxX - minX, maxZ - minZ, 12);
    return { center: new THREE.Vector3(cx, 0, cz), span: s };
  }, [floorPlan]);

  // Desired positions
  const defaultPos = useMemo(
    () => new THREE.Vector3(center.x + span * 0.7, span * 0.9, center.z + span * 0.7),
    [center, span]
  );
  // Angled top view (~55° from vertical), not flat
  const topPos = useMemo(() => {
    const dist = Math.max(span * 1.3, 18);
    const angle = THREE.MathUtils.degToRad(35); // 35° above horizon → ~55° from vertical
    const horiz = Math.cos(angle) * dist;
    const vert = Math.sin(angle) * dist;
    return new THREE.Vector3(center.x, vert, center.z + horiz);
  }, [center, span]);

  // Animation state
  const animating = useRef(false);
  const animFromPos = useRef(new THREE.Vector3());
  const animFromTarget = useRef(new THREE.Vector3());
  const animToPos = useRef(new THREE.Vector3());
  const animToTarget = useRef(new THREE.Vector3());
  const animT = useRef(0);
  const lastShowRoof = useRef<boolean | null>(null);
  const introStart = useRef<number | null>(null);

  // Trigger transition when showRoof changes
  useEffect(() => {
    if (isWalkthrough) return;
    if (lastShowRoof.current === null) {
      // First mount — snap, no animation
      const desired = showRoof ? defaultPos : topPos;
      camera.position.copy(desired);
      if (controlsRef.current) {
        controlsRef.current.target.copy(center);
        controlsRef.current.update();
      }
      lastShowRoof.current = showRoof;
      return;
    }
    if (lastShowRoof.current !== showRoof) {
      animFromPos.current.copy(camera.position);
      if (controlsRef.current) animFromTarget.current.copy(controlsRef.current.target);
      else animFromTarget.current.copy(center);
      animToPos.current.copy(showRoof ? defaultPos : topPos);
      animToTarget.current.copy(center);
      animT.current = 0;
      animating.current = true;
      lastShowRoof.current = showRoof;
    }
  }, [showRoof, isWalkthrough, defaultPos, topPos, center, camera]);

  // Intro auto-rotate timer
  useEffect(() => {
    if (showOrbitIntro) introStart.current = Date.now();
    else introStart.current = null;
  }, [showOrbitIntro]);

  useFrame((_, dt) => {
    if (isWalkthrough) return;
    const controls = controlsRef.current;
    if (!controls) return;

    // Auto-rotate intro
    if (showOrbitIntro && introStart.current) {
      const elapsed = Date.now() - introStart.current;
      if (elapsed > 5000) {
        controls.autoRotate = false;
        onIntroComplete();
      } else {
        controls.autoRotate = true;
        controls.autoRotateSpeed = 2;
      }
    } else {
      controls.autoRotate = false;
    }

    // Transition animation (~0.8s ease)
    if (animating.current) {
      animT.current = Math.min(1, animT.current + dt / 0.8);
      const t = animT.current;
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      camera.position.lerpVectors(animFromPos.current, animToPos.current, eased);
      controls.target.lerpVectors(animFromTarget.current, animToTarget.current, eased);
      controls.update();
      if (animT.current >= 1) animating.current = false;
    }

    // Floor clamp — never below floor
    if (camera.position.y < 0.5) camera.position.y = 0.5;
  });

  if (isWalkthrough) return null;

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan
      enableZoom
      enableRotate
      enableDamping
      dampingFactor={0.08}
      minDistance={4}
      maxDistance={Math.max(span * 2.5, 60)}
      minPolarAngle={0.05}
      maxPolarAngle={Math.PI / 2 - 0.05}
      target={center}
    />
  );
}

interface RoomMaterialsState {
  [roomId: string]: {
    floor: FloorMaterial;
    wall: WallMaterial;
    wallColor: WallColor;
  };
}

// Clickable floor for furniture placement - renders above floor but invisible
function ClickableFloor({ 
  floorPlan, 
  onFloorClick, 
  activeFurnitureTool 
}: { 
  floorPlan: FloorPlan; 
  onFloorClick: (roomId: string, position: { x: number; y: number }) => void;
  activeFurnitureTool: string | null;
}) {
  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    if (!activeFurnitureTool) return;
    
    e.stopPropagation();
    const point = e.point;
    
    // Find which room was clicked
    for (const room of floorPlan.rooms) {
      const x1 = (room.bounds.x) * SCALE - 10;
      const z1 = (room.bounds.y) * SCALE - 10;
      const x2 = (room.bounds.x + room.bounds.width) * SCALE - 10;
      const z2 = (room.bounds.y + room.bounds.height) * SCALE - 10;
      
      if (point.x >= x1 && point.x <= x2 && point.z >= z1 && point.z <= z2) {
        // Convert back to 2D coordinates
        const position = {
          x: (point.x + 10) / SCALE,
          y: (point.z + 10) / SCALE,
        };
        onFloorClick(room.id, position);
        break;
      }
    }
  }, [floorPlan, onFloorClick, activeFurnitureTool]);

  // Only render clickable plane when furniture tool is active
  if (!activeFurnitureTool) return null;

  return (
    <mesh 
      rotation={[-Math.PI / 2, 0, 0]} 
      position={[0, 0.05, 0]} 
      onClick={handleClick}
    >
      <planeGeometry args={[100, 100]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

// Scene content component
function SceneContent({ 
  floorPlan, 
  isWalkthrough,
  showOrbitIntro,
  setShowOrbitIntro,
  onExitWalkthrough,
  lightingMode,
  globalFloorMaterial,
  globalWallMaterial,
  globalWallColor,
  selectedRoom,
  onSelectRoom,
  roomMaterials,
  enhancedMode,
  activeFurnitureTool,
  onFloorClick,
  selectedFurniture,
  onSelectFurniture,
  onDeleteFurniture,
  onDoorOpenStart,
  showRoof
}: {
  floorPlan: FloorPlan;
  isWalkthrough: boolean;
  showOrbitIntro: boolean;
  setShowOrbitIntro: (value: boolean) => void;
  onExitWalkthrough: () => void;
  lightingMode: LightingMode;
  globalFloorMaterial: FloorMaterial;
  globalWallMaterial: WallMaterial;
  globalWallColor: WallColor;
  selectedRoom: string | null;
  onSelectRoom: (roomId: string | null) => void;
  roomMaterials: RoomMaterialsState;
  enhancedMode: boolean;
  activeFurnitureTool: string | null;
  onFloorClick: (roomId: string, position: { x: number; y: number }) => void;
  selectedFurniture: { roomId: string; furnitureId: string } | null;
  onSelectFurniture: (roomId: string | null, furnitureId: string | null) => void;
  onDeleteFurniture: (roomId: string, furnitureId: string) => void;
  onDoorOpenStart?: () => void;
  showRoof: boolean;
}) {
  const { camera } = useThree();
  const [cameraInsideRoom, setCameraInsideRoom] = useState<string | null>(null);

  useFrame(() => {
    if (!isWalkthrough) return;
    
    for (const room of floorPlan.rooms) {
      const x1 = (room.bounds.x) * SCALE - 10;
      const x2 = (room.bounds.x + room.bounds.width) * SCALE - 10;
      const z1 = (room.bounds.y) * SCALE - 10;
      const z2 = (room.bounds.y + room.bounds.height) * SCALE - 10;
      
      if (camera.position.x >= x1 && camera.position.x <= x2 && 
          camera.position.z >= z1 && camera.position.z <= z2) {
        if (cameraInsideRoom !== room.id) {
          setCameraInsideRoom(room.id);
        }
        return;
      }
    }
    if (cameraInsideRoom !== null) {
      setCameraInsideRoom(null);
    }
  });

  const handleBackgroundClick = useCallback(() => {
    onSelectRoom(null);
    onSelectFurniture(null, null);
  }, [onSelectRoom, onSelectFurniture]);

  return (
    <>
      <SoftShadows size={enhancedMode ? 40 : 25} samples={enhancedMode ? 28 : 16} focus={0.5} />
      
      <PerspectiveCamera 
        makeDefault 
        position={[15, 15, 15]} 
        fov={75}
      />
      
      {/* Soft global ambient — warm neutral, not washed out */}
      <ambientLight intensity={0.9} color="#FFF8F0" />
      {lightingMode === 'day' ? (
        <>
          <Sky sunPosition={[100, 50, 100]} />
          <Environment preset="apartment" />
        </>
      ) : (
        <>
          <Stars radius={100} depth={50} count={5000} factor={4} fade speed={1} />
          <Environment preset="night" />
        </>
      )}

      {/* Room-specific lighting with warm interior for night */}
      {floorPlan.rooms.map((room) => (
        <RoomLighting key={`light-${room.id}`} room={room} mode={lightingMode} />
      ))}

      {/* Unified floor base - click to deselect */}
      <mesh 
        rotation={[-Math.PI / 2, 0, 0]} 
        position={[0, -0.02, 0]} 
        receiveShadow
        onClick={handleBackgroundClick}
      >
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color={lightingMode === 'day' ? "#1a1d24" : "#0a0a12"} roughness={0.95} />
      </mesh>

      {/* Clickable floor overlay for furniture placement */}
      <ClickableFloor 
        floorPlan={floorPlan} 
        onFloorClick={onFloorClick}
        activeFurnitureTool={activeFurnitureTool}
      />

      {/* Exterior shell with roof parapet and entrance */}
      <ExteriorShell floorPlan={floorPlan} showRoof={showRoof} />

      {/* Render rooms */}
      {floorPlan.rooms.map((room) => {
        const roomMats = roomMaterials[room.id] || {
          floor: globalFloorMaterial,
          wall: globalWallMaterial,
          wallColor: globalWallColor,
        };
        
        return (
          <Room3D 
            key={room.id} 
            room={room} 
            hideCeiling={!showRoof || (isWalkthrough && cameraInsideRoom === room.id)}
            floorMaterial={roomMats.floor}
            wallMaterial={roomMats.wall}
            wallColor={roomMats.wallColor}
            lightingMode={lightingMode}
            isSelected={selectedRoom === room.id}
            onSelect={onSelectRoom}
            enhancedMode={enhancedMode}
            selectedFurnitureId={selectedFurniture?.roomId === room.id ? selectedFurniture.furnitureId : null}
            onSelectFurniture={(furnitureId) => onSelectFurniture(room.id, furnitureId)}
            onDoorOpenStart={onDoorOpenStart}
            theme={floorPlan.theme ?? 'modern'}
          />
        );
      })}

      <ContactShadows
        position={[0, 0.001, 0]}
        opacity={lightingMode === 'day' ? (enhancedMode ? 0.65 : 0.4) : (enhancedMode ? 0.8 : 0.7)}
        scale={50}
        blur={enhancedMode ? 2 : 2.5}
        far={enhancedMode ? 15 : 12}
        resolution={enhancedMode ? 512 : 256}
      />

      {/* Enhanced post-processing for AI Render with 'Warm Home' color grading */}
      {enhancedMode && (
        <EffectComposer>
          <SMAA />
          <Bloom 
            intensity={0.2} 
            luminanceThreshold={0.85} 
            luminanceSmoothing={0.9} 
          />
          <Vignette eskil={false} offset={0.12} darkness={0.35} />
          {/* Warm Home color grading - balanced for visibility */}
          <BrightnessContrast brightness={0.05} contrast={0.1} />
        </EffectComposer>
      )}

      {/* Controls — unified OrbitControls with smooth roof-toggle transitions */}
      {isWalkthrough ? (
        <WalkthroughController 
          rooms={floorPlan.rooms} 
          onExit={onExitWalkthrough}
          isActive={isWalkthrough}
        />
      ) : (
        <SceneCamera
          showRoof={showRoof}
          floorPlan={floorPlan}
          isWalkthrough={isWalkthrough}
          showOrbitIntro={showOrbitIntro}
          onIntroComplete={() => setShowOrbitIntro(false)}
        />
      )}
    </>
  );
}

export function Viewer3D({ 
  floorPlan, 
  isWalkthrough, 
  onToggleWalkthrough,
  activeFurnitureTool,
  onPlaceFurniture,
  onDeleteFurniture,
  onSelectFurniture,
  selectedFurniture
}: Viewer3DProps) {
  const { playDoorClick } = useDoorSound();
  const [showOrbitIntro, setShowOrbitIntro] = useState(true);
  const [lightingMode, setLightingMode] = useState<LightingMode>('day');
  const [globalFloorMaterial, setGlobalFloorMaterial] = useState<FloorMaterial>('warm-oak');
  const [globalWallMaterial, setGlobalWallMaterial] = useState<WallMaterial>('matte-plaster');
  const [globalWallColor, setGlobalWallColor] = useState<WallColor>('default');
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);
  const [roomMaterials, setRoomMaterials] = useState<RoomMaterialsState>({});
  const [showColorPalette, setShowColorPalette] = useState(false);
  const [showRoof, setShowRoof] = useState(true);
  const [soundOn, setSoundOn] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useAmbientSound(soundOn);
  
  // AI Render state
  const [isAIRendering, setIsAIRendering] = useState(false);
  const [aiRenderProgress, setAiRenderProgress] = useState(0);
  const [aiRenderComplete, setAiRenderComplete] = useState(false);
  const [enhancedMode, setEnhancedMode] = useState(false);

  // Internal furniture selection if not provided
  const [internalSelectedFurniture, setInternalSelectedFurniture] = useState<{ roomId: string; furnitureId: string } | null>(null);
  const actualSelectedFurniture = selectedFurniture ?? internalSelectedFurniture;

  // Apply material to selected room
  const applyMaterialToRoom = useCallback((
    material: 'floor' | 'wall' | 'wallColor',
    value: FloorMaterial | WallMaterial | WallColor
  ) => {
    if (!selectedRoom) {
      if (material === 'floor') setGlobalFloorMaterial(value as FloorMaterial);
      else if (material === 'wall') setGlobalWallMaterial(value as WallMaterial);
      else setGlobalWallColor(value as WallColor);
    } else {
      setRoomMaterials(prev => ({
        ...prev,
        [selectedRoom]: {
          floor: material === 'floor' ? (value as FloorMaterial) : (prev[selectedRoom]?.floor || globalFloorMaterial),
          wall: material === 'wall' ? (value as WallMaterial) : (prev[selectedRoom]?.wall || globalWallMaterial),
          wallColor: material === 'wallColor' ? (value as WallColor) : (prev[selectedRoom]?.wallColor || globalWallColor),
        }
      }));
    }
  }, [selectedRoom, globalFloorMaterial, globalWallMaterial, globalWallColor]);

  // Get current materials for display
  const currentFloorMaterial = selectedRoom && roomMaterials[selectedRoom] 
    ? roomMaterials[selectedRoom].floor 
    : globalFloorMaterial;
  const currentWallMaterial = selectedRoom && roomMaterials[selectedRoom]
    ? roomMaterials[selectedRoom].wall
    : globalWallMaterial;
  const currentWallColor = selectedRoom && roomMaterials[selectedRoom]
    ? roomMaterials[selectedRoom].wallColor
    : globalWallColor;

  // Handle AI Render trigger
  const handleAIRender = useCallback(() => {
    if (isAIRendering) return;
    
    setIsAIRendering(true);
    setAiRenderProgress(0);
    setAiRenderComplete(false);

    const interval = setInterval(() => {
      setAiRenderProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setAiRenderComplete(true);
          setEnhancedMode(true);
          
          setTimeout(() => {
            setIsAIRendering(false);
          }, 2000);
          
          return 100;
        }
        return prev + 2;
      });
    }, 80);
  }, [isAIRendering]);

  // Handle floor click for furniture placement
  const handleFloorClick = useCallback((roomId: string, position: { x: number; y: number }) => {
    if (activeFurnitureTool && onPlaceFurniture) {
      onPlaceFurniture(roomId, activeFurnitureTool as FurnitureType, position);
    }
  }, [activeFurnitureTool, onPlaceFurniture]);

  // Handle furniture selection
  const handleSelectFurniture = useCallback((roomId: string | null, furnitureId: string | null) => {
    if (onSelectFurniture) {
      onSelectFurniture(roomId, furnitureId);
    } else {
      if (roomId && furnitureId) {
        setInternalSelectedFurniture({ roomId, furnitureId });
      } else {
        setInternalSelectedFurniture(null);
      }
    }
  }, [onSelectFurniture]);

  // Handle furniture deletion
  const handleDeleteFurniture = useCallback(() => {
    if (actualSelectedFurniture && onDeleteFurniture) {
      onDeleteFurniture(actualSelectedFurniture.roomId, actualSelectedFurniture.furnitureId);
      handleSelectFurniture(null, null);
    }
  }, [actualSelectedFurniture, onDeleteFurniture, handleSelectFurniture]);

  // Keyboard shortcut for delete
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && actualSelectedFurniture) {
      handleDeleteFurniture();
    }
  }, [actualSelectedFurniture, handleDeleteFurniture]);

  // Add keyboard listener
  useState(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const selectedRoomData = floorPlan.rooms.find(r => r.id === selectedRoom);
  useEffect(() => {
  if (!audioRef.current) {
    audioRef.current = new Audio('/sounds/ambient.mp3');
    audioRef.current.loop = true;
    audioRef.current.volume = 0.2;
  }

  if (soundOn) {
    audioRef.current.play().catch((err) => {
      console.log('Audio play blocked:', err);
    });
  } else {
    audioRef.current.pause();
  }
}, [soundOn]);

  return (
    <motion.div 
      className="flex-1 relative bg-[#121212]"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.8, ease: 'easeOut' }}
    >
      <Canvas shadows>
        <SceneContent 
          floorPlan={floorPlan}
          isWalkthrough={isWalkthrough}
          showOrbitIntro={showOrbitIntro}
          setShowOrbitIntro={setShowOrbitIntro}
          onExitWalkthrough={onToggleWalkthrough}
          lightingMode={lightingMode}
          globalFloorMaterial={globalFloorMaterial}
          globalWallMaterial={globalWallMaterial}
          globalWallColor={globalWallColor}
          selectedRoom={selectedRoom}
          onSelectRoom={setSelectedRoom}
          roomMaterials={roomMaterials}
          enhancedMode={enhancedMode}
          activeFurnitureTool={activeFurnitureTool || null}
          onFloorClick={handleFloorClick}
          selectedFurniture={actualSelectedFurniture}
          onSelectFurniture={handleSelectFurniture}
          onDeleteFurniture={onDeleteFurniture || (() => {})}
          onDoorOpenStart={playDoorClick}
          showRoof={showRoof}
        />
      </Canvas>

      {/* AI Render Overlay */}
      <AIRenderOverlay 
        isActive={isAIRendering}
        progress={aiRenderProgress}
        isComplete={aiRenderComplete}
      />

      {/* Day/Night + Roof Toggle */}
      <div className="absolute top-4 right-4 flex items-center gap-2 bg-card/95 border border-border rounded-lg p-2 backdrop-blur-sm">
        <button
          onClick={() => setShowRoof((v) => !v)}
          title={showRoof ? 'Hide Roof' : 'Show Roof'}
          className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg transition-all text-sm font-medium ${
            !showRoof
              ? 'bg-emerald-500/30 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.4)]'
              : 'text-muted-foreground hover:text-foreground hover:bg-accent'
          }`}
        >
          {showRoof ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          <span className="hidden sm:inline">{showRoof ? 'Hide Roof' : 'Show Roof'}</span>
        </button>
        <div className="w-px h-6 bg-border" />
        <button
          onClick={() => setLightingMode('day')}
          className={`p-2 rounded-lg transition-all ${
            lightingMode === 'day' 
              ? 'bg-amber-500/30 text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.4)]' 
              : 'text-muted-foreground hover:text-foreground hover:bg-accent'
          }`}
        >
          <Sun className="w-5 h-5" />
        </button>
        <button
          onClick={() => setLightingMode('night')}
          className={`p-2 rounded-lg transition-all ${
            lightingMode === 'night' 
              ? 'bg-indigo-500/30 text-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.4)]' 
              : 'text-muted-foreground hover:text-foreground hover:bg-accent'
          }`}
        >
          <Moon className="w-5 h-5" />
        </button>
        <div className="w-px h-6 bg-border" />
        <button
          onClick={() => setSoundOn((v) => !v)}
          title={soundOn ? 'Sound OFF' : 'Sound ON'}
          className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg transition-all text-sm font-medium ${
            soundOn
              ? 'bg-sky-500/30 text-sky-300 shadow-[0_0_15px_rgba(14,165,233,0.4)]'
              : 'text-muted-foreground hover:text-foreground hover:bg-accent'
          }`}
        >
          {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          <span className="hidden sm:inline">{soundOn ? 'Sound ON' : 'Sound OFF'}</span>
        </button>
      </div>

      {/* Material Selection Panel */}
      <div className="absolute top-16 right-4 bg-card/95 border border-border rounded-lg p-3 backdrop-blur-sm space-y-3 w-56">
        {/* Selection indicator */}
        {selectedRoom && selectedRoomData && (
          <div className="pb-2 mb-2 border-b border-border">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-primary">
                Editing: {ROOM_LABELS[selectedRoomData.type]}
              </span>
              <button 
                onClick={() => setSelectedRoom(null)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            </div>
          </div>
        )}
        {!selectedRoom && (
          <div className="pb-2 mb-2 border-b border-border">
            <span className="text-xs text-muted-foreground">
              Click a room to select it, or apply globally
            </span>
          </div>
        )}

        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Floor Material</label>
          <div className="grid grid-cols-3 gap-1">
            {[
              { id: 'warm-oak' as FloorMaterial, color: '#a67c52', label: 'Oak' },
              { id: 'white-marble' as FloorMaterial, color: '#f5f5f5', label: 'Marble' },
              { id: 'polished-porcelain' as FloorMaterial, color: '#e8e4e1', label: 'Porcelain' }
            ].map((mat) => (
              <button
                key={mat.id}
                onClick={() => applyMaterialToRoom('floor', mat.id)}
                className={`p-1 rounded text-xs transition-all ${
                  currentFloorMaterial === mat.id 
                    ? 'ring-2 ring-primary ring-offset-1 ring-offset-card' 
                    : 'hover:opacity-80'
                }`}
              >
                <div 
                  className="w-full h-6 rounded mb-0.5 flex items-center justify-center" 
                  style={{ backgroundColor: mat.color }}
                >
                  {currentFloorMaterial === mat.id && <Check className="w-3 h-3 text-gray-600" />}
                </div>
                <span className="text-[10px] text-muted-foreground">{mat.label}</span>
              </button>
            ))}
          </div>
        </div>
        
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Wall Material</label>
          <div className="grid grid-cols-2 gap-1">
            {[
              { id: 'matte-plaster' as WallMaterial, color: '#e8e0d8', label: 'Plaster' },
              { id: 'wood-paneling' as WallMaterial, color: '#8b6914', label: 'Wood' }
            ].map((mat) => (
              <button
                key={mat.id}
                onClick={() => applyMaterialToRoom('wall', mat.id)}
                className={`p-1 rounded text-xs transition-all ${
                  currentWallMaterial === mat.id 
                    ? 'ring-2 ring-primary ring-offset-1 ring-offset-card' 
                    : 'hover:opacity-80'
                }`}
              >
                <div 
                  className="w-full h-6 rounded mb-0.5 flex items-center justify-center" 
                  style={{ backgroundColor: mat.color }}
                >
                  {currentWallMaterial === mat.id && <Check className="w-3 h-3 text-white" />}
                </div>
                <span className="text-[10px] text-muted-foreground">{mat.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Wall Color Palette (for plaster only) */}
        {currentWallMaterial === 'matte-plaster' && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-muted-foreground">Paint Color</label>
              <button 
                onClick={() => setShowColorPalette(!showColorPalette)}
                className="p-1 rounded hover:bg-accent"
              >
                <Palette className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
            <AnimatePresence>
              {showColorPalette && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="grid grid-cols-5 gap-1.5 py-1">
                    {[
                      { id: 'default' as WallColor, color: '#e8e0d8', label: 'Default' },
                      { id: 'sage-green' as WallColor, color: WALL_COLOR_PALETTE['sage-green'], label: 'Sage' },
                      { id: 'navy-blue' as WallColor, color: WALL_COLOR_PALETTE['navy-blue'], label: 'Navy' },
                      { id: 'warm-beige' as WallColor, color: WALL_COLOR_PALETTE['warm-beige'], label: 'Beige' },
                      { id: 'charcoal-grey' as WallColor, color: WALL_COLOR_PALETTE['charcoal-grey'], label: 'Charcoal' },
                    ].map((col) => (
                      <button
                        key={col.id}
                        onClick={() => applyMaterialToRoom('wallColor', col.id)}
                        className={`aspect-square rounded-full transition-all ${
                          currentWallColor === col.id 
                            ? 'ring-2 ring-primary ring-offset-2 ring-offset-card scale-110' 
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: col.color }}
                        title={col.label}
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Enhanced Mode indicator */}
        {enhancedMode && (
          <div className="pt-2 mt-2 border-t border-border">
            <div className="flex items-center gap-2 text-xs text-emerald-400">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              AI Enhanced Mode Active
            </div>
          </div>
        )}
      </div>

      {/* Furniture Selection Actions */}
      {actualSelectedFurniture && (
        <motion.div 
          className="absolute top-16 left-4 bg-card/95 border border-border rounded-lg p-3 backdrop-blur-sm"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
        >
          <div className="flex items-center gap-2">
            <span className="text-sm text-foreground">Selected Furniture</span>
            <button
              onClick={handleDeleteFurniture}
              className="p-2 rounded-lg bg-destructive/20 text-destructive hover:bg-destructive/30 transition-colors"
              title="Delete (or press Delete key)"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Press <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs">Delete</kbd> to remove
          </p>
        </motion.div>
      )}

      {/* Active furniture tool indicator */}
      {activeFurnitureTool && (
        <motion.div 
          className="absolute bottom-20 left-4 bg-[hsl(142,71%,45%,0.3)] border border-[hsl(142,71%,45%,0.5)] rounded-lg px-4 py-2 backdrop-blur-sm"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <p className="text-sm text-[hsl(142,71%,60%)]">
            Click on a room floor to place: <span className="font-medium capitalize">{activeFurnitureTool}</span>
          </p>
        </motion.div>
      )}

      {/* Controls overlay */}
      <div className="absolute bottom-4 right-4 flex gap-2">
        <motion.button
          onClick={onToggleWalkthrough}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all text-white ${
            isWalkthrough 
              ? 'bg-[#2563EB] border border-white/20' 
              : 'bg-transparent border border-white/40 hover:bg-[#2563EB] hover:border-[#2563EB]'
          }`}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          {isWalkthrough ? (
            <>
              <X className="w-4 h-4" />
              Exit Walkthrough
            </>
          ) : (
            <>
              <Footprints className="w-4 h-4" />
              Walkthrough
            </>
          )}
        </motion.button>
      </div>

      {/* Instructions */}
      <AnimatePresence>
        <motion.div 
          className="absolute top-4 left-4 px-4 py-3 rounded-lg bg-card/95 border border-border backdrop-blur-sm"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          {isWalkthrough ? (
            <div className="space-y-1">
              <div className="flex items-center gap-2 mb-2">
                <Footprints className="w-4 h-4 text-white" />
                <p className="text-sm font-medium text-white">Walkthrough mode</p>
              </div>
              <p className="text-xs text-white/70">
                <kbd className="px-1.5 py-0.5 bg-white/10 border border-white/20 rounded text-xs text-white">W</kbd>{' '}
                <kbd className="px-1.5 py-0.5 bg-white/10 border border-white/20 rounded text-xs text-white">A</kbd>{' '}
                <kbd className="px-1.5 py-0.5 bg-white/10 border border-white/20 rounded text-xs text-white">S</kbd>{' '}
                <kbd className="px-1.5 py-0.5 bg-white/10 border border-white/20 rounded text-xs text-white">D</kbd> to walk
              </p>
              <p className="text-xs text-white/70">Mouse to look around (360°)</p>
              <p className="text-xs text-white/70">Doors open automatically!</p>
              <p className="text-xs text-white/70">Double-click room label to teleport</p>
              <p className="text-xs text-white/70">🏠 icon to reset • <kbd className="px-1.5 py-0.5 bg-white/10 border border-white/20 rounded text-xs text-white">ESC</kbd> to exit</p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                Drag to rotate • Scroll to zoom • Shift+drag to pan
              </p>
              <p className="text-xs text-muted-foreground">
                Click a room to customize its materials
              </p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
<audio
  ref={audioRef}
  loop
  src="/audio/ambient.mp3"
/>
      {/* Empty state */}
      {floorPlan.rooms.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <p className="text-muted-foreground text-lg">No rooms to display</p>
            <p className="text-muted-foreground/60 text-sm mt-2">Draw rooms in 2D view first</p>
          </div>
        </div>
      )}
    </motion.div>
  );
}
