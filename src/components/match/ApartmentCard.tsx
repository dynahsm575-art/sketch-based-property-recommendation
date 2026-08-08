import { motion } from 'framer-motion';
import { Heart, MapPin, Maximize, CheckCircle, AlertTriangle } from 'lucide-react';
import { MatchResult } from '@/utils/similarityEngine';
import { ROOM_LABELS, RoomType } from '@/types/floorplan';

interface ApartmentCardProps {
  result: MatchResult;
  index: number;
  isFavorited: boolean;
  onToggleFavorite: (apartmentId: string) => void;
}

export function ApartmentCard({ result, index, isFavorited, onToggleFavorite }: ApartmentCardProps) {
  const { apartment, similarityScore, matchedRooms, missingRooms, extraRooms, label } = result;

  const labelColor =
    label === 'Best Match'
      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
      : label === 'Great Alternative'
      ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      : 'bg-muted text-muted-foreground border-border';

  const scoreColor =
    similarityScore >= 85
      ? 'text-emerald-400'
      : similarityScore >= 70
      ? 'text-blue-400'
      : similarityScore >= 50
      ? 'text-amber-400'
      : 'text-red-400';
console.log("Apartment Object Data:", apartment);
  return (
    <motion.div
      className="bg-card border border-border rounded-xl overflow-hidden hover:border-primary/40 transition-all group"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, type: 'spring', damping: 25 }}
      whileHover={{ y: -2 }}
    >
      {/* Image Section */}
      <div className="relative h-40 w-full bg-white">
<img
  src={
    (() => {
      // بنجيب الداتا سواء اسمها imageUrl أو image_url
      const path = (result as any)?.imageUrl || (result as any)?.image_url;
      if (!path) return "https://via.placeholder.com/400";
      
      // لو اللينك كامل خده زي ما هو
      if (typeof path === 'string' && path.startsWith('http')) return path;
      
      // لو اسم ملف بس، ابنِ اللينك من سوبابيز
      return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/apartment-images/${path}`;
    })()
  }
  alt="apartment"
  className="w-full h-full object-cover"
/>
        {/* Score Badge */}
        <div className="absolute top-3 left-3">
          <div className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${labelColor} backdrop-blur-sm`}>
            {label}
          </div>
        </div>
        {/* Similarity % */}
        <div className="absolute top-3 right-3">
          <div className="px-3 py-1.5 rounded-lg bg-background/80 backdrop-blur-sm border border-border">
            <span className={`text-lg font-bold ${scoreColor}`}>{similarityScore}%</span>
            <span className="text-xs text-muted-foreground ml-1">match</span>
          </div>
        </div>
        {/* Favorite Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(apartment.id);
          }}
          className="absolute bottom-3 right-3 p-2 rounded-full bg-background/70 backdrop-blur-sm border border-border hover:bg-background/90 transition-all"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isFavorited ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-muted-foreground hover:text-[#D4AF37]'
            }`}
          />
        </button>
        {/* Gradient overlay */}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t to-transparent" />
      </div>

      {/* Info Section */}
      <div className="p-4 space-y-3">
        <div>
          <h3 className="font-semibold text-foreground text-sm">{apartment.name}</h3>
          <div className="flex items-center gap-1.5 mt-1">
            <MapPin className="w-3 h-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">{apartment.location}</span>
          </div>
          {/* زرار الواتساب المباشر */}
        <div className="pt-2">
          {(result as any).owner_phone || (apartment as any).owner_phone ? (
            <a 
              href={`https://wa.me/${((result as any).owner_phone || (apartment as any).owner_phone).toString().replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-lg font-bold text-xs transition-all shadow-sm active:scale-95"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.72.938 3.659 1.435 5.709 1.436h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
              WhatsApp Owner
            </a>
          ) : (
            <p className="text-[10px] text-muted-foreground text-center italic">WhatsApp Unavailable</p>
          )}
        </div>
        </div>

        {/* Stats Row */}
        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1 text-muted-foreground">
            <Maximize className="w-3 h-3" />
            <span>{apartment.totalArea} m²</span>
          </div>
          <span className="text-border">|</span>
          <span className="text-muted-foreground">{apartment.rooms.length} rooms</span>
          {apartment.price && (
            <>
              <span className="text-border">|</span>
              <span className="text-primary font-medium">{apartment.price}</span>
            </>
          )}
        </div>

        {/* Room Match Summary */}
        <div className="space-y-1.5">
          {matchedRooms.length > 0 && (
            <div className="flex items-start gap-1.5">
              <CheckCircle className="w-3 h-3 text-emerald-400 mt-0.5 flex-shrink-0" />
              <span className="text-xs text-muted-foreground">
                Matched: {matchedRooms.map((r) => ROOM_LABELS[r]).join(', ')}
              </span>
            </div>
          )}
          {missingRooms.length > 0 && (
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="w-3 h-3 text-amber-400 mt-0.5 flex-shrink-0" />
              <span className="text-xs text-muted-foreground">
                Not in apt: {missingRooms.map((r) => ROOM_LABELS[r]).join(', ')}
              </span>
            </div>
          )}
        </div>
      
      </div>
    </motion.div>
  );
}
