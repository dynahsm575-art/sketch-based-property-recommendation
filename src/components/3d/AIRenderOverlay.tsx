import { motion, AnimatePresence } from 'framer-motion';
import { Wand2, Sparkles, CheckCircle2 } from 'lucide-react';

interface AIRenderOverlayProps {
  isActive: boolean;
  progress: number;
  isComplete: boolean;
}

export function AIRenderOverlay({ isActive, progress, isComplete }: AIRenderOverlayProps) {
  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-50 flex items-center justify-center"
          style={{
            background: 'radial-gradient(circle at center, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.9) 100%)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="text-center max-w-md px-8"
          >
            {/* Animated AI Icon */}
            <motion.div
              className="relative mx-auto mb-6 w-24 h-24"
              animate={{ rotate: isComplete ? 0 : 360 }}
              transition={{ duration: 3, repeat: isComplete ? 0 : Infinity, ease: 'linear' }}
            >
              <div className="absolute inset-0 rounded-full bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 opacity-30 blur-xl" />
              <div className="relative flex items-center justify-center w-full h-full rounded-full bg-gradient-to-r from-cyan-600 to-purple-600">
                {isComplete ? (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  >
                    <CheckCircle2 className="w-12 h-12 text-white" />
                  </motion.div>
                ) : (
                  <Wand2 className="w-12 h-12 text-white" />
                )}
              </div>
              
              {/* Orbiting sparkles */}
              {!isComplete && [0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="absolute"
                  style={{
                    top: '50%',
                    left: '50%',
                    transformOrigin: '0 0',
                  }}
                  animate={{
                    rotate: [i * 120, i * 120 + 360],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: 'linear',
                    delay: i * 0.3,
                  }}
                >
                  <motion.div
                    style={{ transform: 'translateX(50px) translateY(-50%)' }}
                    animate={{ opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 1, repeat: Infinity }}
                  >
                    <Sparkles className="w-4 h-4 text-yellow-400" />
                  </motion.div>
                </motion.div>
              ))}
            </motion.div>

            {/* Status Text */}
            <motion.h2
              className="text-2xl font-bold text-white mb-3"
              animate={{ opacity: [0.8, 1, 0.8] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              {isComplete ? 'Rendering Complete!' : 'AI is processing lighting and textures...'}
            </motion.h2>
            
            <p className="text-gray-300 mb-6 leading-relaxed">
              {isComplete 
                ? 'Enhanced visuals with SSR, improved shadows, and color correction applied.'
                : 'Applying Screen Space Reflections, enhancing shadow resolution, and optimizing post-processing effects...'
              }
            </p>

            {/* Progress Bar */}
            {!isComplete && (
              <div className="relative w-full h-2 bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-full"
                  style={{ width: `${progress}%` }}
                  transition={{ duration: 0.3 }}
                />
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                  animate={{ x: ['-100%', '200%'] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
              </div>
            )}

            {/* Features being applied */}
            {!isComplete && (
              <motion.div
                className="mt-6 flex flex-wrap justify-center gap-2"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                {[
                  { label: 'SSR', done: progress > 25 },
                  { label: 'Shadows', done: progress > 50 },
                  { label: 'Vignette', done: progress > 75 },
                  { label: 'Color Grade', done: progress > 90 },
                ].map((feature) => (
                  <span
                    key={feature.label}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                      feature.done
                        ? 'bg-green-500/30 text-green-300 border border-green-500/50'
                        : 'bg-white/10 text-gray-400 border border-white/20'
                    }`}
                  >
                    {feature.done && '✓ '}{feature.label}
                  </span>
                ))}
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
