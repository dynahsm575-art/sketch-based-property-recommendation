 import { useState, useEffect, useCallback, useRef } from 'react';
import { getThemedAutoFurniture } from '@/lib/furnitureVariants';
import { getDynamicFootprint } from '@/lib/furnitureVariants';
import { useNavigate, useLocation } from 'react-router-dom';
import { saveLastRoute, markStayOnHome } from '@/lib/lastRoute';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Sparkles, MapPin, X, Heart, LayoutGrid, Image as ImageIcon, Pencil, LogOut, ChevronLeft, ChevronRight } from 'lucide-react';
import ContactOwnerCard from '@/components/ContactOwnerCard';
import { useAuth } from '@/hooks/useAuth';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { supabase } from '@/integrations/supabase/client';
import { ToolSidebar } from '@/components/ToolSidebar';
import { Canvas2D } from '@/components/Canvas2D';
import { Viewer3D } from '@/components/Viewer3D';
import { useFloorPlan } from '@/hooks/useFloorPlan';
import { useUndoRedo } from '@/hooks/useUndoRedo';
import { ToolCategory, RoomType, FloorPlan, FurnitureType, FurnitureVariant, Theme, FURNITURE_SIZES, ROOM_LABELS } from '@/types/floorplan';
import { extractSketchData } from '@/utils/sketchExtractor';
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

const GRID_SIZE = 20;
const STORAGE_KEY = 'smartarch-floorplan';
const FAVORITES_KEY = 'smartarch-favorites';
const DB_KEY_TO_ROOM_TYPE: Record<string, RoomType> = {
  bedroom: 'bedroom',
  kitchen: 'kitchen',
  bathroom: 'bathroom',
  living_room: 'living',
  living: 'living',
  office: 'office',
  dining_room: 'dining',
  dining: 'dining',
};
const MATCH_OWNER_PHONE = '01099138038';

const loadFloorPlan = (): FloorPlan => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch { /* */ }
  return { rooms: [], walls: [], gridSize: GRID_SIZE };
};

const initialFloorPlan: FloorPlan = loadFloorPlan();

// ─── DB apartment → similarity engine format adapter ──────────
interface DBApartment {
  id: string;
  name: string;
  location: string;
  price: number;
  area: number;
  description: string;
  highlight_feature: string;
  room_breakdown: Record<string, number>;
  image_url: any;
  owner_id: string | null;
  owner_phone: string | null;
}

function dbApartmentToEngine(apt: DBApartment) {
  const rooms: { type: RoomType; area: number; neighbors: RoomType[] }[] = [];
  const breakdown = apt.room_breakdown || {};
 const normalizedBreakdown: Record<string, number> = {};
for (const [key, count] of Object.entries(breakdown)) {
  const roomType = DB_KEY_TO_ROOM_TYPE[key] ?? key as RoomType;
  normalizedBreakdown[roomType] = (normalizedBreakdown[roomType] || 0) + count;
}
const types = Object.keys(normalizedBreakdown) as RoomType[];

  // Total room count from breakdown
const totalRooms = types.reduce((s, t) => s + (normalizedBreakdown[t] || 1), 0) || 1;

  // Type weights for fair area distribution (relative size hints)
  const TYPE_WEIGHT: Record<string, number> = {
    living: 1.6, dining: 1.2, bedroom: 1.3, kitchen: 1.0,
    office: 1.0, bathroom: 0.55,
  };
const weightedTotal = types.reduce(
  (s, t) => s + (normalizedBreakdown[t] || 1) * (TYPE_WEIGHT[t] ?? 1), 0,
) || 1;
  const areaPerWeight = (apt.area || 0) / weightedTotal;

  const breakdownDetail: Array<{ type: RoomType; count: number; avgArea: number }> = [];
  for (const type of types) {
  const count = normalizedBreakdown[type] || 1;
    const w = TYPE_WEIGHT[type] ?? 1;
    const avgArea = areaPerWeight * w;
    breakdownDetail.push({ type, count, avgArea });
    for (let i = 0; i < count; i++) {
      rooms.push({ type, area: avgArea, neighbors: types.filter(t => t !== type) });
    }
  }
  return {
    id: apt.id,
    name: apt.name,
    location: apt.location,
    totalArea: apt.area,
    rooms,
    breakdown: breakdownDetail,
    imageUrl: apt.image_url || '',
    price: `$${Number(apt.price).toLocaleString()}`,
    highlightFeature: apt.highlight_feature,
    description: apt.description,
    ownerId: apt.owner_id,
    ownerPhone: apt.owner_phone || '',

  };
}

