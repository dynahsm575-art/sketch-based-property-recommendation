import { motion } from 'framer-motion';
import { Layers, Box, Crown } from 'lucide-react';

interface TopBarProps {
  view: '2d' | '3d';
  onViewChange: (view: '2d' | '3d') => void;
  onClear: () => void;
  roomCount: number;
}

export function TopBar({ view, onViewChange, onClear, roomCount }: TopBarProps) {
  return (
    <div className="h-14 bg-card border-b border-border flex items-center justify-between px-4">
      {/* Left section - Brand */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Crown className="w-6 h-6 text-white" />
          <h1 className="text-lg font-bold text-white">
            SmartArch AI
          </h1>
        </div>
        <div className="h-6 w-px bg-border" />
        <span className="text-sm text-white font-medium">
          Welcome, Architect Dalia Ismail
        </span>
      </div>

      {/* Center section - View toggle */}
      <div className="flex items-center gap-2">
        <div className="flex bg-secondary rounded-lg p-1">
          <motion.button
            onClick={() => onViewChange('2d')}
            className={`view-toggle ${view === '2d' ? 'active' : ''}`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Layers className="w-4 h-4 mr-2 inline-block" />
            2D Plan
          </motion.button>
          <motion.button
            onClick={() => onViewChange('3d')}
            className={`view-toggle ${view === '3d' ? 'active' : ''}`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Box className="w-4 h-4 mr-2 inline-block" />
            3D View
          </motion.button>
        </div>
      </div>

      {/* Right section - Stats */}
      <div className="flex items-center gap-4">
        <div className="px-3 py-1.5 rounded-lg bg-secondary">
          <span className="text-sm text-muted-foreground">
            Rooms: <span className="text-foreground font-medium">{roomCount}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
