import { motion } from 'framer-motion';
import { Brain, Sparkles } from 'lucide-react';

interface AnalyzingPhaseProps {
  progress: number;
  dots: string;
  roomCount: number;
}

export function AnalyzingPhase({ progress, dots, roomCount }: AnalyzingPhaseProps) {
  return (
    <div className="text-center">
      {/* Animated Brain Icon */}
      <motion.div
        className="relative inline-block mb-8"
        animate={{ rotate: 360 }}
        transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
      >
        <div className="relative">
          <motion.div
            className="absolute inset-0 rounded-full"
            style={{
              background:
                'conic-gradient(from 0deg, hsl(280, 100%, 60%), hsl(200, 100%, 60%), hsl(320, 100%, 60%), hsl(280, 100%, 60%))',
              filter: 'blur(20px)',
            }}
            animate={{ rotate: -360 }}
            transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          />
          <div className="relative w-32 h-32 rounded-full bg-gradient-to-br from-primary via-purple-500 to-pink-500 flex items-center justify-center shadow-2xl">
            <Brain className="w-16 h-16 text-white" />
          </div>
          {/* Orbiting sparkles */}
          {[0, 1, 2, 3].map((i) => (
            <motion.div
              key={i}
              className="absolute w-4 h-4"
              style={{ top: '50%', left: '50%' }}
              animate={{
                x: [0, Math.cos((i * Math.PI) / 2) * 80],
                y: [0, Math.sin((i * Math.PI) / 2) * 80],
                opacity: [0, 1, 0],
                scale: [0.5, 1.2, 0.5],
              }}
              transition={{ duration: 2, repeat: Infinity, delay: i * 0.5 }}
            >
              <Sparkles className="w-4 h-4 text-yellow-400" />
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Text */}
      <motion.h2
        className="text-2xl font-bold text-foreground mb-2"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        Analyzing Your Floor Plan{dots}
      </motion.h2>
      <motion.p
        className="text-muted-foreground mb-8"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        Matching your {roomCount} room{roomCount !== 1 ? 's' : ''} against real apartment listings
      </motion.p>

      {/* Progress bar */}
      <motion.div
        className="w-64 mx-auto h-2 bg-muted rounded-full overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
      >
        <motion.div
          className="h-full bg-gradient-to-r from-primary via-purple-500 to-pink-500"
          style={{ width: `${progress}%` }}
        />
      </motion.div>
      <motion.p
        className="text-sm text-muted-foreground mt-2"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
      >
        {progress}% complete
      </motion.p>
    </div>
  );
}
