import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Bed,
  Sofa,
  UtensilsCrossed,
  Bath,
  Briefcase,
  CookingPot,
  Table,
  Laptop,
  Refrigerator,
  Flame,
  Undo2,
  Redo2,
  Trash2,
  Heart,
  Home,
  LogOut,
  Loader2,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { ToolCategory, FurnitureType, FurnitureVariant, Theme, THEME_LABELS } from '@/types/floorplan';
import { FURNITURE_VARIANTS } from '@/lib/furnitureVariants';
import { supabase } from '@/integrations/supabase/client';

interface ToolSidebarProps {
  activeCategory: ToolCategory;
  activeTool: string | null;
  activeVariant?: FurnitureVariant;
  theme?: Theme;
  onThemeChange?: (theme: Theme) => void;
  onVariantSelect?: (variant: FurnitureVariant) => void;
  onCategoryChange: (category: ToolCategory) => void;
  onToolSelect: (tool: string) => void;
  onClear: () => void;
  onClearAll?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onAIMatch?: () => void;
  onSavedDesigns?: () => void;
  savedCount?: number;
  isSavedActive?: boolean;
}

interface ToolItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

const roomTools: ToolItem[] = [
  { id: 'bedroom', label: 'Bedroom', icon: Bed },
  { id: 'living', label: 'Living Room', icon: Sofa },
  { id: 'kitchen', label: 'Kitchen', icon: CookingPot },
  { id: 'bathroom', label: 'Bathroom', icon: Bath },
  { id: 'office', label: 'Office', icon: Briefcase },
  { id: 'dining', label: 'Dining', icon: UtensilsCrossed },
];

const furnitureTools: ToolItem[] = [
  { id: 'bed', label: 'Bed', icon: Bed },
  { id: 'sofa', label: 'Sofa', icon: Sofa },
  { id: 'dining-table', label: 'Table', icon: Table },
  { id: 'desk', label: 'Desk', icon: Laptop },
  { id: 'stove', label: 'Stove', icon: Flame },
  { id: 'fridge', label: 'Fridge', icon: Refrigerator },
  { id: 'toilet', label: 'Toilet', icon: Bath },
  { id: 'sink', label: 'Sink', icon: Bath },
  { id: 'shower', label: 'Shower', icon: Bath },
];

const categories = [
  { id: 'rooms' as ToolCategory, label: 'Rooms', tools: roomTools },
  { id: 'furniture' as ToolCategory, label: 'Furniture', tools: furnitureTools },
];

const THEMES: Theme[] = ['modern', 'classic', 'minimal', 'luxury'];