function scoreSimilarity(
  sketch: ReturnType<typeof extractSketchData>,
  apt: ReturnType<typeof dbApartmentToEngine>,
  userNotes = '',
): { overall: number; perType: Partial<Record<RoomType, number>> } {
  if (sketch.roomCount === 0) return { overall: 0, perType: {} };

  // Area similarity (20%)
  const areaDiff = Math.abs(sketch.totalArea - apt.totalArea) / Math.max(sketch.totalArea, apt.totalArea, 1);
  const areaScore = 1 - areaDiff;

  // Room count similarity (15%)
  const countDiff = Math.abs(sketch.roomCount - apt.rooms.length) / Math.max(sketch.roomCount, apt.rooms.length, 1);
  const countScore = 1 - countDiff;

  // Room type overlap (25%)
  const sketchTypes = new Set(sketch.rooms.map(r => r.type));
  const aptTypes = new Set(apt.rooms.map(r => r.type));
  const allTypes = new Set([...sketchTypes, ...aptTypes]);
  let matched = 0;
  for (const t of allTypes) { if (sketchTypes.has(t) && aptTypes.has(t)) matched++; }
  const typeScore = allTypes.size > 0 ? matched / allTypes.size : 0;

  // Per-room similarity by type (count + avg area)
  const perType: Partial<Record<RoomType, number>> = {};
  const sketchByType: Partial<Record<RoomType, { count: number; avgArea: number }>> = {};
  for (const r of sketch.rooms) {
    const cur = sketchByType[r.type] || { count: 0, avgArea: 0 };
    cur.count += 1;
    cur.avgArea = ((cur.avgArea * (cur.count - 1)) + r.area) / cur.count;
    sketchByType[r.type] = cur;
  }
  let perTypeAvg = 0;
  let perTypeN = 0;
  for (const t of allTypes) {
    const s = sketchByType[t];
    const a = apt.breakdown.find(b => b.type === t);
    let presence: number;
    if (s && a) presence = 1;
    else presence = 0;
    let countSim = 0;
    let areaSim = 0;
    if (s && a) {
      countSim = 1 - Math.abs(s.count - a.count) / Math.max(s.count, a.count);
      areaSim = 1 - Math.abs(s.avgArea - a.avgArea) / Math.max(s.avgArea, a.avgArea, 1);
    }
    const score = presence * (0.45 + 0.25 * countSim + 0.30 * areaSim);
    perType[t] = Math.round(Math.max(0, Math.min(1, score)) * 100);
    perTypeAvg += score;
    perTypeN++;
  }
  const perTypeMean = perTypeN > 0 ? perTypeAvg / perTypeN : 0;

  // Spatial adjacency similarity (15%)
  const sketchPairs = new Set<string>();
  for (const room of sketch.rooms) {
    for (const neighbor of room.neighbors) {
      sketchPairs.add([room.type, neighbor].sort().join('-'));
    }
  }
  const aptPairs = new Set<string>();
  for (const room of apt.rooms) {
    for (const neighbor of room.neighbors) {
      aptPairs.add([room.type, neighbor].sort().join('-'));
    }
  }
  const allPairs = new Set([...sketchPairs, ...aptPairs]);
  let adjMatched = 0;
  for (const p of allPairs) { if (sketchPairs.has(p) && aptPairs.has(p)) adjMatched++; }
  const adjScore = allPairs.size > 0 ? adjMatched / allPairs.size : (sketch.roomCount <= 1 ? 1 : 0);

  // Layout notes bonus (10%)
  let notesScore = 0;
  if (userNotes.trim()) {
    const keywords = userNotes.toLowerCase().split(/[\s,]+/).filter(w => w.length > 2);
    const aptText = `${apt.name} ${apt.description || ''} ${apt.highlightFeature || ''} ${apt.rooms.map(r => r.type).join(' ')}`.toLowerCase();
    const hits = keywords.filter(kw => aptText.includes(kw)).length;
    notesScore = keywords.length > 0 ? hits / keywords.length : 0;
  }

  const raw =
    areaScore * 0.18 +
    countScore * 0.12 +
    typeScore * 0.20 +
    perTypeMean * 0.25 +
    adjScore * 0.15 +
    notesScore * 0.10;
  const overall = Math.round(Math.max(0, Math.min(1, raw)) * 100);
  return { overall, perType };
}

function getRoomColor(type: RoomType): string {
  const colors: Record<RoomType, string> = {
    bedroom: 'rgba(99, 102, 241, 0.15)', living: 'rgba(139, 92, 246, 0.15)',
    kitchen: 'rgba(245, 158, 11, 0.15)', bathroom: 'rgba(6, 182, 212, 0.15)',
    office: 'rgba(16, 185, 129, 0.15)', dining: 'rgba(236, 72, 153, 0.15)',
  };
  return colors[type];
}

function getAutoFurniture(type: RoomType, bounds: { x: number; y: number; width: number; height: number }) {
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  
  const createFurniture = (furnitureType: string, x: number, y: number, rotation = 0) => {
    const dynamicSize = getDynamicFootprint(
      furnitureType as FurnitureType,
      undefined,
      bounds,
      'modern'
    );
    return {
      id: Math.random().toString(36).substring(2, 11),
      type: furnitureType as FurnitureType,
      position: { x, y }, 
      rotation,
      width: dynamicSize.width,
      height: dynamicSize.height,
    };
  };
  switch (type) {
    case 'bedroom': return [createFurniture('bed', centerX - GRID_SIZE * 2, centerY - GRID_SIZE), createFurniture('nightstand', bounds.x + 20, centerY - GRID_SIZE * 0.5), createFurniture('wardrobe', centerX - GRID_SIZE * 1.5, bounds.y + 20)];
    case 'living': return [createFurniture('sofa', centerX - GRID_SIZE * 2.5, centerY + GRID_SIZE), createFurniture('coffee-table', centerX - GRID_SIZE * 1.2, centerY - GRID_SIZE * 0.5), createFurniture('tv-unit', centerX - GRID_SIZE * 1.8, bounds.y + 20)];
    case 'kitchen': return [createFurniture('stove', bounds.x + 20, bounds.y + 20), createFurniture('sink', bounds.x + bounds.width / 2 - 10, bounds.y + 20), createFurniture('fridge', bounds.x + bounds.width - 40, bounds.y + 20)];
    case 'bathroom': return [createFurniture('toilet', bounds.x + 20, bounds.y + 20), createFurniture('sink', bounds.x + bounds.width - 40, bounds.y + 20), createFurniture('shower', bounds.x + bounds.width - 40, bounds.y + bounds.height - 40)];
    case 'office': return [createFurniture('desk', centerX - GRID_SIZE, centerY - GRID_SIZE), createFurniture('chair', centerX - GRID_SIZE * 0.5, centerY + GRID_SIZE)];
    case 'dining': return [createFurniture('dining-table', centerX - GRID_SIZE, centerY - GRID_SIZE), createFurniture('chair', centerX - GRID_SIZE * 1.5, centerY - GRID_SIZE * 2), createFurniture('chair', centerX + GRID_SIZE * 0.5, centerY - GRID_SIZE * 2)];
    default: return [];
  }
}

