import { RoomType } from '@/types/floorplan';
import { Apartment, ApartmentRoom } from '@/data/apartmentDatabase';
import { SketchData, SketchRoom } from '@/utils/sketchExtractor';

// ─── Weight Configuration ──────────────────────
const WEIGHTS = {
  totalArea: 0.25,
  roomCount: 0.15,
  roomAreas: 0.35,
  adjacency: 0.25,
};

// ─── Penalty Configuration ─────────────────────
const MISSING_ROOM_PENALTY = 0.05; // per missing room type
const EXTRA_ROOM_PENALTY = 0.03;   // per extra room type
const MAJOR_AREA_DIFF_THRESHOLD = 0.30; // 30%
const MAJOR_AREA_PENALTY = 0.15;

export interface MatchResult {
  apartmentId: string;
  apartment: Apartment;
  similarityScore: number;
  matchedRooms: RoomType[];
  missingRooms: RoomType[];
  extraRooms: RoomType[];
  label: 'Best Match' | 'Great Alternative' | 'Good Alternative';
}

/**
 * Compute how similar two values are on a 0-1 scale.
 * Uses inverse proportional difference.
 */
function valueSimilarity(a: number, b: number): number {
  if (a === 0 && b === 0) return 1;
  const max = Math.max(a, b);
  return 1 - Math.abs(a - b) / max;
}

/**
 * Group rooms by type with their areas.
 */
function groupByType<T extends { type: RoomType; area: number }>(rooms: T[]): Record<RoomType, number[]> {
  const grouped: Partial<Record<RoomType, number[]>> = {};
  for (const room of rooms) {
    if (!grouped[room.type]) grouped[room.type] = [];
    grouped[room.type]!.push(room.area);
  }
  return grouped as Record<RoomType, number[]>;
}

/**
 * Score individual room area matching (35% weight).
 * Uses Hungarian-style greedy matching for rooms of the same type.
 */
function scoreRoomAreas(sketchRooms: SketchRoom[], aptRooms: ApartmentRoom[]): number {
  const sketchGroups = groupByType(sketchRooms);
  const aptGroups = groupByType(aptRooms);

  const allTypes = new Set<RoomType>([
    ...Object.keys(sketchGroups) as RoomType[],
    ...Object.keys(aptGroups) as RoomType[],
  ]);

  let totalScore = 0;
  let totalWeight = 0;

  for (const type of allTypes) {
    const sketchAreas = (sketchGroups[type] || []).sort((a, b) => b - a);
    const aptAreas = (aptGroups[type] || []).sort((a, b) => b - a);

    const maxLen = Math.max(sketchAreas.length, aptAreas.length);
    if (maxLen === 0) continue;

    let typeScore = 0;
    for (let i = 0; i < maxLen; i++) {
      const sArea = sketchAreas[i] ?? 0;
      const aArea = aptAreas[i] ?? 0;
      if (sArea === 0 && aArea === 0) continue;
      typeScore += valueSimilarity(sArea, aArea);
    }
    totalScore += typeScore / maxLen;
    totalWeight += 1;
  }

  return totalWeight > 0 ? totalScore / totalWeight : 0;
}

/**
 * Score adjacency matching (25% weight).
 * Compares which room types are neighbors in sketch vs apartment.
 */
function scoreAdjacency(sketchRooms: SketchRoom[], aptRooms: ApartmentRoom[]): number {
  if (sketchRooms.length === 0 || aptRooms.length === 0) return 0;

  // Build adjacency sets from sketch and apartment
  const sketchPairs = new Set<string>();
  const aptPairs = new Set<string>();

  for (const room of sketchRooms) {
    for (const neighbor of room.neighbors) {
      const pair = [room.type, neighbor].sort().join('-');
      sketchPairs.add(pair);
    }
  }

  for (const room of aptRooms) {
    for (const neighbor of room.neighbors) {
      const pair = [room.type, neighbor].sort().join('-');
      aptPairs.add(pair);
    }
  }

  if (sketchPairs.size === 0 && aptPairs.size === 0) return 1;

  const allPairs = new Set([...sketchPairs, ...aptPairs]);
  let matchCount = 0;
  for (const pair of allPairs) {
    if (sketchPairs.has(pair) && aptPairs.has(pair)) matchCount++;
  }

  return matchCount / allPairs.size;
}

