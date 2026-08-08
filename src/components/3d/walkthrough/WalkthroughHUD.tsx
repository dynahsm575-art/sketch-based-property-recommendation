import { Html } from '@react-three/drei';
import { HUMAN_HEIGHT } from '../constants';
import { Home } from 'lucide-react';

interface WalkthroughHUDProps {
  onHomeReset: () => void;
}

/**
 * Floating Home icon button rendered in 3D space during walkthrough.
 */
export function WalkthroughHUD({ onHomeReset }: WalkthroughHUDProps) {
  return (
    <Html position={[0, HUMAN_HEIGHT + 3, 0]} center distanceFactor={12}>
      <button
        onClick={onHomeReset}
        className="bg-card/90 hover:bg-card border border-border text-foreground p-2.5 rounded-xl shadow-lg backdrop-blur-sm transition-all hover:scale-110 group"
        title="Reset to start"
      >
        <Home className="w-5 h-5 text-primary group-hover:text-primary/80" />
      </button>
    </Html>
  );
}