export default function Client() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOut, loading: authLoading } = useAuth();
  const canvasRef = useRef<HTMLDivElement>(null);

  // Persist last visited route so Landing can send the user back here.
  useEffect(() => {
    saveLastRoute(location.pathname + location.search);
  }, [location.pathname, location.search]);

  const viewer3DRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<'2d' | '3d'>('2d');
  const [activeCategory, setActiveCategory] = useState<ToolCategory>('rooms');
  const [activeTool, setActiveTool] = useState<string | null>('bedroom');
  const [isWalkthrough, setIsWalkthrough] = useState(false);
  const [selectedFurniture, setSelectedFurniture] = useState<{ roomId: string; furnitureId: string } | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clientSavedIds, setClientSavedIds] = useState<Set<string>>(new Set());
  const [clientSidebarTab, setClientSidebarTab] = useState<'workspace' | 'saved'>('workspace');
  const [theme, setTheme] = useState<Theme>('modern');
const [activeVariant, setActiveVariant] = useState<FurnitureVariant | undefined>(undefined);

  // AI Match sidebar state
  const [showMatchSidebar, setShowMatchSidebar] = useState(false);
  const [matchResults, setMatchResults] = useState<Array<ReturnType<typeof dbApartmentToEngine> & { score: number; perTypeScores: Partial<Record<RoomType, number>> }>>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<(ReturnType<typeof dbApartmentToEngine> & { score: number; perTypeScores?: Partial<Record<RoomType, number>> }) | null>(null);
  const [layoutNotes, setLayoutNotes] = useState('');
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [dbApartments, setDbApartments] = useState<DBApartment[]>([]);
  const [galleryApt, setGalleryApt] = useState<{ name: string; images: string[] } | null>(null);
  const [galleryIndex, setGalleryIndex] = useState(0);

  const parseImages = (url: string | null | undefined): string[] => {
    if (!url) return [];
    if (Array.isArray(url)) return (url as string[]).filter(Boolean);
    return String(url).split(',').map((s) => s.trim()).filter(Boolean);
  };
  const openGallery = (name: string, url: string | null | undefined) => {
    setGalleryApt({ name, images: parseImages(url) });
    setGalleryIndex(0);
  };

  const { state: floorPlan, setState: setFloorPlan, undo, redo, canUndo, canRedo, reset } = useUndoRedo<FloorPlan>(initialFloorPlan);
  const { snapToGrid } = useFloorPlan();

  const fetchOwnerApartments = useCallback(async () => {
  const { data, error } = await supabase
    .from('apartments')
    .select('*')
    .eq('status', 'available')  // ← كل الشقق المتاحة من كل الـ owners
    .order('created_at', { ascending: false });

  if (error) throw error;
  const rows = (data ?? []) as DBApartment[];
  setDbApartments(rows);
  return rows;
}, []);
  // Load favorites from database
  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const { data } = await supabase
          .from('favorites')
          .select('apartment_id')
          .eq('user_id', user.id);
        if (data) {
          setClientSavedIds(new Set(data.map((f: any) => f.apartment_id)));
        }
      } catch { /* */ }
    })();
  }, [user]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(floorPlan)); } catch { /* */ }
  }, [floorPlan]);

  useEffect(() => {
    fetchOwnerApartments().catch(() => {
      setDbApartments([]);
    });
  }, [fetchOwnerApartments]);

  const toggleClientSaved = async (aptId: string) => {
    if (!user) return;
    const isSaved = clientSavedIds.has(aptId);
    // Optimistic update
    setClientSavedIds(prev => {
      const next = new Set(prev);
      if (isSaved) next.delete(aptId); else next.add(aptId);
      return next;
    });

    if (isSaved) {
      toast.info('Removed from saved');
      await supabase.from('favorites').delete().eq('user_id', user.id).eq('apartment_id', aptId);
    } else {
      toast.success('Design saved');
      await supabase.from('favorites').insert({ user_id: user.id, apartment_id: aptId } as any);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if ((e.metaKey || e.ctrlKey) && e.key === 'y') { e.preventDefault(); redo(); }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedFurniture) { e.preventDefault(); handleDeleteFurniture(selectedFurniture.roomId, selectedFurniture.furnitureId); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, selectedFurniture]);

const handleCategoryChange = (category: ToolCategory) => {
  setActiveCategory(category);
  setActiveVariant(undefined); // ← السطر الجديد
  if (category === 'rooms') setActiveTool('bedroom');
  else if (category === 'furniture') setActiveTool('bed');
  else setActiveTool(null);
};

