import { useRef, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { FloorPlan, Room, Point, RoomType, ToolCategory, ROOM_LABELS } from '@/types/floorplan';

interface Canvas2DProps {
  floorPlan: FloorPlan;
  activeCategory: ToolCategory;
  activeTool: string | null;
  onAddRoom: (bounds: { x: number; y: number; width: number; height: number }, type: RoomType) => void;
  onUpdateRoom?: (roomId: string, bounds: { x: number; y: number; width: number; height: number }) => void;
  snapToGrid: (point: Point) => Point;
}

const GRID_SIZE = 20;
const PIXELS_PER_METER = 40;
const MIN_ROOM_PX = 40; // 1 meter minimum
const HANDLE_SIZE = 8;
const EDGE_HIT = 12;

type ResizeEdge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export function Canvas2D({ 
  floorPlan, 
  activeCategory, 
  activeTool, 
  onAddRoom,
  onUpdateRoom,
  snapToGrid 
}: Canvas2DProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawStart, setDrawStart] = useState<Point | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<Point | null>(null);
  const [mousePos, setMousePos] = useState<Point>({ x: 0, y: 0 });

  // Resize state
  const [resizing, setResizing] = useState<{ roomId: string; edge: ResizeEdge; originalBounds: { x: number; y: number; width: number; height: number }; startPoint: Point } | null>(null);
  const [resizePreview, setResizePreview] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  const getCanvasPoint = useCallback((e: React.MouseEvent): Point => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  const computeResizedBounds = useCallback((original: { x: number; y: number; width: number; height: number }, edge: ResizeEdge, startPt: Point, currentPt: Point) => {
    const snapped = snapToGrid(currentPt);
    const dx = snapped.x - snapToGrid(startPt).x;
    const dy = snapped.y - snapToGrid(startPt).y;
    let { x, y, width, height } = original;

    if (edge.includes('e')) width = Math.max(MIN_ROOM_PX, original.width + dx);
    if (edge.includes('w')) { const newW = Math.max(MIN_ROOM_PX, original.width - dx); x = original.x + original.width - newW; width = newW; }
    if (edge.includes('s')) height = Math.max(MIN_ROOM_PX, original.height + dy);
    if (edge.includes('n')) { const newH = Math.max(MIN_ROOM_PX, original.height - dy); y = original.y + original.height - newH; height = newH; }

    return { x, y, width, height };
  }, [snapToGrid]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const point = getCanvasPoint(e);

    // Check for resize handle hit first
    for (const room of floorPlan.rooms) {
      const edge = hitTestEdge(room.bounds, point);
      if (edge) {
        e.stopPropagation();
        setResizing({ roomId: room.id, edge, originalBounds: { ...room.bounds }, startPoint: point });
        setResizePreview({ ...room.bounds });
        return;
      }
    }

    if (activeCategory !== 'rooms' || !activeTool) return;
    const snapped = snapToGrid(point);
    setIsDrawing(true);
    setDrawStart(snapped);
    setDrawCurrent(snapped);
  }, [activeCategory, activeTool, getCanvasPoint, snapToGrid, floorPlan.rooms]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const point = getCanvasPoint(e);
    setMousePos(point);

    if (resizing) {
      const newBounds = computeResizedBounds(resizing.originalBounds, resizing.edge, resizing.startPoint, point);
      setResizePreview(newBounds);
      return;
    }

    if (isDrawing) {
      setDrawCurrent(snapToGrid(point));
      return;
    }

    // Update cursor based on hover
    if (canvasRef.current) {
      let cursor = 'crosshair';
      for (const room of floorPlan.rooms) {
        const edge = hitTestEdge(room.bounds, point);
        if (edge) { cursor = edgeCursor(edge); break; }
      }
      canvasRef.current.style.cursor = cursor;
    }
  }, [isDrawing, resizing, getCanvasPoint, snapToGrid, computeResizedBounds, floorPlan.rooms]);

  const handleMouseUp = useCallback(() => {
    if (resizing) {
      if (resizePreview && onUpdateRoom) {
        onUpdateRoom(resizing.roomId, resizePreview);
      }
      setResizing(null);
      setResizePreview(null);
      // Reset cursor immediately
      if (canvasRef.current) canvasRef.current.style.cursor = 'crosshair';
      return;
    }

    if (isDrawing && drawStart && drawCurrent && activeTool) {
      const minX = Math.min(drawStart.x, drawCurrent.x);
      const minY = Math.min(drawStart.y, drawCurrent.y);
      const width = Math.abs(drawCurrent.x - drawStart.x);
      const height = Math.abs(drawCurrent.y - drawStart.y);
      if (width >= MIN_ROOM_PX && height >= MIN_ROOM_PX) {
        onAddRoom({ x: minX, y: minY, width, height }, activeTool as RoomType);
      }
    }

    setIsDrawing(false);
    setDrawStart(null);
    setDrawCurrent(null);
  }, [isDrawing, drawStart, drawCurrent, activeTool, onAddRoom, resizing, resizePreview, onUpdateRoom]);

  const formatMeasurement = (pixels: number): string => `${(pixels / PIXELS_PER_METER).toFixed(1)}m`;

  const getDrawingRect = () => {
    if (!drawStart || !drawCurrent) return null;
    return {
      x: Math.min(drawStart.x, drawCurrent.x),
      y: Math.min(drawStart.y, drawCurrent.y),
      width: Math.abs(drawCurrent.x - drawStart.x),
      height: Math.abs(drawCurrent.y - drawStart.y),
    };
  };

  const drawingRect = getDrawingRect();

  // Find the room being resized to show preview bounds
  const resizingRoom = resizing ? floorPlan.rooms.find(r => r.id === resizing.roomId) : null;

  return (
    <div
      ref={canvasRef}
      className="flex-1 blueprint-canvas relative overflow-hidden cursor-crosshair"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        {/* Rooms */}
        {floorPlan.rooms.map((room) => {
          const bounds = (resizing && resizing.roomId === room.id && resizePreview) ? resizePreview : room.bounds;
          return <RoomShape key={room.id} room={room} overrideBounds={bounds} />;
        })}

        {/* Resize handles for all rooms */}
        {!isDrawing && floorPlan.rooms.map((room) => {
          const bounds = (resizing && resizing.roomId === room.id && resizePreview) ? resizePreview : room.bounds;
          return <ResizeHandles key={`h-${room.id}`} bounds={bounds} />;
        })}

        {/* Drawing preview */}
        {drawingRect && drawingRect.width > 0 && drawingRect.height > 0 && (
          <>
            <motion.rect
              x={drawingRect.x} y={drawingRect.y}
              width={drawingRect.width} height={drawingRect.height}
              fill="hsla(217, 91%, 60%, 0.1)" stroke="hsl(217, 91%, 60%)"
              strokeWidth="2" strokeDasharray="8 4"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            />
            <WallRects b={drawingRect} />
            {/* Width label */}
            <g transform={`translate(${drawingRect.x + drawingRect.width / 2}, ${drawingRect.y - 20})`}>
              <rect x="-24" y="-10" width="48" height="20" rx="4" fill="hsl(217, 60%, 15%)" stroke="hsl(217, 80%, 50%)" strokeWidth="1" />
              <text textAnchor="middle" dy="4" fill="hsl(217, 70%, 75%)" fontSize="11" fontFamily="monospace">{formatMeasurement(drawingRect.width)}</text>
            </g>
            {/* Height label */}
            <g transform={`translate(${drawingRect.x + drawingRect.width + 20}, ${drawingRect.y + drawingRect.height / 2})`}>
              <rect x="-24" y="-10" width="48" height="20" rx="4" fill="hsl(217, 60%, 15%)" stroke="hsl(217, 80%, 50%)" strokeWidth="1" />
              <text textAnchor="middle" dy="4" fill="hsl(217, 70%, 75%)" fontSize="11" fontFamily="monospace">{formatMeasurement(drawingRect.height)}</text>
            </g>
          </>
        )}
      </svg>

      {/* Total Apartment Area */}
      {floorPlan.rooms.length > 0 && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-xl bg-card/95 border border-primary/40 shadow-lg backdrop-blur-sm z-50">
          <p className="text-sm font-bold text-primary tracking-wide">
            Total Apartment Area:{' '}
            <span className="text-lg text-foreground">
              {floorPlan.rooms.reduce((sum, r) => {
                const b = (resizing && resizing.roomId === r.id && resizePreview) ? resizePreview : r.bounds;
                return sum + (b.width * b.height) / (PIXELS_PER_METER * PIXELS_PER_METER);
              }, 0).toFixed(1)} m²
            </span>
          </p>
        </div>
      )}

      {/* Coordinate display */}
      <div className="absolute bottom-4 left-4 px-3 py-2 rounded-lg bg-card/90 border border-border">
        <p className="text-xs font-mono text-muted-foreground">
          X: {formatMeasurement(mousePos.x)} | Y: {formatMeasurement(mousePos.y)}
        </p>
      </div>

      {/* Empty state */}
      {floorPlan.rooms.length === 0 && !isDrawing && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <p className="text-muted-foreground text-lg">Select a room type and draw on the canvas</p>
            <p className="text-muted-foreground/60 text-sm mt-2">Click and drag to create rooms</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---- Helpers ---- */

function hitTestEdge(bounds: { x: number; y: number; width: number; height: number }, p: Point): ResizeEdge | null {
  const { x, y, width, height } = bounds;
  const r = x + width;
  const b = y + height;
  const h = EDGE_HIT;

  const onLeft = Math.abs(p.x - x) < h && p.y > y - h && p.y < b + h;
  const onRight = Math.abs(p.x - r) < h && p.y > y - h && p.y < b + h;
  const onTop = Math.abs(p.y - y) < h && p.x > x - h && p.x < r + h;
  const onBottom = Math.abs(p.y - b) < h && p.x > x - h && p.x < r + h;

  if (onTop && onLeft) return 'nw';
  if (onTop && onRight) return 'ne';
  if (onBottom && onLeft) return 'sw';
  if (onBottom && onRight) return 'se';
  if (onTop) return 'n';
  if (onBottom) return 's';
  if (onLeft) return 'w';
  if (onRight) return 'e';
  return null;
}

function edgeCursor(edge: ResizeEdge): string {
  const map: Record<ResizeEdge, string> = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' };
  return map[edge];
}

function ResizeHandles({ bounds }: { bounds: { x: number; y: number; width: number; height: number } }) {
  const { x, y, width, height } = bounds;
  const hs = HANDLE_SIZE;
  const corners = [
    { cx: x, cy: y },
    { cx: x + width, cy: y },
    { cx: x, cy: y + height },
    { cx: x + width, cy: y + height },
  ];
  const edges = [
    { cx: x + width / 2, cy: y },
    { cx: x + width / 2, cy: y + height },
    { cx: x, cy: y + height / 2 },
    { cx: x + width, cy: y + height / 2 },
  ];
  return (
    <g>
      {corners.map((c, i) => (
        <rect key={`c${i}`} x={c.cx - hs / 2} y={c.cy - hs / 2} width={hs} height={hs} fill="hsl(217, 91%, 60%)" stroke="hsl(217, 100%, 80%)" strokeWidth="1" rx="1" />
      ))}
      {edges.map((c, i) => (
        <rect key={`e${i}`} x={c.cx - hs / 2} y={c.cy - hs / 2} width={hs} height={hs} fill="hsl(217, 70%, 45%)" stroke="hsl(217, 90%, 70%)" strokeWidth="1" rx="1" />
      ))}
    </g>
  );
}

function WallRects({ b }: { b: { x: number; y: number; width: number; height: number } }) {
  return (
    <>
      <rect x={b.x - 5} y={b.y - 5} width={b.width + 10} height={10} fill="hsl(217, 60%, 20%)" stroke="hsl(217, 80%, 65%)" strokeWidth="1" />
      <rect x={b.x - 5} y={b.y + b.height - 5} width={b.width + 10} height={10} fill="hsl(217, 60%, 20%)" stroke="hsl(217, 80%, 65%)" strokeWidth="1" />
      <rect x={b.x - 5} y={b.y - 5} width={10} height={b.height + 10} fill="hsl(217, 60%, 20%)" stroke="hsl(217, 80%, 65%)" strokeWidth="1" />
      <rect x={b.x + b.width - 5} y={b.y - 5} width={10} height={b.height + 10} fill="hsl(217, 60%, 20%)" stroke="hsl(217, 80%, 65%)" strokeWidth="1" />
    </>
  );
}

function RoomShape({ room, overrideBounds }: { room: Room; overrideBounds?: { x: number; y: number; width: number; height: number } }) {
  const bounds = overrideBounds || room.bounds;
  const { type, furniture } = room;
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const area = ((bounds.width / PIXELS_PER_METER) * (bounds.height / PIXELS_PER_METER)).toFixed(1);
  const dimW = (bounds.width / PIXELS_PER_METER).toFixed(1);
  const dimH = (bounds.height / PIXELS_PER_METER).toFixed(1);

  const textShadow = "drop-shadow(0px 0px 3px rgba(0,0,0,0.9)) drop-shadow(0px 0px 6px rgba(0,0,0,0.5))";

  return (
    <g>
      <rect x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height} fill={room.color} stroke="transparent" />
      <WallRects b={bounds} />

      {/* Furniture rendered BELOW labels */}
      {furniture.map((item) => (
        <FurnitureIcon key={item.id} furniture={item} />
      ))}

      {/* Labels on TOP of everything with text shadow for readability */}
      <text x={cx} y={cy - 10} textAnchor="middle" dominantBaseline="middle" fill="#FFFFFF" fontSize="13" fontWeight="700" style={{ filter: textShadow }} pointerEvents="none">
        {ROOM_LABELS[type]}
      </text>
      <text x={cx} y={cy + 8} textAnchor="middle" dominantBaseline="middle" fill="#FFFFFF" fontSize="12" fontWeight="600" style={{ filter: textShadow }} pointerEvents="none">
        {area} m²
      </text>
      <text x={cx} y={bounds.y + bounds.height + 18} textAnchor="middle" fill="hsl(217, 50%, 55%)" fontSize="10" fontFamily="monospace" pointerEvents="none">
        {dimW}m × {dimH}m
      </text>
    </g>
  );
}

