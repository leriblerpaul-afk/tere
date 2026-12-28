import type { LocalStore } from '@/data/local';
import { TABLE_ORDER, type TableName } from '@/data/tables';

export const BACKUP_FORMAT = 'tere-sauvegarde/1';
type Row = Record<string, unknown> & { id: string };
export interface Backup {
  format: typeof BACKUP_FORMAT;
  fait_le: string;
  tables: Partial<Record<TableName, Row[]>>;
}

/** Tout ce qui est partagé (sans le contenu des photos et documents, ni ce qui reste sur ce téléphone). */
export async function makeBackup(store: LocalStore): Promise<Backup> {
  const tables: Backup['tables'] = {};
  for (const t of TABLE_ORDER) tables[t] = (await store.query(t)) as unknown as Row[];
  return { format: BACKUP_FORMAT, fait_le: new Date().toISOString(), tables };
}

export function readBackup(text: string, tripId: string): { backup: Backup | null; count: number; error: string | null } {
  const fail = (error: string) => ({ backup: null, count: 0, error });
  let b: Backup;
  try {
    b = JSON.parse(text) as Backup;
  } catch {
    return fail('Ce fichier n’est pas une sauvegarde lisible.');
  }
  if (b?.format !== BACKUP_FORMAT || typeof b.tables !== 'object' || !b.tables) return fail('Ce fichier n’est pas une sauvegarde de Tere.');
  const trip = b.tables.tere_trips?.[0];
  if (!trip || trip.id !== tripId) return fail('Cette sauvegarde vient d’un autre espace que le vôtre.');
  const count = TABLE_ORDER.reduce((n, t) => n + (Array.isArray(b.tables[t]) ? b.tables[t]!.length : 0), 0);
  return { backup: b, count, error: null };
}

/** Remet chaque ligne telle qu'elle était. Ce qui a été ajouté depuis reste en place. */
export async function restoreBackup(store: LocalStore, b: Backup): Promise<void> {
  await store.saveAll(
    TABLE_ORDER.filter((t) => Array.isArray(b.tables[t])).map((table) => ({
      table,
      rows: b.tables[table]!.filter((r) => typeof r?.id === 'string').map((r) => ({ ...r, deleted_at: null })),
    })),
  );
}