/**
 * Get room type sets for comparison.
 */
function getRoomTypeCounts(rooms: { type: RoomType }[]): Record<RoomType, number> {
  const counts: Partial<Record<RoomType, number>> = {};
  for (const r of rooms) {
    counts[r.type] = (counts[r.type] || 0) + 1;
  }
  return counts as Record<RoomType, number>;
}

/**
 * Main comparison: calculate similarity between sketch and one apartment.
 */
function compareSketchToApartment(sketch: SketchData, apartment: Apartment): MatchResult {
  // 1. Total Area Similarity (25%)
  const areaSim = valueSimilarity(sketch.totalArea, apartment.totalArea);

  // 2. Room Count Similarity (15%)
  const countSim = valueSimilarity(sketch.roomCount, apartment.rooms.length);

  // 3. Room Areas Similarity (35%)
  const roomAreaSim = scoreRoomAreas(sketch.rooms, apartment.rooms);

  // 4. Adjacency Similarity (25%)
  const adjSim = scoreAdjacency(sketch.rooms, apartment.rooms);

  // Weighted score
  let score =
    areaSim * WEIGHTS.totalArea +
    countSim * WEIGHTS.roomCount +
    roomAreaSim * WEIGHTS.roomAreas +
    adjSim * WEIGHTS.adjacency;

  // Determine matched/missing/extra rooms
  const sketchTypes = getRoomTypeCounts(sketch.rooms);
  const aptTypes = getRoomTypeCounts(apartment.rooms);
  const allTypes = new Set<RoomType>([
    ...Object.keys(sketchTypes) as RoomType[],
    ...Object.keys(aptTypes) as RoomType[],
  ]);

  const matchedRooms: RoomType[] = [];
  const missingRooms: RoomType[] = [];
  const extraRooms: RoomType[] = [];

  for (const type of allTypes) {
    const sCount = sketchTypes[type] || 0;
    const aCount = aptTypes[type] || 0;

    if (sCount > 0 && aCount > 0) {
      matchedRooms.push(type);
    }
    if (sCount > 0 && aCount === 0) {
      missingRooms.push(type); // sketch has it, apartment doesn't
    }
    if (sCount === 0 && aCount > 0) {
      extraRooms.push(type); // apartment has it, sketch doesn't
    }
  }

  // Apply penalties
  score -= missingRooms.length * MISSING_ROOM_PENALTY;
  score -= extraRooms.length * EXTRA_ROOM_PENALTY;

  // Major area difference penalty
  if (apartment.totalArea > 0) {
    const areaRatio = Math.abs(sketch.totalArea - apartment.totalArea) / Math.max(sketch.totalArea, apartment.totalArea);
    if (areaRatio > MAJOR_AREA_DIFF_THRESHOLD) {
      score -= MAJOR_AREA_PENALTY;
    }
  }

  // Clamp score
  score = Math.max(0, Math.min(1, score));

  return {
    apartmentId: apartment.id,
    apartment,
    similarityScore: Math.round(score * 100),
    matchedRooms,
    missingRooms,
    extraRooms,
    label: 'Good Alternative', // will be assigned after sorting
  };
}

/**
 * Compare the user's sketch against all apartments in the database.
 * Returns sorted results with top 5, labeled appropriately.
 */
export function rankApartments(sketch: SketchData, apartments: Apartment[]): MatchResult[] {
  if (sketch.roomCount === 0) return [];

  const results = apartments
    .map((apt) => compareSketchToApartment(sketch, apt))
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, 5);

  // Assign labels
  if (results.length > 0) {
    results[0].label = 'Best Match';
    if (results.length > 1 && results[1].similarityScore >= 70) {
      results[1].label = 'Great Alternative';
    }
  }

  return results;
}
