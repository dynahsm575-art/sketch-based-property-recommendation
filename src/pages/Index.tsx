import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ToolSidebar } from '@/components/ToolSidebar';
import { Canvas2D } from '@/components/Canvas2D';
import { Viewer3D } from '@/components/Viewer3D';
import { AIMatchOverlay } from '@/components/AIMatchOverlay';
import { useFloorPlan } from '@/hooks/useFloorPlan';
import { useUndoRedo } from '@/hooks/useUndoRedo';
import { ToolCategory, RoomType, FloorPlan, FurnitureType, FURNITURE_SIZES, Theme, FurnitureVariant } from '@/types/floorplan';
import { getThemedAutoFurniture, getDynamicFootprint, getDefaultVariant, findFreePosition } from '@/lib/furnitureVariants';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Sparkles } from 'lucide-react';

const GRID_SIZE = 20;
const STORAGE_KEY = 'smartarch-floorplan';

const loadFloorPlan = (): FloorPlan => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (!parsed.theme) parsed.theme = 'modern';
      return parsed;
    }
  } catch { /* */ }
  return { rooms: [], walls: [], gridSize: GRID_SIZE, theme: 'modern' };
};

const initialFloorPlan: FloorPlan = loadFloorPlan();

export default function Index() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const viewer3DRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<'2d' | '3d'>('2d');
  const [activeCategory, setActiveCategory] = useState<ToolCategory>('rooms');
  const [activeTool, setActiveTool] = useState<string | null>('bedroom');
  const [activeVariant, setActiveVariant] = useState<FurnitureVariant | undefined>(undefined);
  const [isWalkthrough, setIsWalkthrough] = useState(false);
  const [showAIMatch, setShowAIMatch] = useState(false);
  const [selectedFurniture, setSelectedFurniture] = useState<{ roomId: string; furnitureId: string } | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const { state: floorPlan, setState: setFloorPlan, undo, redo, canUndo, canRedo, reset } = useUndoRedo<FloorPlan>(initialFloorPlan);
  const { snapToGrid } = useFloorPlan();

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(floorPlan)); } catch { /* */ }
  }, [floorPlan]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if ((e.metaKey || e.ctrlKey) && e.key === 'y') { e.preventDefault(); redo(); }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedFurniture) { e.preventDefault(); handleDeleteFurniture(selectedFurniture.roomId, selectedFurniture.furnitureId); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, selectedFurniture]);

  const handleUpdateRoom = useCallback((roomId: string, newBounds: { x: number; y: number; width: number; height: number }) => {
    setFloorPlan((prev) => ({
      ...prev,
      rooms: prev.rooms.map(r => r.id === roomId ? {
        ...r,
        bounds: newBounds,
        walls: [
          { ...r.walls[0], start: { x: newBounds.x, y: newBounds.y }, end: { x: newBounds.x + newBounds.width, y: newBounds.y } },
          { ...r.walls[1], start: { x: newBounds.x + newBounds.width, y: newBounds.y }, end: { x: newBounds.x + newBounds.width, y: newBounds.y + newBounds.height } },
          { ...r.walls[2], start: { x: newBounds.x + newBounds.width, y: newBounds.y + newBounds.height }, end: { x: newBounds.x, y: newBounds.y + newBounds.height } },
          { ...r.walls[3], start: { x: newBounds.x, y: newBounds.y + newBounds.height }, end: { x: newBounds.x, y: newBounds.y } },
        ],
      } : r),
    }));
  }, [setFloorPlan]);

  const handleCategoryChange = (category: ToolCategory) => {
    setActiveCategory(category);
    if (category === 'rooms') { setActiveTool('bedroom'); setActiveVariant(undefined); }
    else if (category === 'furniture') { setActiveTool('bed'); setActiveVariant(getDefaultVariant('bed')); }
    else { setActiveTool(null); setActiveVariant(undefined); }
  };

  const handleToolSelect = (tool: string) => {
    setActiveTool(activeTool === tool ? null : tool);
    if (activeCategory === 'furniture') {
      setActiveVariant(getDefaultVariant(tool as FurnitureType));
    }
  };

  const handleVariantSelect = (variant: FurnitureVariant) => {
    console.log('[Variant click]', { tool: activeTool, variant });
    setActiveVariant(variant);
    // Apply to selected piece if any
    if (selectedFurniture) {
      handleChangeFurnitureVariant(selectedFurniture.roomId, selectedFurniture.furnitureId, variant);
    }
    // ALSO apply to every existing piece of the active furniture type across all rooms.
    if (activeCategory === 'furniture' && activeTool) {
      const targetType = activeTool as FurnitureType;
      setFloorPlan((prev) => {
        const theme: Theme = prev.theme ?? 'modern';
        return {
          ...prev,
          rooms: prev.rooms.map((r) => ({
            ...r,
            furniture: r.furniture.map((f) => {
              if (f.type !== targetType) return f;
              const size = getDynamicFootprint(f.type, variant, r.bounds, theme);
              return { ...f, variant, locked: true, width: size.width, height: size.height };
            }),
          })),
        };
      });
    }
  };

  const handleAddRoom = useCallback((bounds: { x: number; y: number; width: number; height: number }, type: RoomType) => {
    setFloorPlan((prev) => {
      const theme: Theme = prev.theme ?? 'modern';
      const roomId = Math.random().toString(36).substring(2, 11);
      const walls = [
        { id: Math.random().toString(36).substring(2, 11), start: { x: bounds.x, y: bounds.y }, end: { x: bounds.x + bounds.width, y: bounds.y }, thickness: 10, openings: [] },
        { id: Math.random().toString(36).substring(2, 11), start: { x: bounds.x + bounds.width, y: bounds.y }, end: { x: bounds.x + bounds.width, y: bounds.y + bounds.height }, thickness: 10, openings: [] },
        { id: Math.random().toString(36).substring(2, 11), start: { x: bounds.x + bounds.width, y: bounds.y + bounds.height }, end: { x: bounds.x, y: bounds.y + bounds.height }, thickness: 10, openings: [] },
        { id: Math.random().toString(36).substring(2, 11), start: { x: bounds.x, y: bounds.y + bounds.height }, end: { x: bounds.x, y: bounds.y }, thickness: 10, openings: [] },
      ];
      const furniture = getThemedAutoFurniture(type, bounds, theme);
      const newRoom = { id: roomId, type, walls, bounds, furniture, color: getRoomColor(type) };
      return { ...prev, rooms: [...prev.rooms, newRoom], walls: [...prev.walls, ...walls] };
    });
  }, [setFloorPlan]);

  const handleThemeChange = useCallback((theme: Theme) => {
    console.log('[Theme click]', theme);
    setFloorPlan((prev) => ({
      ...prev,
      theme,
      // Regenerate auto furniture for every room with the new theme,
      // BUT preserve user-locked overrides (manual variant choices).
      rooms: prev.rooms.map((r) => {
        const locked = r.furniture.filter((f) => f.locked);
        const regen = getThemedAutoFurniture(r.type, r.bounds, theme);
        // Drop regen items that overlap a locked one (same type) to avoid duplicates.
        const lockedTypes = new Set(locked.map((f) => f.type));
        const merged = [
          ...regen.filter((f) => !lockedTypes.has(f.type)),
          ...locked,
        ];
        return { ...r, furniture: merged };
      }),
    }));
    toast.success(`Theme changed to ${theme}`);
  }, [setFloorPlan]);

  const handleChangeFurnitureVariant = useCallback(
    (roomId: string, furnitureId: string, variant: FurnitureVariant) => {
      setFloorPlan((prev) => {
        const theme: Theme = prev.theme ?? 'modern';
        return {
          ...prev,
          rooms: prev.rooms.map((r) => {
            if (r.id !== roomId) return r;
            return {
              ...r,
              furniture: r.furniture.map((f) => {
                if (f.id !== furnitureId) return f;
                const size = getDynamicFootprint(f.type, variant, r.bounds, theme);
                return { ...f, variant, locked: true, width: size.width, height: size.height };
              }),
            };
          }),
        };
      });
    },
    [setFloorPlan],
  );

  const handlePlaceFurniture = useCallback((roomId: string, furnitureType: FurnitureType, position: { x: number; y: number }) => {
    setFloorPlan((prev) => {
      const room = prev.rooms.find(r => r.id === roomId);
      if (!room) return prev;
      const theme: Theme = prev.theme ?? 'modern';
      const variant = activeVariant ?? getDefaultVariant(furnitureType);
      const size = getDynamicFootprint(furnitureType, variant, room.bounds, theme);
      // Convert click position (room-local meters) into canvas px coordinates.
      // position comes from Viewer3D as 2D-pixel coords already.
      const preferred = { x: position.x - size.width / 2, y: position.y - size.height / 2 };
      const finalPos = findFreePosition(room.bounds, room.furniture, size, preferred);
      const newFurniture = {
        id: Math.random().toString(36).substring(2, 11),
        type: furnitureType,
        variant,
        theme,
        position: finalPos,
        rotation: 0,
        width: size.width,
        height: size.height,
        locked: true,
      };
      return { ...prev, rooms: prev.rooms.map(r => r.id === roomId ? { ...r, furniture: [...r.furniture, newFurniture] } : r) };
    });
  }, [setFloorPlan, activeVariant]);

  const handleDeleteFurniture = useCallback((roomId: string, furnitureId: string) => {
    setFloorPlan((prev) => ({ ...prev, rooms: prev.rooms.map(r => r.id === roomId ? { ...r, furniture: r.furniture.filter(f => f.id !== furnitureId) } : r) }));
    setSelectedFurniture(null);
  }, [setFloorPlan]);

  const handleSelectFurniture = useCallback((roomId: string | null, furnitureId: string | null) => {
    if (roomId && furnitureId) {
      setSelectedFurniture({ roomId, furnitureId });
      // Switch sidebar context to that furniture's type & variant for quick override.
      const room = floorPlan.rooms.find(r => r.id === roomId);
      const f = room?.furniture.find(fi => fi.id === furnitureId);
      if (f) {
        setActiveCategory('furniture');
        setActiveTool(f.type);
        setActiveVariant(f.variant ?? getDefaultVariant(f.type));
      }
    } else setSelectedFurniture(null);
  }, [floorPlan.rooms]);

  const handleClear = useCallback(() => { undo(); }, [undo]);
  const handleClearAll = useCallback(() => { setShowClearConfirm(true); }, []);
  const confirmClearAll = useCallback(() => {
    const emptyPlan: FloorPlan = { rooms: [], walls: [], gridSize: GRID_SIZE, theme: floorPlan.theme ?? 'modern' };
    reset(emptyPlan); localStorage.removeItem(STORAGE_KEY); setSelectedFurniture(null); setShowClearConfirm(false);
    toast.success('Floor plan cleared');
  }, [reset, floorPlan.theme]);

  return (
    <div className="h-screen flex flex-col bg-[#121212] overflow-hidden">
      {/* Top Bar — 2D/3D center + AI Match right */}
      <div className="h-12 bg-[#161616] border-b border-white/5 flex items-center justify-between px-4 relative">
        <span className="text-xs text-white/30">Rooms: <span className="text-white/60 font-medium">{floorPlan.rooms.length}</span></span>

         <div className="absolute left-1/2 -translate-x-1/2 flex rounded-lg p-0.5 border border-white/10">
           <button
             onClick={() => setView('2d')}
             className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all ${view === '2d' ? 'bg-[#2563EB] text-white' : 'text-white bg-transparent border border-white/20 hover:bg-[#2563EB] hover:border-[#2563EB]'}`}
           >
             2D Plan
           </button>
           <button
             onClick={() => setView('3d')}
             className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all ${view === '3d' ? 'bg-[#2563EB] text-white' : 'text-white bg-transparent border border-white/20 hover:bg-[#2563EB] hover:border-[#2563EB]'}`}
           >
             3D View
           </button>
         </div>

        <button
          onClick={() => setShowAIMatch(true)}
          className="flex items-center gap-2 rounded-lg px-5 py-1.5 text-xs font-medium text-white border border-white/15 bg-transparent hover:bg-[#2563EB] hover:border-[#2563EB] transition-all"
        >
          <Sparkles className="w-3.5 h-3.5" />
          AI Match
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        <ToolSidebar
          activeCategory={activeCategory}
          activeTool={activeTool}
          activeVariant={activeVariant}
          theme={floorPlan.theme ?? 'modern'}
          onThemeChange={handleThemeChange}
          onVariantSelect={handleVariantSelect}
          onCategoryChange={handleCategoryChange}
          onToolSelect={handleToolSelect}
          onClear={handleClear}
          onClearAll={handleClearAll}
          onUndo={undo}
          onRedo={redo}
          canUndo={canUndo}
          canRedo={canRedo}
          onAIMatch={() => setShowAIMatch(true)}
        />

        <AnimatePresence mode="wait">
          {view === '2d' ? (
            <motion.div key="2d" ref={canvasRef} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex">
              <Canvas2D floorPlan={floorPlan} activeCategory={activeCategory} activeTool={activeTool} onAddRoom={handleAddRoom} onUpdateRoom={handleUpdateRoom} snapToGrid={snapToGrid} />
            </motion.div>
          ) : (
            <motion.div key="3d" ref={viewer3DRef} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex">
              <Viewer3D
                floorPlan={floorPlan}
                isWalkthrough={isWalkthrough}
                onToggleWalkthrough={() => setIsWalkthrough(!isWalkthrough)}
                activeFurnitureTool={activeCategory === 'furniture' ? activeTool : null}
                onPlaceFurniture={handlePlaceFurniture}
                onDeleteFurniture={handleDeleteFurniture}
                onSelectFurniture={handleSelectFurniture}
                selectedFurniture={selectedFurniture}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AIMatchOverlay isOpen={showAIMatch} onClose={() => setShowAIMatch(false)} roomCount={floorPlan.rooms.length} floorPlan={floorPlan} />

      <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <AlertDialogContent className="bg-[#111] border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Clear All Rooms?</AlertDialogTitle>
            <AlertDialogDescription className="text-white/40">This will delete all rooms, furniture, and openings. This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/5 text-white border-white/10 hover:bg-white/10">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmClearAll} className="bg-red-600 hover:bg-red-700 text-white">Clear All</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function getRoomColor(type: RoomType): string {
  const colors: Record<RoomType, string> = {
    bedroom: 'rgba(99, 102, 241, 0.15)', living: 'rgba(139, 92, 246, 0.15)',
    kitchen: 'rgba(245, 158, 11, 0.15)', bathroom: 'rgba(6, 182, 212, 0.15)',
    office: 'rgba(16, 185, 129, 0.15)', dining: 'rgba(236, 72, 153, 0.15)',
  };
  return colors[type];
}

