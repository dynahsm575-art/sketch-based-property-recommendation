import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FloorPlan } from '@/types/floorplan';
import { extractSketchData } from '@/utils/sketchExtractor';
import { rankApartments, MatchResult } from '@/utils/similarityEngine';
import { APARTMENT_DATABASE } from '@/data/apartmentDatabase';
import { ApartmentCard } from '@/components/match/ApartmentCard';
import { AnalyzingPhase } from '@/components/match/AnalyzingPhase';
import { supabase } from "@/integrations/supabase/client";
const MATCH_FAVORITES_KEY = 'smartarch-match-favorites';

interface AIMatchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  roomCount: number;
  floorPlan: FloorPlan;
}

export function AIMatchOverlay({ isOpen, onClose, roomCount, floorPlan }: AIMatchOverlayProps) {
  const [phase, setPhase] = useState<'analyzing' | 'results'>('analyzing');
  const [progress, setProgress] = useState(0);
  const [dots, setDots] = useState('');
  const [dbApartments, setDbApartments] = useState<any[]>([]);
const [isLoading, setIsLoading] = useState(false);
  const [favoritedIds, setFavoritedIds] = useState<Set<string>>(new Set());

  // Load favorited apartment IDs from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(MATCH_FAVORITES_KEY);
      if (saved) setFavoritedIds(new Set(JSON.parse(saved)));
    } catch {
      /* ignore */
    }
  }, []);
useEffect(() => {
  if (isOpen) {
    const fetchApts = async () => {
      setIsLoading(true);
      const { data } = await supabase.from('apartments').select('*');
      if (data) setDbApartments(data);
      setIsLoading(false);
    };
    fetchApts();
  }
}, [isOpen]);
  // Run matching engine when results phase is reached
const results: MatchResult[] = useMemo(() => {
  if (phase !== 'results' || !isOpen || dbApartments.length === 0) return [];
  
  const sketch = extractSketchData(floorPlan);
  
  // هنا التعديل المهم: بنضمن إن كل البيانات (بما فيها رقم المالك) تنتقل للمحرك
  const formattedApts = dbApartments.map(apt => ({
    ...apt,
    imageUrl: Array.isArray(apt.image_url) ? apt.image_url[0] : (apt.image_url || apt.imageUrl),
    rooms: apt.rooms || [],
    // نأكد إن الـ phone بيتنقل باسمه الصح
    owner_phone: apt.owner_phone 
  }));

  const ranked = rankApartments(sketch, formattedApts);

  // نربط الداتا اللي طلعت من الـ rank بالداتا الأصلية عشان رقم التليفون ميتنسيش
  return ranked.map(result => {
    const originalApt = dbApartments.find(a => a.id === result.apartmentId);
    return {
      ...result,
      owner_phone: originalApt?.owner_phone // بنرجع نلزق الرقم تاني هنا
    };
  });
}, [phase, isOpen, floorPlan, dbApartments]);

  useEffect(() => {
    if (!isOpen) {
      setPhase('analyzing');
      setProgress(0);
      return;
    }

    // Animate progress
    const progressInterval = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(progressInterval);
          setTimeout(() => setPhase('results'), 500);
          return 100;
        }
        return p + 2;
      });
    }, 50);

    // Animate dots
    const dotsInterval = setInterval(() => {
      setDots((d) => (d.length >= 3 ? '' : d + '.'));
    }, 400);

    return () => {
      clearInterval(progressInterval);
      clearInterval(dotsInterval);
    };
  }, [isOpen]);

  const toggleFavorite = (apartmentId: string) => {
    setFavoritedIds((prev) => {
      const next = new Set(prev);
      if (next.has(apartmentId)) {
        next.delete(apartmentId);
      } else {
        next.add(apartmentId);
      }
      try {
        localStorage.setItem(MATCH_FAVORITES_KEY, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-background/85 backdrop-blur-xl"
            initial={{ backdropFilter: 'blur(0px)' }}
            animate={{ backdropFilter: 'blur(20px)' }}
          />

          {/* Content */}
          <motion.div
            className="relative z-10 max-w-3xl w-full mx-4 max-h-[90vh] flex flex-col"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          >
            {phase === 'analyzing' ? (
              <AnalyzingPhase progress={progress} dots={dots} roomCount={roomCount} />
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', damping: 25 }}
                className="flex flex-col max-h-[90vh]"
              >
                <div className="bg-card border border-border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-full">
                  {/* Header */}
                  <div className="relative p-5 bg-gradient-to-r from-primary/20 via-purple-500/20 to-pink-500/20 flex-shrink-0">
                    <button
                      onClick={onClose}
                      className="absolute top-4 right-4 p-2 rounded-full hover:bg-muted transition-colors"
                    >
                      <X className="w-5 h-5 text-muted-foreground" />
                    </button>
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary to-purple-500 flex items-center justify-center">
                        <Search className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-foreground">
                          {results.length > 0
                            ? `${results.length} Apartments Matched`
                            : 'No Matches Found'}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          Based on your {roomCount} room layout •{' '}
                          {Math.round(
                            floorPlan.rooms.reduce(
                              (s, r) => s + (r.bounds.width * r.bounds.height) / 1600,
                              0
                            )
                          )}{' '}
                          m² total
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Results Grid */}
                  <div className="p-4 overflow-y-auto flex-1">
                    {results.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {results.map((result, index) => (
                          <ApartmentCard
                            key={result.apartmentId}
                            result={result}
                            index={index}
                            isFavorited={favoritedIds.has(result.apartmentId)}
                            onToggleFavorite={toggleFavorite}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-12">
                        <p className="text-muted-foreground">
                          Draw some rooms on the canvas first, then click AI Match to find similar apartments.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="p-4 pt-2 border-t border-border flex-shrink-0">
                    <Button
                      onClick={onClose}
                      className="w-full bg-gradient-to-r from-primary to-purple-500 hover:from-primary/90 hover:to-purple-500/90"
                    >
                      <Sparkles className="w-4 h-4 mr-2" />
                      Close Results
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
