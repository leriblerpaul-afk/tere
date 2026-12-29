import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { estReve } from '@/domain/reves';
import { byArrival } from '@/domain/stages';

import { useData, useSyncState } from './DataProvider';
import { allFiles, type TripFile } from './files';
import type { Expense, Item, Journal, Like, Published, Stage, TableName, Task, Trip } from './tables';

export interface TripData {
  trip: Trip | null;
  stages: Stage[];
  items: Item[];
  /** La liste de rêves, rangée à part : voir `domain/reves.ts`. */
  reves: Item[];
  expenses: Expense[];
  /** Toutes les lignes, supprimées comprises. Les écrans passent par `useTasks()`. */
  taskRows: Task[];
  likes: Like[];
  journal: Journal[];
  /** Journées montrées aux proches. */
  published: Published[];
  files: TripFile[];
}

const EMPTY: TripData = { trip: null, stages: [], items: [], reves: [], expenses: [], taskRows: [], likes: [], journal: [], published: [], files: [] };
const KEY: Record<TableName, keyof TripData> = {
  tere_trips: 'trip',
  tere_stages: 'stages',
  tere_items: 'items',
  tere_expenses: 'expenses',
  tere_tasks: 'taskRows',
  tere_likes: 'likes',
  tere_journal: 'journal',
  tere_published: 'published',
  tere_files: 'files',
};

interface TripContextValue extends TripData {
  /** Vrai une fois la base locale lue. */
  loaded: boolean;
  /** Vrai si on sait que l'espace n'a pas encore de voyage (serveur consulté au moins une fois). */
  missing: boolean;
}

const TripContext = createContext<TripContextValue | null>(null);

/**
 * Tout le voyage en mémoire, relu table par table à chaque changement (local, synchro ou temps réel).
 * Un voyage tient en quelques centaines de lignes : plus simple et plus fluide que des requêtes par écran.
 */
export function TripProvider({ children }: { children: ReactNode }) {
  const { store } = useData();
  const { lastSyncedAt } = useSyncState();
  const [data, setData] = useState<TripData | null>(null);

  useEffect(() => {
    let alive = true;
    const versions = new Map<TableName, number>();
    const read = async (t: TableName) => {
      if (t === 'tere_files') return allFiles(store);
      if (t === 'tere_tasks') return store.queryAll(t);
      const rows = await store.query(t);
      return t === 'tere_trips' ? (rows[0] ?? null) : t === 'tere_stages' ? byArrival(rows as unknown as Stage[]) : rows;
    };
    const load = async (tables: TableName[]) => {
      const mine = tables.map((t) => {
        const v = (versions.get(t) ?? 0) + 1;
        versions.set(t, v);
        return v;
      });
      const values = await Promise.all(tables.map(read));
      if (!alive) return;
      setData((prev) => {
        const next = { ...(prev ?? EMPTY) } as Record<string, unknown>;
        tables.forEach((t, i) => {
          if (versions.get(t) !== mine[i]) return;
          next[KEY[t]] = values[i];
          if (t === 'tere_items') {
            next.items = (values[i] as Item[]).filter((x) => !estReve(x));
            next.reves = (values[i] as Item[]).filter(estReve);
          }
        });
        return next as unknown as TripData;
      });
    };
    load(Object.keys(KEY) as TableName[]).catch(() => {});
    const unsub = store.subscribe((changed) => void load([...changed]).catch(() => {}));
    return () => {
      alive = false;
      unsub();
    };
  }, [store]);

  const value = useMemo(() => ({ ...(data ?? EMPTY), loaded: !!data, missing: !!data && !data.trip && !!lastSyncedAt }), [data, lastSyncedAt]);
  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTripData(): TripContextValue {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error('useTripData doit être utilisé dans TripProvider');
  return ctx;
}

/** Le voyage, dans les écrans qui n'existent que s'il y en a un. */
export function useTrip(): TripContextValue & { trip: Trip } {
  const ctx = useTripData();
  if (!ctx.trip) throw new Error('Aucun voyage');
  return ctx as TripContextValue & { trip: Trip };
}
