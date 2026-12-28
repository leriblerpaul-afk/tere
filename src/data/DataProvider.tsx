import NetInfo from '@react-native-community/netinfo';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { Attente } from '@/components/Attente';
import { clearLocal, openLocalFiles } from '@/lib/files';
import { useAuth } from '@/providers/AuthProvider';

import { processFileQueue } from './files';
import { supabaseFiles } from './fileRemote';
import type { LocalStore } from './local';
import { openLocalData } from './shared';
import { subscribeRealtime } from './supabaseRemote';
import type { SyncEngine, SyncState } from './sync';

interface DataContextValue {
  store: LocalStore;
  engine: SyncEngine;
  /** Envoie les fichiers puis les données, et récupère ce qui a changé. */
  syncNow: () => Promise<void>;
  /** Efface tout ce qui est sur ce téléphone (déconnexion volontaire). */
  wipe: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

/** Synchro de secours quand l'app est ouverte (le temps réel fait l'essentiel). */
const PERIODIC_MS = 2 * 60 * 1000;

/**
 * Ouvre la base locale, lance la synchro et le temps réel pour l'espace à deux.
 * Les écrans lisent la base locale : tout marche hors ligne.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const { userId, profile } = useAuth();
  const coupleId = profile?.couple_id ?? null;
  const [data, setData] = useState<{ store: LocalStore; engine: SyncEngine } | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([openLocalData(), openLocalFiles()])
      .then(([d]) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e instanceof Error ? e : new Error(String(e))));
    return () => {
      cancelled = true;
    };
  }, []);

  const syncNow = useCallback(async () => {
    if (!data) return;
    await processFileQueue(data.store, supabaseFiles).catch(() => {});
    await data.engine.sync();
  }, [data]);

  useEffect(() => {
    if (!data || !coupleId || !userId) return;
    const { store, engine } = data;
    let stopRealtime: (() => void) | null = null;
    let interval: ReturnType<typeof setInterval> | null = null;
    let disposed = false;

    (async () => {
      // La base locale n'est vidée que si un autre espace se connecte, jamais pour une session perdue.
      const previous = await store.getMeta('couple_id');
      if (previous && previous !== coupleId) {
        await store.reset();
        clearLocal();
      }
      await store.setMeta('couple_id', coupleId);
      store.setAccount(coupleId, userId);
      if (disposed) return;
      await engine.refreshPending();
      setAccount(coupleId);
      syncNow();
      stopRealtime = subscribeRealtime(
        coupleId,
        (table, row) => void engine.applyRealtime(table, row).catch(() => {}),
        // À la (re)connexion du temps réel, on rattrape ce qui a pu être manqué.
        (connected) => connected && syncNow(),
      );
      interval = setInterval(syncNow, PERIODIC_MS);
    })().catch((e) => !disposed && setError(e instanceof Error ? e : new Error(String(e))));

    // Une modification locale part presque tout de suite.
    const unsubStore = store.subscribe(() => {
      engine.refreshPending().catch(() => {});
      if (debounce.current) clearTimeout(debounce.current);
      debounce.current = setTimeout(async () => {
        const files = await store.db.all('SELECT 1 FROM file_queue WHERE attempts < 3 LIMIT 1');
        if (files.length || (await store.pendingCount()) > 0) syncNow();
      }, 600);
    });
    const unsubNet = NetInfo.addEventListener((s) => {
      if (s.isConnected && s.isInternetReachable !== false) syncNow();
    });
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncNow();
    });

    return () => {
      disposed = true;
      stopRealtime?.();
      if (interval) clearInterval(interval);
      if (debounce.current) clearTimeout(debounce.current);
      unsubStore();
      unsubNet();
      appSub.remove();
    };
  }, [data, coupleId, userId, syncNow]);

  const wipe = useCallback(async () => {
    if (!data) return;
    data.store.setAccount(null, null);
    await data.store.reset();
    clearLocal();
    setAccount(null);
  }, [data]);

  const value = useMemo(() => (data ? { ...data, syncNow, wipe } : null), [data, syncNow, wipe]);
  if (error) throw error;
  // Avec un espace, on attend que la base soit rattachée à ce compte avant d'écrire dedans.
  if (!value) return <Attente etape="base locale" />;
  if (coupleId && userId && account !== coupleId) return <Attente etape="espace" />;
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData doit être utilisé dans DataProvider');
  return ctx;
}

export function useSyncState(): SyncState {
  const { engine } = useData();
  const [state, setState] = useState(engine.state);
  useEffect(() => engine.onChange(setState), [engine]);
  return state;
}