function FurnitureIcon({ furniture }: { furniture: { type: string; position: Point; width: number; height: number; variant?: string } }) {
  const { type, position, width, height, variant } = furniture;
  const cx = position.x + width / 2;
  const cy = position.y + height / 2;
  switch (type) {
    case 'bed': {
      const fill = variant === 'luxury' ? 'hsl(340, 30%, 35%)' : variant === 'classic' ? 'hsl(25, 35%, 30%)' : 'hsl(220, 30%, 35%)';
      return <rect x={position.x} y={position.y} width={width} height={height} rx="4" fill={fill} stroke="hsl(220, 50%, 65%)" strokeWidth="1" />;
    }
    case 'sofa': {
      if (variant === 'l-shape') {
        // Approximate L: main bar + smaller block
        const armW = width * 0.35;
        return (
          <g>
            <rect x={position.x} y={position.y} width={width} height={height * 0.55} rx="3" fill="hsl(30, 45%, 38%)" stroke="hsl(30, 60%, 55%)" strokeWidth="1" />
            <rect x={position.x + width - armW} y={position.y + height * 0.45} width={armW} height={height * 0.55} rx="3" fill="hsl(30, 45%, 38%)" stroke="hsl(30, 60%, 55%)" strokeWidth="1" />
          </g>
        );
      }
      const fill = variant === 'classic' ? 'hsl(15, 40%, 38%)' : 'hsl(30, 50%, 40%)';
      return <rect x={position.x} y={position.y} width={width} height={height} rx="6" fill={fill} stroke="hsl(30, 60%, 55%)" strokeWidth="1" />;
    }
    case 'stove': return <rect x={position.x} y={position.y} width={width} height={height} rx="2" fill="hsl(0, 0%, 30%)" stroke="hsl(0, 70%, 50%)" strokeWidth="1" />;
    case 'fridge': return <rect x={position.x} y={position.y} width={width} height={height} rx="2" fill="hsl(200, 20%, 80%)" stroke="hsl(200, 30%, 60%)" strokeWidth="1" />;
    case 'toilet': return <ellipse cx={cx} cy={cy} rx={width / 2} ry={height / 2} fill="hsl(0, 0%, 90%)" stroke="hsl(200, 30%, 70%)" strokeWidth="1" />;
    case 'sink': return <rect x={position.x} y={position.y} width={width} height={height} rx="8" fill="hsl(0, 0%, 85%)" stroke="hsl(200, 30%, 70%)" strokeWidth="1" />;
    case 'desk': return <rect x={position.x} y={position.y} width={width} height={height} rx="2" fill="hsl(30, 40%, 35%)" stroke="hsl(30, 50%, 50%)" strokeWidth="1" />;
    case 'dining-table':
    case 'coffee-table': {
      if (variant === 'round') {
        return <ellipse cx={cx} cy={cy} rx={width / 2} ry={height / 2} fill="hsl(25, 40%, 40%)" stroke="hsl(25, 50%, 55%)" strokeWidth="1" />;
      }
      return <rect x={position.x} y={position.y} width={width} height={height} rx="4" fill="hsl(25, 40%, 40%)" stroke="hsl(25, 50%, 55%)" strokeWidth="1" />;
    }
    default: return <rect x={position.x} y={position.y} width={width} height={height} rx="2" fill="hsl(0, 0%, 40%)" stroke="hsl(0, 0%, 60%)" strokeWidth="1" />;
  }
}
