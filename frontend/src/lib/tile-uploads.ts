export interface TileCombination {
  size: string;
  finish: string;
  photo: string | null;
}

export interface UploadedTile {
  sku: string;
  area: string;
  category: string;
  photos: string[];
  cover: string | null;
  combinations: TileCombination[];
}

export interface StaffTile extends UploadedTile {
  id: string;
  version: number;
  locked: boolean;
  archived: boolean;
}

export const tileDetailsUrl = (sku: string) => `/tiles/catalogue?sku=${encodeURIComponent(sku)}`;
export const tilePhotoUrl = (id: string, master = false) =>
  `/api/tiles?action=photo&id=${encodeURIComponent(id)}${master ? '&master=1' : ''}`;

export async function tileRequest<T>(action: string, options?: { data: object }): Promise<T> {
  const data = options?.data;
  const response = await fetch(`/api/tiles?action=${action}`, data ? {
    method: 'POST',
    headers: data instanceof FormData
      ? { 'X-Tile-Request': 'staff' }
      : { 'X-Tile-Request': 'staff', 'Content-Type': 'application/json' },
    body: data instanceof FormData ? data : JSON.stringify(data),
  } : {});
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'Try again in a moment.');
  return body as T;
}
