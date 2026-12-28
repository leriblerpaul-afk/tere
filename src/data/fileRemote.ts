import { download, localUri, readLocal } from '@/lib/files';
import { supabase } from '@/lib/supabase';

import { FileRemoteError, type FileRemote, type TripFile } from './files';

const BUCKET = 'tere';

function wrap(error: unknown): FileRemoteError {
  const e = error as { message?: string; status?: number };
  return new FileRemoteError(e?.message ?? String(error), [400, 403, 413, 415].includes(e?.status ?? 0));
}

/** Stockage Supabase réel (bucket privé « tere », séparé des photos de Tandem). */
export const supabaseFiles: FileRemote = {
  async upload(path, id, mime) {
    let body: Uint8Array | Blob;
    try {
      body = await readLocal(id, mime);
    } catch {
      throw new FileRemoteError('Fichier local introuvable', true);
    }
    const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: mime, upsert: true });
    if (error) throw wrap(error);
  },
  async remove(paths) {
    const { error } = await supabase.storage.from(BUCKET).remove(paths);
    if (error) throw wrap(error);
  },
};

const inflight = new Map<string, Promise<string | null>>();

/** Fichier disponible ici : déjà présent, sinon téléchargé une fois pour toutes. Null hors ligne. */
export function ensureLocal(f: Pick<TripFile, 'id' | 'mime' | 'storage_path'>): Promise<string | null> {
  const here = localUri(f.id, f.mime);
  if (here) return Promise.resolve(here);
  const running = inflight.get(f.id);
  if (running) return running;
  const job = (async () => {
    try {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(f.storage_path, 600);
      if (error || !data?.signedUrl) return null;
      await download(f.id, f.mime, data.signedUrl);
      return localUri(f.id, f.mime);
    } catch {
      return null;
    } finally {
      inflight.delete(f.id);
    }
  })();
  inflight.set(f.id, job);
  return job;
}