export function ToolSidebar({
  activeCategory,
  activeTool,
  activeVariant,
  theme = 'modern',
  onThemeChange,
  onVariantSelect,
  onCategoryChange,
  onToolSelect,
  onClear,
  onClearAll,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onAIMatch,
  onSavedDesigns,
  savedCount = 0,
  isSavedActive = false,
}: ToolSidebarProps) {
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = useCallback(() => {
    localStorage.clear();
    sessionStorage.clear();
    supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    window.location.href = '/';
  }, []);

  const currentTools = categories.find(c => c.id === activeCategory)?.tools || [];
  const variantsForActive =
    activeCategory === 'furniture' && activeTool
      ? FURNITURE_VARIANTS[activeTool as FurnitureType]
      : undefined;

  return (
    <div className="w-56 bg-[#0D0D0D] border-r border-white/5 flex flex-col h-full">
      {/* Theme Selector — TOP, always visible */}
      <div className="px-3 py-3 border-b border-white/5">
        <div className="flex items-center gap-1.5 mb-2">
          <Sparkles className="w-3 h-3 text-[#2563EB]" />
          <span className="text-[10px] uppercase tracking-wider text-white/50 font-semibold">Theme</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {THEMES.map((t) => (
            <button
              key={t}
              onClick={() => onThemeChange?.(t)}
              className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-all ${
                theme === t
                  ? 'bg-[#2563EB] text-white border border-[#2563EB]'
                  : 'text-white/70 border border-white/10 hover:border-[#2563EB]/60 hover:text-white'
              }`}
            >
              {THEME_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      {/* Undo/Redo/Clear */}
      {(onUndo || onRedo) && (
        <div className="px-3 py-3 border-b border-white/5 space-y-2">
          <div className="flex gap-2">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              className="flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs text-white border border-white/15 bg-transparent hover:bg-[#2563EB] hover:border-[#2563EB] disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:border-white/15 transition-all"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              className="flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs text-white border border-white/15 bg-transparent hover:bg-[#2563EB] hover:border-[#2563EB] disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:border-white/15 transition-all"
            >
              <Redo2 className="w-3.5 h-3.5" />
              Redo
            </button>
          </div>
          <button
            onClick={onClearAll}
            className="w-full flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs text-white border border-white/15 bg-transparent hover:bg-red-600 hover:border-red-600 transition-all"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        </div>
      )}

      {/* Category Tabs */}
      <div className="p-2 border-b border-white/5">
        <div className="flex gap-1">
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => onCategoryChange(category.id)}
              className={`flex-1 px-2 py-1.5 rounded-md text-xs font-medium transition-all ${
                activeCategory === category.id
                  ? 'bg-[#2563EB] text-white'
                  : 'text-white border border-white/10 bg-transparent hover:bg-[#2563EB] hover:border-[#2563EB] hover:text-white'
              }`}
            >
              {category.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tools List */}
      <div className="flex-1 p-3 space-y-1 overflow-y-auto">
        {currentTools.map((tool, index) => {
          const Icon = tool.icon;
          const isActive = activeTool === tool.id;
          return (
            <motion.button
              key={tool.id}
              onClick={() => onToolSelect(tool.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                isActive
                  ? 'bg-[#2563EB] text-white'
                  : 'text-white/50 hover:text-white hover:bg-[#2563EB] border border-transparent'
              }`}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.03 }}
            >
              <Icon className="w-4 h-4" />
              <span className="font-medium">{tool.label}</span>
              {isActive && (
                <motion.div
                  className="ml-auto w-1.5 h-1.5 rounded-full bg-white"
                  layoutId="activeDot"
                />
              )}
            </motion.button>
          );
        })}

        {/* Variant picker — only when a furniture tool with variants is selected */}
        {variantsForActive && variantsForActive.length > 0 && (
          <motion.div
            key={`variants-${activeTool}`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 pt-3 border-t border-white/5"
          >
            <p className="text-[10px] uppercase tracking-wider text-white/40 font-semibold mb-2 px-1">
              Style
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {variantsForActive.map((v) => {
                const isVarActive = activeVariant === v.id;
          return (
                  <button
                    key={v.id}
                    onClick={() => onVariantSelect?.(v.id)}
                  className={`group flex flex-col items-center gap-1 p-2 rounded-md border transition-all ${
  isVarActive
    ? 'border-[#2563EB] bg-[#2563EB] text-white'
    : 'border-white/10 hover:border-[#2563EB] hover:bg-[#2563EB] bg-white/[0.02] text-white/60'
}`}
                  >
                    <VariantPreview type={activeTool as FurnitureType} variantId={v.id} />
                   <span className="text-[10px] leading-tight text-center text-white">
  {v.label}
</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>

      {/* Saved Designs */}
      <div className="p-3 border-t border-white/5 space-y-2">
        {onSavedDesigns && (
          <button
            onClick={onSavedDesigns}
            className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium transition-all ${
              isSavedActive
                ? 'bg-[#2563EB] text-white'
                : 'text-white border border-white/15 bg-transparent hover:bg-[#2563EB] hover:border-[#2563EB]'
            }`}
          >
            <Heart className="w-4 h-4" />
            Saved Designs
            {savedCount > 0 && (
              <span className="ml-1 rounded-full bg-[#2563EB] text-white text-[9px] font-bold w-4 h-4 flex items-center justify-center">{savedCount}</span>
            )}
          </button>
        )}
      </div>

      {/* Sign Out & Back to Home */}
      <div className="p-3 border-t border-white/5 flex flex-col gap-1">
        <button
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex items-center gap-2 text-white px-2 py-2 rounded-lg transition-all duration-150 hover:bg-[#2563EB] active:bg-[#1d4ed8] active:scale-95 disabled:opacity-50"
        >
          {signingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
          <span className="text-xs font-medium">{signingOut ? 'Signing out...' : 'Sign out'}</span>
        </button>
        <button
          onClick={() => { window.location.href = '/'; }}
          className="flex items-center gap-2 text-white px-2 py-2 rounded-lg transition-all duration-150 hover:bg-[#2563EB] active:bg-[#1d4ed8] active:scale-95"
        >
          <Home className="w-4 h-4" />
          <span className="text-xs font-medium">Back to Home</span>
        </button>
      </div>

      {/* Instructions */}
      <div className="p-3 border-t border-white/5">
        <div className="p-2.5 rounded-lg bg-white/[0.03]">
          <p className="text-[10px] text-white/30">
            {activeCategory === 'rooms' && 'Click and drag to draw a room. Furniture auto-arranges based on theme.'}
            {activeCategory === 'furniture' && 'Pick a style, then click in the 3D view to place it.'}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---- Inline mini-preview SVGs for variants ---- */
function VariantPreview({ type, variantId }: { type: FurnitureType; variantId: FurnitureVariant }) {
  const stroke = 'currentColor';
  const fill = 'none';
  // 32x20 viewBox preview
  if (type === 'bed') {
    if (variantId === 'modern') {
      return (
        <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
          <rect x="3" y="6" width="26" height="10" rx="1" stroke={stroke} fill={fill} strokeWidth="1.2" />
          <rect x="5" y="3" width="6" height="4" stroke={stroke} fill={fill} strokeWidth="1" />
          <rect x="14" y="3" width="14" height="3" stroke={stroke} fill={fill} strokeWidth="1" />
        </svg>
      );
    }
    if (variantId === 'classic') {
      return (
        <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
          <rect x="3" y="7" width="26" height="9" rx="1.5" stroke={stroke} fill={fill} strokeWidth="1.2" />
          <path d="M3 7 Q3 2 6 2 H26 Q29 2 29 7" stroke={stroke} fill={fill} strokeWidth="1.2" />
          <line x1="3" y1="13" x2="29" y2="13" stroke={stroke} strokeWidth="0.7" />
        </svg>
      );
    }
    // luxury
    return (
      <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
        <rect x="1" y="6" width="30" height="11" rx="1" stroke={stroke} fill={fill} strokeWidth="1.2" />
        <rect x="3" y="2" width="26" height="5" rx="2" stroke={stroke} fill={fill} strokeWidth="1.2" />
        <circle cx="6" cy="12" r="1" fill={stroke} />
        <circle cx="26" cy="12" r="1" fill={stroke} />
      </svg>
    );
  }
  if (type === 'sofa') {
    if (variantId === '2-seat') {
      return (
        <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
          <rect x="6" y="8" width="20" height="8" rx="2" stroke={stroke} fill={fill} strokeWidth="1.2" />
          <rect x="6" y="6" width="20" height="3" stroke={stroke} fill={fill} strokeWidth="1" />
          <line x1="16" y1="9" x2="16" y2="14" stroke={stroke} strokeWidth="0.8" />
        </svg>
      );
    }
    if (variantId === '3-seat') {
      return (
        <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
          <rect x="3" y="8" width="26" height="8" rx="2" stroke={stroke} fill={fill} strokeWidth="1.2" />
          <rect x="3" y="6" width="26" height="3" stroke={stroke} fill={fill} strokeWidth="1" />
          <line x1="12" y1="9" x2="12" y2="14" stroke={stroke} strokeWidth="0.8" />
          <line x1="20" y1="9" x2="20" y2="14" stroke={stroke} strokeWidth="0.8" />
        </svg>
      );
    }
    if (variantId === 'l-shape') {
      return (
        <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
          <path d="M4 16 V8 H22 V12 H28 V16 Z" stroke={stroke} fill={fill} strokeWidth="1.2" strokeLinejoin="round" />
          <line x1="22" y1="12" x2="22" y2="16" stroke={stroke} strokeWidth="0.8" />
        </svg>
      );
    }
    // classic
    return (
      <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
        <path d="M4 16 V10 Q4 7 7 7 H25 Q28 7 28 10 V16" stroke={stroke} fill={fill} strokeWidth="1.2" />
        <rect x="6" y="11" width="20" height="5" rx="1.5" stroke={stroke} fill={fill} strokeWidth="1" />
      </svg>
    );
  }
  if (type === 'dining-table' || type === 'coffee-table') {
    if (variantId === 'round') {
      return (
        <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
          <ellipse cx="16" cy="11" rx="10" ry="6" stroke={stroke} fill={fill} strokeWidth="1.2" />
          <line x1="16" y1="11" x2="16" y2="17" stroke={stroke} strokeWidth="0.8" />
        </svg>
      );
    }
    if (variantId === 'coffee') {
      return (
        <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
          <rect x="6" y="9" width="20" height="6" rx="1" stroke={stroke} fill={fill} strokeWidth="1.2" />
          <line x1="9" y1="15" x2="9" y2="18" stroke={stroke} strokeWidth="0.8" />
          <line x1="23" y1="15" x2="23" y2="18" stroke={stroke} strokeWidth="0.8" />
        </svg>
      );
    }
    // dining
    return (
      <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
        <rect x="4" y="7" width="24" height="9" rx="1" stroke={stroke} fill={fill} strokeWidth="1.2" />
        <line x1="6" y1="16" x2="6" y2="19" stroke={stroke} strokeWidth="0.8" />
        <line x1="26" y1="16" x2="26" y2="19" stroke={stroke} strokeWidth="0.8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 20" className="w-9 h-6 text-white/70">
      <rect x="6" y="6" width="20" height="10" rx="1" stroke={stroke} fill={fill} strokeWidth="1.2" />
    </svg>
  );
}