const handleToolSelect = (tool: string) => { 
  setActiveTool(activeTool === tool ? null : tool);
  setActiveVariant(undefined);
};

  const handleAddRoom = useCallback((bounds: { x: number; y: number; width: number; height: number }, type: RoomType) => {
    setFloorPlan((prev) => {
      const roomId = Math.random().toString(36).substring(2, 11);
      const walls = [
        { id: Math.random().toString(36).substring(2, 11), start: { x: bounds.x, y: bounds.y }, end: { x: bounds.x + bounds.width, y: bounds.y }, thickness: 10, openings: [] },
        { id: Math.random().toString(36).substring(2, 11), start: { x: bounds.x + bounds.width, y: bounds.y }, end: { x: bounds.x + bounds.width, y: bounds.y + bounds.height }, thickness: 10, openings: [] },
        { id: Math.random().toString(36).substring(2, 11), start: { x: bounds.x + bounds.width, y: bounds.y + bounds.height }, end: { x: bounds.x, y: bounds.y + bounds.height }, thickness: 10, openings: [] },
        { id: Math.random().toString(36).substring(2, 11), start: { x: bounds.x, y: bounds.y + bounds.height }, end: { x: bounds.x, y: bounds.y }, thickness: 10, openings: [] },
      ];
      const furniture = getThemedAutoFurniture(type, bounds, floorPlan.theme ?? 'modern');
      const newRoom = { id: roomId, type, walls, bounds, furniture, color: getRoomColor(type) };
      return { ...prev, rooms: [...prev.rooms, newRoom], walls: [...prev.walls, ...walls] };
    });
  }, [setFloorPlan]);

const handlePlaceFurniture = useCallback((roomId: string, furnitureType: FurnitureType, position: { x: number; y: number }) => {
  setFloorPlan((prev) => {
    const room = prev.rooms.find(r => r.id === roomId);
    if (!room) return prev;
    const dynamicSize = getDynamicFootprint(
      furnitureType,
      activeVariant,
      room.bounds,
      prev.theme ?? 'modern'
    );
    const newFurniture = { 
      id: Math.random().toString(36).substring(2, 11), 
      type: furnitureType, 
      variant: activeVariant,
      theme: prev.theme ?? 'modern',
      position, 
      rotation: 0, 
      width: dynamicSize.width,
      height: dynamicSize.height
    };
    return { ...prev, rooms: prev.rooms.map(r => r.id === roomId ? { ...r, furniture: [...r.furniture, newFurniture] } : r) };
  });
}, [setFloorPlan, activeVariant]);

  const handleUpdateRoom = useCallback((roomId: string, newBounds: { x: number; y: number; width: number; height: number }) => {
    setFloorPlan((prev) => ({
      ...prev,
      rooms: prev.rooms.map(r => {
        if (r.id !== roomId) return r;
        const oldBounds = r.bounds;
        // Scale factors for proportional furniture movement
        const scaleX = newBounds.width / oldBounds.width;
        const scaleY = newBounds.height / oldBounds.height;
        return {
          ...r,
          bounds: newBounds,
          walls: [
            { ...r.walls[0], start: { x: newBounds.x, y: newBounds.y }, end: { x: newBounds.x + newBounds.width, y: newBounds.y } },
            { ...r.walls[1], start: { x: newBounds.x + newBounds.width, y: newBounds.y }, end: { x: newBounds.x + newBounds.width, y: newBounds.y + newBounds.height } },
            { ...r.walls[2], start: { x: newBounds.x + newBounds.width, y: newBounds.y + newBounds.height }, end: { x: newBounds.x, y: newBounds.y + newBounds.height } },
            { ...r.walls[3], start: { x: newBounds.x, y: newBounds.y + newBounds.height }, end: { x: newBounds.x, y: newBounds.y } },
          ],
          furniture: r.furniture.map(f => {
            // Compute relative position within old room, then map to new room
            const relX = (f.position.x - oldBounds.x) / oldBounds.width;
            const relY = (f.position.y - oldBounds.y) / oldBounds.height;
            return {
              ...f,
              position: {
                x: newBounds.x + relX * newBounds.width,
                y: newBounds.y + relY * newBounds.height,
              },
              width: f.width * scaleX,
              height: f.height * scaleY,
            };
          }),
        };
      }),
    }));
  }, [setFloorPlan]);

  const handleDeleteFurniture = useCallback((roomId: string, furnitureId: string) => {
    setFloorPlan((prev) => ({ ...prev, rooms: prev.rooms.map(r => r.id === roomId ? { ...r, furniture: r.furniture.filter(f => f.id !== furnitureId) } : r) }));
    setSelectedFurniture(null);
  }, [setFloorPlan]);

  const handleSelectFurniture = useCallback((roomId: string | null, furnitureId: string | null) => {
    if (roomId && furnitureId) setSelectedFurniture({ roomId, furnitureId });
    else setSelectedFurniture(null);
  }, []);
