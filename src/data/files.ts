import { storagePath } from '@/lib/photoMath';

import { nowIso, type LocalStore } from './local';
import type { Credit, FileRow, OwnerKind } from './tables';

/** Fichier prêt sur ce téléphone, pas encore rattaché. */
export interface LocalFile {
  id: string;
  name: string;
  mime: string;
  width: number | null;
  height: number | null;
  size: number;
}

/** Fichier tel qu'affiché : en ligne, en attente d'envoi, ou gardé uniquement ici. */
export type TripFile = Pick<FileRow, 'id' | 'owner_kind' | 'owner_id' | 'kind' | 'name' | 'mime' | 'storage_path' | 'size_bytes' | 'width' | 'height' | 'sort_order' | 'credit' | 'created_at' | 'trip_id'> & {
  pending: boolean;
  failed: boolean;
  /** Uniquement sur ce téléphone : jamais envoyé, jamais partagé. */
  private: boolean;
};

/** Erreur d'envoi : `permanent` = inutile de réessayer tel quel. */
export class FileRemoteError extends Error {
  constructor(
    message: string,
    readonly permanent: boolean,
  ) {
    super(message);
  }
}

export interface FileRemote {
  upload(path: string, id: string, mime: string): Promise<void>;
  remove(paths: string[]): Promise<void>;
}

interface QueueRow {
  id: string;
  op: 'upload' | 'delete';
  storage_path: string;
  mime: string | null;
  row: string | null;
  attempts: number;
  last_error: string | null;
}

const MAX_ATTEMPTS = 3;

export interface Attach {
  tripId: string;
  ownerKind: OwnerKind;
  ownerId: string;
  kind: 'photo' | 'document';
  credit?: Credit | null;
  /** Garder uniquement sur ce téléphone. */
  private?: boolean;
}

/** Rattache des fichiers : visibles tout de suite ici, chez l'autre une fois envoyés. */
export async function attachFiles(store: LocalStore, files: LocalFile[], to: Attach): Promise<void> {
  if (!store.couple) throw new Error('Aucun espace à deux actif');
  const now = nowIso();
  await store.db.transaction(async () => {
    for (const [i, f] of files.entries()) {
      const row = {
        id: f.id,
        trip_id: to.tripId,
        owner_kind: to.ownerKind,
        owner_id: to.ownerId,
        kind: to.kind,
        name: f.name.slice(0, 200),
        mime: f.mime,
        storage_path: storagePath(store.couple!, f.id, f.mime),
        size_bytes: f.size,
        width: f.width,
        height: f.height,
        // Secondes depuis 2020 : l'ordre d'ajout, sans se coordonner avec l'autre téléphone.
        sort_order: Math.floor(Date.now() / 1000 - 1_577_836_800) + i,
        credit: to.credit ?? null,
        created_at: now,
      };
      if (to.private) await store.db.run('INSERT OR REPLACE INTO private_files (id, row) VALUES (?, ?)', [f.id, JSON.stringify(row)]);
      else
        await store.db.run(`INSERT OR REPLACE INTO file_queue (id, op, storage_path, mime, row, created_at) VALUES (?, 'upload', ?, ?, ?, ?)`, [
          f.id,
          row.storage_path,
          f.mime,
          JSON.stringify(row),
          now,
        ]);
    }
  });
  store.notify(['tere_files']);
}

/** Tous les fichiers du voyage, dans l'ordre d'ajout. */
export async function allFiles(store: LocalStore): Promise<TripFile[]> {
  const online = (await store.query('tere_files')) as FileRow[];
  const queued = await store.db.all<QueueRow>(`SELECT * FROM file_queue WHERE op = 'upload'`);
  const kept = await store.db.all<{ row: string }>('SELECT row FROM private_files');
  return [
    ...online.map((f) => ({ ...f, pending: false, failed: false, private: false })),
    ...queued.map((q) => ({ ...(JSON.parse(q.row!) as TripFile), pending: true, failed: q.attempts >= MAX_ATTEMPTS, private: false })),
    ...kept.map((k) => ({ ...(JSON.parse(k.row) as TripFile), pending: false, failed: false, private: true })),
  ].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

export async function deleteFile(store: LocalStore, f: Pick<TripFile, 'id' | 'storage_path' | 'pending' | 'private'>): Promise<void> {
  if (f.private) await store.db.run('DELETE FROM private_files WHERE id = ?', [f.id]);
  else if (f.pending) await store.db.run('DELETE FROM file_queue WHERE id = ?', [f.id]);
  else {
    await store.db.run(`INSERT OR REPLACE INTO file_queue (id, op, storage_path, created_at) VALUES (?, 'delete', ?, ?)`, [`del:${f.id}`, f.storage_path, nowIso()]);
    await store.remove('tere_files', [f.id]);
    return;
  }
  store.notify(['tere_files']);
}

export async function retryFiles(store: LocalStore): Promise<void> {
  await store.db.run('UPDATE file_queue SET attempts = 0, last_error = NULL');
  store.notify(['tere_files']);
}

export async function pendingFileCount(store: LocalStore): Promise<number> {
  return Number((await store.db.all<{ n: number }>(`SELECT COUNT(*) AS n FROM file_queue WHERE op = 'upload'`))[0]?.n ?? 0);
}

const running = new WeakSet<LocalStore>();

/**
 * Envoie les fichiers puis crée leurs lignes (l'autre ne voit jamais un fichier absent),
 * puis efface du stockage ceux qui ont été supprimés. À appeler avant la synchro des données.
 */
export async function processFileQueue(store: LocalStore, remote: FileRemote): Promise<{ uploaded: number; failed: number; offline: boolean }> {
  const result = { uploaded: 0, failed: 0, offline: false };
  if (running.has(store) || !store.couple) return result;
  running.add(store);
  try {
    const uploads = await store.db.all<QueueRow>(`SELECT * FROM file_queue WHERE op = 'upload' AND attempts < ? ORDER BY created_at`, [MAX_ATTEMPTS]);
    for (const q of uploads) {
      try {
        await remote.upload(q.storage_path, q.id, q.mime ?? 'image/jpeg');
      } catch (e) {
        if (e instanceof FileRemoteError && e.permanent) {
          result.failed++;
          await store.db.run('UPDATE file_queue SET attempts = attempts + 1, last_error = ? WHERE id = ?', [e.message, q.id]);
          continue;
        }
        result.offline = true;
        break;
      }
      // Supprimé pendant l'envoi : on ne recrée pas sa ligne, on effacera le fichier.
      const still = await store.db.all('SELECT 1 FROM file_queue WHERE id = ?', [q.id]);
      if (still.length === 0) {
        await store.db.run(`INSERT OR REPLACE INTO file_queue (id, op, storage_path, created_at) VALUES (?, 'delete', ?, ?)`, [`del:${q.id}`, q.storage_path, nowIso()]);
        continue;
      }
      await store.save('tere_files', [JSON.parse(q.row!) as FileRow]);
      await store.db.run('DELETE FROM file_queue WHERE id = ?', [q.id]);
      result.uploaded++;
    }
    if (!result.offline) {
      const gone = await store.db.all<QueueRow>(`SELECT * FROM file_queue WHERE op = 'delete' ORDER BY created_at`);
      if (gone.length) {
        try {
          await remote.remove(gone.map((d) => d.storage_path));
          for (const d of gone) await store.db.run('DELETE FROM file_queue WHERE id = ?', [d.id]);
        } catch {
          result.offline = true;
        }
      }
    }
    if (result.uploaded || result.failed) store.notify(['tere_files']);
    return result;
  } finally {
    running.delete(store);
  }
}
