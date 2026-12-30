/** Règles de compression des images (sans dépendance native, donc testables). */

export interface ImageBudget {
  /** Plus grand côté après redimensionnement. */
  maxSide: number;
  /** Poids visé en octets. */
  target: number;
}
/** Photos de voyage : environ 300 Ko. */
export const PHOTO: ImageBudget = { maxSide: 1280, target: 300 * 1024 };
/** Billets, reçus et vouchers photographiés : assez fins pour rester lisibles. */
export const SCAN: ImageBudget = { maxSide: 2000, target: 650 * 1024 };

/** Qualités JPEG essayées dans l'ordre tant que l'image dépasse la cible. */
export const QUALITY_STEPS = [0.75, 0.6, 0.45] as const;
/** Limite dure du bucket Supabase (voir supabase/tere.sql). */
export const FILE_LIMIT_BYTES = 5 * 1024 * 1024;
export const PICK_LIMIT = 10;

/** Dimensions cibles, ou null si l'image est déjà assez petite (jamais d'agrandissement). */
export function fitWithin(width: number, height: number, max = PHOTO.maxSide): { width: number; height: number } | null {
  if (!width || !height || (width <= max && height <= max)) return null;
  const ratio = max / Math.max(width, height);
  return { width: Math.round(width * ratio), height: Math.round(height * ratio) };
}

/** Qualité suivante à essayer, ou null si on garde le résultat actuel. */
export function nextQuality(index: number, size: number, target = PHOTO.target): number | null {
  return size <= target ? null : (QUALITY_STEPS[index + 1] ?? null);
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'application/pdf': 'pdf', 'audio/mp4': 'm4a', 'audio/webm': 'webm' };
export const extOf = (mime: string) => EXT[mime] ?? 'bin';
/** Chemin dans le bucket : `<couple_id>/<id>.<ext>` (exigé par les règles d'accès). */
export const storagePath = (coupleId: string, id: string, mime: string) => `${coupleId}/${id}.${extOf(mime)}`;