const handleThemeChange = useCallback((newTheme: Theme) => {
  setTheme(newTheme);
  setFloorPlan(prev => ({ ...prev, theme: newTheme }));
}, [setFloorPlan]);
  const handleClear = useCallback(() => { undo(); }, [undo]);

  const handleClearAll = useCallback(() => { setShowClearConfirm(true); }, []);
  const confirmClearAll = useCallback(() => {
    const emptyPlan: FloorPlan = { rooms: [], walls: [], gridSize: GRID_SIZE };
    reset(emptyPlan); localStorage.removeItem(STORAGE_KEY); setSelectedFurniture(null); setShowClearConfirm(false);
    toast.success('Floor plan cleared');
  }, [reset]);

  // ─── AI MATCH ────────────────────────────────────────────────
  const handleAIMatch = useCallback(async () => {
    if (floorPlan.rooms.length === 0) {
      toast.error('Draw some rooms first');
      return;
    }

    setShowMatchSidebar(true);
    setIsAnalyzing(true);
    setMatchResults([]);
    setSelectedMatch(null);

    try {
      const latestApartments = await fetchOwnerApartments();
      const sketch = extractSketchData(floorPlan);
      const results = latestApartments
        .map(apt => {
          const converted = dbApartmentToEngine(apt);
          const { overall, perType } = scoreSimilarity(sketch, converted, layoutNotes);
          return { ...converted, score: overall, perTypeScores: perType };
        })
        .filter(r => r.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);

      setMatchResults(results);
    } catch {
      toast.error('Unable to load your apartments');
      setMatchResults([]);
    } finally {
      setIsAnalyzing(false);
    }
  }, [fetchOwnerApartments, floorPlan, layoutNotes]);
