import { apiRequest } from './api';

export interface TileCombination {
  size: string;
  finish: string;
  photo: string | null;
}

interface TileDetails {
  sku: string;
  area: string;
  category: string;
  photos: string[];
  cover: string | null;
  combinations: TileCombination[];
}

/** A published SKU. `media` maps each photo id to its public image address. */
export interface UploadedTile extends TileDetails {
  media: Record<string, string>;
}

/** Both files of a photo in the admin: the cropped display copy and the uncropped master. */
export interface StaffPhoto {
  display: string;
  master: string;
}

export interface StaffTile extends TileDetails {
  id: string;
  version: number;
  locked: boolean;
  archived: boolean;
  media: Record<string, StaffPhoto>;
}

export const tileDetailsUrl = (sku: string) => `/tiles/catalogue?sku=${encodeURIComponent(sku)}`;

/** Published SKUs, or just one when `sku` is given (404 if it is not live). */
export const fetchCatalogue = (sku?: string) =>
  apiRequest<UploadedTile[]>('tiles', sku ? `catalogue&sku=${encodeURIComponent(sku)}` : 'catalogue');
