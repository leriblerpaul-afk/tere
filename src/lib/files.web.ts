import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { strFromU8, unzipSync } from 'fflate';

import type { LocalFile } from '@/data/files';

import { auPlus } from './delai';
import { newId } from './id';
import { idbDelete, idbGet, idbKeys, idbSet } from './idb';
import { FILE_LIMIT_BYTES, fitWithin, nextQuality, PHOTO, PICK_LIMIT, QUALITY_STEPS, SCAN, type ImageBudget } from './photoMath';

// Version web : les fichiers sont gardés dans IndexedDB (clé « file:<id> ») et affichés par des URL d'objet.
const PREFIX = 'file:';
const urls = new Map<string, string>();

const remember = (id: string, blob: Blob) => {
  const old = urls.get(id);
  if (old) URL.revokeObjectURL(old);
  urls.set(id, URL.createObjectURL(blob));
};
// Safari perd parfois les Blob rangés dans IndexedDB : on range les octets et le type.
const toStored = async (blob: Blob) => ({ type: blob.type, bytes: await blob.arrayBuffer() });
const fromStored = (v: { type: string; bytes: ArrayBuffer } | undefined) => (v ? new Blob([v.bytes], { type: v.type }) : undefined);

async function put(id: string, blob: Blob) {
  await idbSet(PREFIX + id, await toStored(blob));
  remember(id, blob);
}

/** Les photos déjà là s'affichent tout de suite ; si le stockage traîne, l'app s'ouvre sans les attendre. */
export const openLocalFiles = (): Promise<void> => auPlus(lireFichiers(), 4000, undefined).catch(() => {});

async function lireFichiers(): Promise<void> {
  try {
    for (const k of await idbKeys()) {
      if (!k.startsWith(PREFIX)) continue;
      const blob = fromStored(await idbGet(k));
      if (blob) remember(k.slice(PREFIX.length), blob);
    }
  } catch {
    // IndexedDB indisponible (navigation privée) : tout passera par le réseau
  }
}

export function localUri(id: string, _mime: string): string | null {
  return urls.get(id) ?? null;
}

export async function readLocal(id: string, _mime: string): Promise<Blob> {
  const blob = fromStored(await idbGet(PREFIX + id));
  if (!blob) throw new Error('Fichier local introuvable');
  return blob;
}