const incrementViews = useCallback(async (aptId: string) => {
  const { data } = await supabase
    .from('apartments')
    .select('views')
    .eq('id', aptId)
    .single();
  const currentViews = (data as any)?.views || 0;
  await supabase
    .from('apartments')
    .update({ views: currentViews + 1 } as any)
    .eq('id', aptId);
}, []);
 return (
    <div className="h-screen flex flex-col bg-[#121212] overflow-hidden">
      {/* Top Bar — minimal: 2D/3D center + AI Match right */}
      <div className="h-12 bg-[#161616] border-b border-white/5 flex items-center justify-between px-4 relative">
        {/* Left: Back to home + rooms count */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              markStayOnHome();
              if (window.history.length > 1) navigate(-1);
              else navigate('/');
            }}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white border border-white/15 bg-transparent hover:bg-[#2563EB] hover:border-[#2563EB] transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </button>
          <span className="text-xs text-white/30">Rooms: <span className="text-white/60 font-medium">{floorPlan.rooms.length}</span></span>
        </div>

        {/* Center: 2D / 3D toggle */}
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

        {/* Right: AI Match + Sign Out */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleAIMatch}
            className="flex items-center gap-2 rounded-lg px-5 py-1.5 text-xs font-medium text-white border border-white/15 bg-transparent hover:bg-[#2563EB] hover:border-[#2563EB] transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Match
          </button>
          <button
            onClick={() => signOut()}
            className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-white border border-white/15 bg-transparent hover:bg-[#2563EB] hover:border-[#2563EB] transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {clientSidebarTab === 'saved' ? (
          /* ─── SAVED DESIGNS VIEW ─── */
          <div className="flex-1 overflow-y-auto p-8">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-medium text-white">Saved Designs</h2>
                <p className="text-xs text-white/35 mt-1">Your curated collection of saved apartment designs</p>
              </div>
              <button
                onClick={() => setClientSidebarTab('workspace')}
                className="flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs text-white border border-white/15 bg-transparent hover:bg-[#2563EB] hover:border-[#2563EB] transition-all"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Back to Workspace
              </button>
            </div>
            {(() => {
              const savedMatches = matchResults.filter(apt => clientSavedIds.has(apt.id));
              const savedFromDb = dbApartments
                .filter(apt => clientSavedIds.has(apt.id) && !savedMatches.some(m => m.id === apt.id))
                .map(apt => ({ ...dbApartmentToEngine(apt), score: 0, perTypeScores: {} as Partial<Record<RoomType, number>> }));
              const allSaved = [...savedMatches, ...savedFromDb];
              if (allSaved.length === 0) {
                return (
                  <div className="flex flex-col items-center justify-center py-24">
                    <Heart className="w-12 h-12 mb-4 text-white/15" />
                    <p className="text-sm text-center max-w-sm text-white/30">
                      Your gallery is empty. Save designs from AI Match to see them here.
                    </p>
                  </div>
                );
              }
              return (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                 {allSaved.map((apt: any) => (
  <motion.div
    key={apt.id}
    className="group relative cursor-pointer overflow-hidden rounded-2xl border border-white/5 bg-[#1a1a1a] transition-all hover:border-white/15"
  >
<div className="relative h-40 bg-[#1a1a1a] overflow-hidden rounded-t-xl">
  {(() => {
    // 1. بنجمع كل المتغيرات الممكنة اللي بتخزن الصور
    const propertyData = (apt as any).apartment || apt;
    const allImages = propertyData.images || propertyData.image_url || propertyData.imageUrl || (apt as any).image_url;

    // 2. أهم خطوة: بناخد أول عنصر بس من الـ Array (دي أول صورة إنتي رافعاها)
    const firstImage = Array.isArray(allImages) ? allImages[0] : allImages;

    // 3. لو فيه صورة، بنعرضها، لو مفيش، بنعرض شكل احتياطي
    if (firstImage && typeof firstImage === 'string' && firstImage.length > 5) {
      return (
        <img 
          src={firstImage} 
          className="absolute inset-0 w-full h-full object-cover" 
          alt="First image"
          onError={(e) => {
            // لو الصورة باظت، بنعرض شكل "Error" نضيف
            (e.target as any).parentElement.innerHTML = '<div class="flex h-full items-center justify-center bg-white/5"><div class="w-8 h-8 rounded-full border-2 border-white/10 border-t-white/30 animate-spin"></div></div>';
          }}
        />
      );
    }
    
    // لو ملقاش صور خالص بيعرض أيقونة الصورة المطفية
    return (
      <div className="flex h-full items-center justify-center bg-white/5">
        <ImageIcon className="w-8 h-8 text-white/10" />
      </div>
    );
  })()}

  {/* زرار القلب مكانه مظبوط */}
  <button
    onClick={(e) => {
      e.stopPropagation();
      toggleClientSaved(apt.id);
    }}
    className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/60 border border-white/10 hover:bg-black/80"
  >
    <Heart className="w-4 h-4 fill-white text-white" />
  </button>
</div>

    <div className="p-4">
      <h3 className="text-sm font-semibold text-white truncate">
        {apt.apartment?.name || apt.name || "Apartment"}
      </h3>
      <div className="flex items-center justify-between mt-2">
        <span className="text-xs text-white/40">
          {apt.apartment?.price || apt.price || "---"} EGP
        </span>
      </div>
    </div>
  </motion.div>
))}
                
                </div>
              );
            })()}
          </div>
        ) : (
          <>
            {/* Tool Sidebar */}
          <ToolSidebar
  activeCategory={activeCategory}
  activeTool={activeTool}
  activeVariant={activeVariant}
  theme={theme}
  onThemeChange={handleThemeChange}
  onVariantSelect={setActiveVariant}
  onCategoryChange={handleCategoryChange}
  onToolSelect={handleToolSelect}
  onClear={handleClear}
  onClearAll={handleClearAll}
  onUndo={undo}
  onRedo={redo}
  canUndo={canUndo}
  canRedo={canRedo}
  onAIMatch={handleAIMatch}
  onSavedDesigns={() => {
    setClientSidebarTab('saved');
    setShowMatchSidebar(false);
  }}
  savedCount={clientSavedIds.size}
  isSavedActive={false}
/>

            {/* Canvas Area + Layout Notes */}
            <div className="flex-1 flex flex-col">
              <div className="flex-1 flex">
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
                        activeVariant={activeVariant}
                        onPlaceFurniture={handlePlaceFurniture}
                        onDeleteFurniture={handleDeleteFurniture}
                        onSelectFurniture={handleSelectFurniture}
                        selectedFurniture={selectedFurniture}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Floating Notes FAB */}
              <div className="relative">
                <button
                  onClick={() => setShowNotesModal(true)}
                  className="absolute bottom-4 right-4 z-10 w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white hover:bg-[#2563EB] hover:border-[#2563EB] transition-all shadow-lg"
                  title="Layout notes"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* AI Match Sidebar */}
            <AnimatePresence>
              {showMatchSidebar && (
                <motion.div
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: 340, opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                  className="h-full border-l border-white/5 bg-[#141414] flex flex-col overflow-hidden"
                >
                  {/* Sidebar Header */}
                  <div className="flex items-center justify-between px-4 py-3 border-b border-primary/20 bg-primary/10">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-white" />
                      <span className="text-sm font-medium text-white">AI Matches</span>
                    </div>
                    <button onClick={() => setShowMatchSidebar(false)} className="text-white/30 hover:text-white transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Room Navigation */}
                  {floorPlan.rooms.length > 0 && (
                    <div className="px-4 py-3 border-b border-white/5">
                      <p className="text-[10px] uppercase tracking-[0.2em] text-white/30 mb-2">Your Rooms</p>
                      <div className="flex flex-wrap gap-1.5">
                        {floorPlan.rooms.map((room) => {
                          const areaM2 = (room.bounds.width * room.bounds.height) / 1600;
                          return (
                            <span key={room.id} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] text-white/50">
                              {ROOM_LABELS[room.type]}
                              <span className="text-white/25">{areaM2.toFixed(0)}m²</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Results */}
                  <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
                    {isAnalyzing ? (
                      <div className="flex flex-col items-center justify-center py-16">
                        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin mb-4" />
                        <p className="text-xs text-white/40 tracking-wider">Analyzing sketch…</p>
                      </div>
                    ) : matchResults.length === 0 ? (
                      <div className="text-center py-16">
                        <p className="text-xs text-white/30">No Matches Found</p>
                        <p className="text-[10px] text-white/20 mt-1">Try adding more rooms to your sketch</p>
                      </div>
                    ) : (
                      matchResults.map((apt, i) => (
                        <motion.div
                          key={apt.id}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.08 }}
                          onClick={() => { setSelectedMatch(apt); incrementViews(apt.id); }}
                          className="group cursor-pointer rounded-xl border border-white/5 bg-[#1a1a1a] overflow-hidden hover:border-white/10 transition-all"
                        >
                          <div className="relative h-28 bg-white/[0.03]">
                            {apt.imageUrl ? (
  <img 
    src={Array.isArray(apt.imageUrl) ? apt.imageUrl[0] : apt.imageUrl} 
    alt={apt.name} 
    className="w-full h-full object-cover" 
  />
) : (
                              <div className="flex items-center justify-center h-full">
                                <ImageIcon className="w-6 h-6 text-white/10" />
                              </div>
                            )}
                            {/* Badge */}
                            {(() => {
                              const roomTypes = apt.rooms.reduce((acc, r) => {
                                acc[r.type] = (acc[r.type] || 0) + 1;
                                return acc;
                              }, {} as Record<string, number>);
                              const bed = roomTypes.bedroom || 0;
                              const bath = roomTypes.bathroom || 0;
                              const parts = [bed > 0 && `${bed} Bed`, bath > 0 && `${bath} Bath`].filter(Boolean);
                              const badgeText = parts.length > 0 ? parts.join(' • ') : apt.highlightFeature;
                              return badgeText ? (
                                <span className="absolute top-2 left-2 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white">
                                  {badgeText}
                                </span>
                              ) : null;
                            })()}
                            {/* Heart + Score */}
                            <div className="absolute top-2 right-2 flex items-center gap-1.5">
                              <button
                                onClick={(e) => { e.stopPropagation(); toggleClientSaved(apt.id); }}
                                className="rounded-full bg-black/60 backdrop-blur-sm p-1.5 transition-all hover:bg-black/80"
                              >
                                <Heart className={`w-3 h-3 transition-colors ${clientSavedIds.has(apt.id) ? 'fill-white text-white' : 'text-white/50 hover:text-white'}`} />
                              </button>
                              <div className="rounded bg-[#2563EB] px-2 py-0.5">
                                <span className="text-[10px] font-bold text-white">{apt.score}%</span>
                              </div>
                            </div>
                          </div>

                          <div className="p-3">
                            <h4 className="text-sm font-medium text-white truncate">{apt.name}</h4>
                            <div className="flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 text-white/30" />
                              <span className="text-[10px] text-white/30">{apt.location}</span>
                            </div>

                            {apt.description && (
                              <p className="text-[10px] text-white/30 line-clamp-2 mt-1.5">{apt.description}</p>
                            )}

                            {/* Room Breakdown */}
                            {apt.breakdown.length > 0 && (
                              <div className="mt-2 pt-2 border-t border-white/5">
                                <p className="text-[9px] uppercase tracking-wider text-white/30 mb-1">Rooms</p>
                                <div className="space-y-0.5">
                                  {apt.breakdown.map((b) => (
                                    <div key={b.type} className="flex items-center justify-between text-[10px]">
                                      <span className="text-white/55">
                                        {ROOM_LABELS[b.type]}{b.count > 1 ? ` (${b.count})` : ''}
                                      </span>
                                      <span className="text-white/35">{b.avgArea.toFixed(1)} m²{b.count > 1 ? ' ea' : ''}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Per-room match */}
                            {Object.keys(apt.perTypeScores).length > 0 && (
                              <div className="mt-2 pt-2 border-t border-white/5">
                                <p className="text-[9px] uppercase tracking-wider text-white/30 mb-1">Room Matching</p>
                                <div className="space-y-0.5">
                                  {Object.entries(apt.perTypeScores).map(([t, s]) => (
                                    <div key={t} className="flex items-center justify-between text-[10px]">
                                      <span className="text-white/55">{ROOM_LABELS[t as RoomType]}</span>
                                      <span className={s! >= 70 ? 'text-emerald-400' : s! >= 40 ? 'text-amber-400' : 'text-red-400'}>
                                        {s}%
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                              <span className="text-xs font-medium text-white">{apt.price}</span>
                              <span className="text-[10px] text-white/30">{apt.totalArea} m²</span>
                            </div>

                            {/* Overall match highlight */}
                            <div className="mt-2 rounded-md bg-[#2563EB]/15 border border-[#2563EB]/30 px-2 py-1 text-center">
                              <span className="text-[10px] font-bold text-[#60a5fa]">Overall Match: {apt.score}%</span>
                            </div>

                            <div className="flex justify-end mt-2">
                              <button
                                onClick={(e) => { e.stopPropagation(); openGallery(apt.name, apt.imageUrl); }}
                                className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 hover:bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/80 transition-colors"
                              >
                                <ImageIcon className="w-3 h-3" />
                                View Images
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>

      {/* AI Match Detail Modal */}
      <AnimatePresence>
        {selectedMatch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setSelectedMatch(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-white/10 bg-[#161616] overflow-hidden"
            >
             {selectedMatch.imageUrl && (
  <div className="relative">
    <img 
      src={Array.isArray(selectedMatch.imageUrl) ? selectedMatch.imageUrl[0] : selectedMatch.imageUrl} 
      alt={selectedMatch.name} 
      className="w-full h-52 object-cover" 
    />
                  <div className="absolute top-3 right-3 rounded bg-[#2563EB] px-3 py-1">
                    <span className="text-xs font-bold text-white">{selectedMatch.score}% Match</span>
                  </div>
                </div>
              )}
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-lg font-medium text-white">{selectedMatch.name}</h2>
                    <p className="text-xs text-white/40 mt-0.5">{selectedMatch.location}</p>
                  </div>
                  <button onClick={() => setSelectedMatch(null)} className="text-white/30 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {selectedMatch.description && <p className="text-sm text-white/50 leading-relaxed">{selectedMatch.description}</p>}

                {selectedMatch.highlightFeature && (
                  <span className="inline-block rounded-full border border-white/15 bg-transparent px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                    {selectedMatch.highlightFeature}
                  </span>
                )}

                <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-white/30 mb-1">Price</p>
                    <p className="text-base font-medium text-white">{selectedMatch.price}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-white/30 mb-1">Area</p>
                    <p className="text-base font-medium text-white">{selectedMatch.totalArea} m²</p>
                  </div>
                </div>

                {selectedMatch.breakdown.length > 0 && (
                  <div className="border-t border-white/5 pt-4">
                    <p className="text-[10px] uppercase tracking-wider text-white/30 mb-3">Room Breakdown</p>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedMatch.breakdown.map((b) => (
                        <div key={b.type} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
                          <span className="text-xs text-white/60">
                            {ROOM_LABELS[b.type]}{b.count > 1 ? ` (${b.count})` : ''}
                          </span>
                          <span className="text-xs font-medium text-white">
                            {b.avgArea.toFixed(1)} m²{b.count > 1 ? ' ea' : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedMatch.perTypeScores && Object.keys(selectedMatch.perTypeScores).length > 0 && (
                  <div className="border-t border-white/5 pt-4">
                    <p className="text-[10px] uppercase tracking-wider text-white/30 mb-3">Room Matching</p>
                    <div className="space-y-1.5">
                      {Object.entries(selectedMatch.perTypeScores).map(([t, s]) => (
                        <div key={t} className="flex items-center gap-3">
                          <span className="text-xs text-white/60 w-28">{ROOM_LABELS[t as RoomType]}</span>
                          <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className={`h-full ${s! >= 70 ? 'bg-emerald-400' : s! >= 40 ? 'bg-amber-400' : 'bg-red-400'}`}
                              style={{ width: `${s}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium text-white w-10 text-right">{s}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border-t border-white/5 pt-4 rounded-lg bg-[#2563EB]/15 border border-[#2563EB]/30 px-4 py-3 text-center">
                  <p className="text-[10px] uppercase tracking-wider text-white/50">Overall Match</p>
                  <p className="text-2xl font-bold text-[#60a5fa] mt-1">{selectedMatch.score}%</p>
                </div>
{/* Contact Owner - WhatsApp Section */}
<div className="mt-4 border-t border-white/5 pt-4">
  {(selectedMatch as any)?.ownerPhone ? (
    <a
      href={`https://wa.me/${(selectedMatch as any).ownerPhone.toString().replace(/\D/g, '').replace(/^0/, '20')}`}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-center gap-2 w-full py-3 bg-[#25D366] text-white rounded-xl font-bold hover:bg-[#128C7E] transition-all"
    >
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.72.938 3.659 1.435 5.709 1.436h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
      </svg>
      WhatsApp Owner
    </a>
  ) : (
    <p className="text-white/40 text-center text-xs italic py-2">WhatsApp Contact Unavailable</p>
  )}
</div>
              </div> {/* قفلة الـ content div */}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Layout Notes Modal */}
      <Dialog open={showNotesModal} onOpenChange={setShowNotesModal}>
        <DialogContent className="bg-[#161616] border-white/10 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white text-sm">Layout notes</DialogTitle>
            <DialogDescription className="text-white/40 text-xs">
              Describe specific layout preferences for AI matching.
            </DialogDescription>
          </DialogHeader>
          <textarea
            value={layoutNotes}
            onChange={(e) => setLayoutNotes(e.target.value)}
            placeholder="e.g., I want the kitchen near the terrace"
            rows={4}
            className="w-full bg-transparent border border-white/15 rounded-lg px-3 py-2 text-xs text-white placeholder:text-white/25 focus:outline-none focus:border-[#2563EB] resize-none"
          />
          <button
            onClick={() => setShowNotesModal(false)}
            className="w-full py-2 rounded-lg text-xs font-medium text-white bg-[#2563EB] hover:bg-[#2563EB]/90 transition-all"
          >
            Done
          </button>
        </DialogContent>
      </Dialog>

      {/* Clear All Confirmation */}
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

      {/* Image Gallery Modal */}
      <Dialog open={!!galleryApt} onOpenChange={(o) => !o && setGalleryApt(null)}>
        <DialogContent className="bg-[#0d0d0d] border-white/10 max-w-2xl p-0 overflow-hidden">
          <DialogHeader className="px-5 pt-4 pb-2">
            <DialogTitle className="text-white text-sm">{galleryApt?.name ?? 'Images'}</DialogTitle>
            <DialogDescription className="text-white/40 text-xs">
              {galleryApt && galleryApt.images.length > 0
                ? `Image ${galleryIndex + 1} / ${galleryApt.images.length}`
                : 'No images available'}
            </DialogDescription>
          </DialogHeader>
          <div className="relative bg-black aspect-video flex items-center justify-center">
            {galleryApt && galleryApt.images.length > 0 ? (
              <>
                <img
                  src={galleryApt.images[galleryIndex]}
                  alt={`${galleryApt.name} ${galleryIndex + 1}`}
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    console.error('Image failed to load:', galleryApt.images[galleryIndex]);
                    (e.currentTarget as HTMLImageElement).src = '/placeholder.svg';
                  }}
                />
                {galleryApt.images.length > 1 && (
                  <>
                    <button
                      onClick={() => setGalleryIndex((i) => (i - 1 + galleryApt.images.length) % galleryApt.images.length)}
                      className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 hover:bg-black/80 p-2 text-white"
                      aria-label="Previous image"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => setGalleryIndex((i) => (i + 1) % galleryApt.images.length)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 hover:bg-black/80 p-2 text-white"
                      aria-label="Next image"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 text-[11px] text-white">
                      {galleryIndex + 1} / {galleryApt.images.length}
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="text-white/40 text-sm py-16">No images available</div>
            )}
          </div>
          {galleryApt && galleryApt.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-3 bg-[#0d0d0d] border-t border-white/5">
              {galleryApt.images.map((src, idx) => (
                <button
                  key={idx}
                  onClick={() => setGalleryIndex(idx)}
                  className={`flex-shrink-0 w-16 h-12 rounded overflow-hidden border-2 transition-colors ${idx === galleryIndex ? 'border-[#2563EB]' : 'border-transparent opacity-60 hover:opacity-100'}`}
                >
                  <img
                    src={src}
                    alt={`thumb ${idx + 1}`}
                    className="w-full h-full object-cover"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/placeholder.svg'; }}
                  />
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}