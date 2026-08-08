import { RoomType } from '@/types/floorplan';

export interface ApartmentRoom {
  type: RoomType;
  area: number; // in m²
  neighbors: RoomType[]; // adjacent room types
}

export interface Apartment {
  id: string;
  name: string;
  location: string;
  totalArea: number; // in m²
  rooms: ApartmentRoom[];
  imageUrl: string;
  price?: string;
}

// Hardcoded placeholder apartments removed.
// Runtime matching should use backend apartments only.
export const APARTMENT_DATABASE: Apartment[] = [];