export async function download(id: string, mime: string, url: string): Promise<void> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Téléchargement impossible (${res.status})`);
  await put(id, new Blob([await res.arrayBuffer()], { type: mime }));
}

export function deleteLocal(id: string, _mime: string): void {
  const url = urls.get(id);
  if (url) URL.revokeObjectURL(url);
  urls.delete(id);
  idbDelete(PREFIX + id).catch(() => {});
}

export function clearLocal(): void {
  for (const id of [...urls.keys()]) deleteLocal(id, '');
  idbKeys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX)).map((k) => idbDelete(k))))
    .catch(() => {});
}

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Impossible de lire cette image.'));
    img.src = uri;
  });
}

const toJpeg = (canvas: HTMLCanvasElement, quality: number): Promise<Blob> =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Compression impossible.'))), 'image/jpeg', quality));

export async function storeImage(uri: string, _w: number, _h: number, budget: ImageBudget = PHOTO, name = ''): Promise<LocalFile> {
  const img = await loadImage(uri);
  const size = fitWithin(img.naturalWidth, img.naturalHeight, budget.maxSide) ?? { width: img.naturalWidth, height: img.naturalHeight };
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Compression impossible.');
  ctx.drawImage(img, 0, 0, size.width, size.height);
  let index = 0;
  let blob = await toJpeg(canvas, QUALITY_STEPS[0]);
  for (let q = nextQuality(index, blob.size, budget.target); q !== null; q = nextQuality(index, blob.size, budget.target)) {
    index++;
    blob = await toJpeg(canvas, q);
  }
  const id = newId();
  await put(id, blob);
  return { id, name, mime: 'image/jpeg', ...size, size: blob.size };
}

/** Un vocal déjà enregistré, gardé tel quel. */
export async function storeAudio(blob: Blob, mime: string, name: string): Promise<LocalFile> {
  const id = newId();
  await put(id, new Blob([blob], { type: mime }));
  return { id, name, mime, width: null, height: null, size: blob.size };
}

export const storeRemoteImage = (url: string, w: number, h: number, name: string) => storeImage(url, w, h, PHOTO, name);

export async function pickImages(source: 'library' | 'camera', budget: ImageBudget = PHOTO): Promise<LocalFile[]> {
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: PICK_LIMIT, quality: 1 });
  if (result.canceled) return [];
  const out: LocalFile[] = [];
  for (const a of result.assets) out.push(await storeImage(a.uri, a.width, a.height, budget, a.fileName ?? ''));
  return out;
}

export async function pickDocument(): Promise<LocalFile | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], base64: false });
  const a = r.canceled ? null : r.assets[0];
  if (!a) return null;
  if (a.mimeType?.startsWith('image/')) return storeImage(a.uri, 0, 0, SCAN, a.name);
  if (a.mimeType !== 'application/pdf') throw new Error('Choisis un PDF ou une photo.');
  const blob = a.file ?? (await (await fetch(a.uri)).blob());
  if (blob.size > FILE_LIMIT_BYTES) throw new Error('Ce PDF dépasse 5 Mo. Enregistre-le en plus léger ou prends-le en photo.');
  const id = newId();
  await put(id, new Blob([await blob.arrayBuffer()], { type: 'application/pdf' }));
  return { id, name: a.name, mime: 'application/pdf', width: null, height: null, size: blob.size };
}

export async function shareBlob(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  const touch = window.matchMedia?.('(pointer: coarse)').matches;
  if (touch && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: name });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function openFile(id: string, mime: string, name: string): Promise<void> {
  // Ordinateur : le PDF s'ouvre dans un onglet. Téléphone : la feuille de partage sait l'afficher hors ligne.
  const uri = localUri(id, mime);
  if (uri && !window.matchMedia?.('(pointer: coarse)').matches && window.open(uri, '_blank')) return;
  const blob = await readLocal(id, mime).catch(() => null);
  if (!blob) throw new Error('Ce document n’est pas encore sur ce téléphone.');
  await shareBlob(blob, /\.\w{3,4}$/.test(name) ? name : `${name || 'document'}.${mime === 'application/pdf' ? 'pdf' : 'jpg'}`);
}

export const shareText = (name: string, mime: string, text: string) => shareBlob(new Blob([text], { type: mime }), name);

export async function pickText(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/*'], base64: false });
  const a = r.canceled ? null : r.assets[0];
  if (!a) return null;
  return a.file ? a.file.text() : (await fetch(a.uri)).text();
}

const TAKEOUT = ['application/zip', 'application/x-zip-compressed', 'application/json', 'text/csv', 'text/comma-separated-values', '.zip', '.csv', '.json'];

/** Textes d'un export Google Takeout : le ZIP entier, ou un fichier CSV ou JSON qui en vient. */
const textesDe = (octets: Uint8Array): string[] =>
  octets[0] === 0x50 && octets[1] === 0x4b ? Object.values(unzipSync(octets, { filter: (f) => /\.(csv|json)$/i.test(f.name) && f.originalSize < 20_000_000 })).map((o) => strFromU8(o)) : [strFromU8(octets)];

export async function pickTakeout(): Promise<string[]> {
  const r = await DocumentPicker.getDocumentAsync({ type: TAKEOUT, base64: false, multiple: true });
  if (r.canceled) return [];
  const out: string[] = [];
  for (const a of r.assets) out.push(...textesDe(new Uint8Array(await (a.file ?? (await (await fetch(a.uri)).blob())).arrayBuffer())));
  return out;
}
