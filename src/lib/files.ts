import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { startActivityAsync } from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import { strFromU8, unzipSync } from 'fflate';
import { Platform } from 'react-native';

import type { LocalFile } from '@/data/files';

import { newId } from './id';
import { extOf, FILE_LIMIT_BYTES, fitWithin, nextQuality, PHOTO, PICK_LIMIT, QUALITY_STEPS, SCAN, type ImageBudget } from './photoMath';

/**
 * Fichiers gardés sur ce téléphone (photos, billets) : dossier durable de l'app, un fichier par id.
 * Version web : files.web.ts (IndexedDB). Même interface des deux côtés.
 */
const DIR = 'fichiers';
function dir(): Directory {
  const d = new Directory(Paths.document, DIR);
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}
const fileFor = (id: string, mime: string) => new File(dir(), `${id}.${extOf(mime)}`);

/** Prépare l'accès aux fichiers (utile seulement sur le web). */
export async function openLocalFiles(): Promise<void> {}

export function localUri(id: string, mime: string): string | null {
  try {
    const f = fileFor(id, mime);
    return f.exists ? f.uri : null;
  } catch {
    return null;
  }
}

export async function readLocal(id: string, mime: string): Promise<Uint8Array> {
  const f = fileFor(id, mime);
  if (!f.exists) throw new Error('Fichier local introuvable');
  return f.bytes();
}

export async function download(id: string, mime: string, url: string): Promise<void> {
  const tmp = new File(Paths.cache, `${id}.part`);
  if (tmp.exists) tmp.delete();
  await File.downloadFileAsync(url, tmp);
  const dest = fileFor(id, mime);
  if (dest.exists) dest.delete();
  tmp.move(dest);
}

export function deleteLocal(id: string, mime: string): void {
  try {
    const f = fileFor(id, mime);
    if (f.exists) f.delete();
  } catch {
    // déjà absent
  }
}

export function clearLocal(): void {
  try {
    const d = new Directory(Paths.document, DIR);
    if (d.exists) d.delete();
  } catch {
    // rien à faire
  }
}

/** Compresse une image et la range sur le téléphone. */
export async function storeImage(uri: string, width: number, height: number, budget: ImageBudget = PHOTO, name = ''): Promise<LocalFile> {
  const ctx = ImageManipulator.manipulate(uri);
  const target = fitWithin(width, height, budget.maxSide);
  if (target) ctx.resize(target);
  const image = await ctx.renderAsync();
  let index = 0;
  let saved = await image.saveAsync({ compress: QUALITY_STEPS[0], format: SaveFormat.JPEG });
  let size = new File(saved.uri).size;
  for (let q = nextQuality(index, size, budget.target); q !== null; q = nextQuality(index, size, budget.target)) {
    index++;
    new File(saved.uri).delete();
    saved = await image.saveAsync({ compress: q, format: SaveFormat.JPEG });
    size = new File(saved.uri).size;
  }
  const id = newId();
  new File(saved.uri).move(fileFor(id, 'image/jpeg'));
  return { id, name, mime: 'image/jpeg', width: saved.width, height: saved.height, size };
}

/** Image d'une adresse web (Wikimedia Commons), compressée et gardée sur le téléphone. */
export async function storeRemoteImage(url: string, width: number, height: number, name: string): Promise<LocalFile> {
  const tmp = new File(Paths.cache, `commons-${newId()}`);
  await File.downloadFileAsync(url, tmp);
  try {
    return await storeImage(tmp.uri, width, height, PHOTO, name);
  } finally {
    if (tmp.exists) tmp.delete();
  }
}

export async function pickImages(source: 'library' | 'camera', budget: ImageBudget = PHOTO): Promise<LocalFile[]> {
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error("L'accès à l'appareil photo est refusé. Autorise-le dans les réglages du téléphone.");
    result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  } else {
    result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: PICK_LIMIT, orderedSelection: true, quality: 1 });
  }
  if (result.canceled) return [];
  const out: LocalFile[] = [];
  for (const a of result.assets) out.push(await storeImage(a.uri, a.width, a.height, budget, a.fileName ?? ''));
  return out;
}

/** Choisit un PDF ou une image de document. */
export async function pickDocument(): Promise<LocalFile | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0];
  if (a.mimeType?.startsWith('image/')) {
    const size = await ImageManipulator.manipulate(a.uri).renderAsync();
    return storeImage(a.uri, size.width, size.height, SCAN, a.name);
  }
  if (a.mimeType !== 'application/pdf') throw new Error('Choisis un PDF ou une photo.');
  const src = new File(a.uri);
  if (src.size > FILE_LIMIT_BYTES) throw new Error('Ce PDF dépasse 5 Mo. Enregistre-le en plus léger ou prends-le en photo.');
  const id = newId();
  src.move(fileFor(id, 'application/pdf'));
  return { id, name: a.name, mime: 'application/pdf', width: null, height: null, size: a.size ?? 0 };
}

/** Ouvre un document avec l'app choisie par le téléphone. */
export async function openFile(id: string, mime: string, name: string): Promise<void> {
  const uri = localUri(id, mime);
  if (!uri) throw new Error('Ce document n’est pas encore sur ce téléphone.');
  if (Platform.OS === 'android') {
    try {
      // 1 = FLAG_GRANT_READ_URI_PERMISSION : le lecteur PDF peut lire ce fichier, et lui seul.
      await startActivityAsync('android.intent.action.VIEW', { data: fileFor(id, mime).contentUri, type: mime, flags: 1 });
      return;
    } catch {
      // aucun lecteur installé : on propose le partage
    }
  }
  await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: name });
}

/** Partage un texte sous forme de fichier (sauvegarde, CSV, calendrier). */
export async function shareText(name: string, mime: string, text: string): Promise<void> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: name });
}

/** Lit un fichier texte choisi par la personne (import, restauration). */
export async function pickText(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/*', 'application/octet-stream'], copyToCacheDirectory: true });
  if (r.canceled || !r.assets[0]) return null;
  return new File(r.assets[0].uri).text();
}

/** Textes d'un export Google Takeout : le ZIP entier, ou un fichier CSV ou JSON qui en vient. */
const textesDe = (octets: Uint8Array): string[] =>
  octets[0] === 0x50 && octets[1] === 0x4b ? Object.values(unzipSync(octets, { filter: (f) => /\.(csv|json)$/i.test(f.name) && f.originalSize < 20_000_000 })).map((o) => strFromU8(o)) : [strFromU8(octets)];

export async function pickTakeout(): Promise<string[]> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/zip', 'application/json', 'text/*', 'application/octet-stream'], copyToCacheDirectory: true, multiple: true });
  if (r.canceled) return [];
  const out: string[] = [];
  for (const a of r.assets) out.push(...textesDe(await new File(a.uri).bytes()));
  return out;
}
