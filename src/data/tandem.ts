import { useEffect, useMemo, useRef } from 'react';

import { ecarts, echeances, signature, TAHITI_LOT, type EvenementTandem } from '@/domain/tandem';
import { momentOf } from '@/domain/timeline';
import { supabase } from '@/lib/supabase';
import { usePeople } from '@/providers/AuthProvider';

import { useData, useSyncState } from './DataProvider';
import type { LocalStore } from './local';
import { useTrip } from './TripProvider';
import { useTasks } from './useTasks';

const CLE = 'tandem';
const COLONNES = 'id, couple_id, title, notes, start_at, end_at, all_day, visibility, batch_id, reminders, deleted_at';

/** Une lecture et au plus une écriture, et seulement quand une échéance a changé depuis la dernière fois. */
async function publier(store: LocalStore, coupleId: string, voulu: EvenementTandem[], today: string): Promise<void> {
  const etat = JSON.stringify(voulu.map((e) => [e.id, signature(e)]));
  const avant = JSON.parse((await store.getMeta(CLE)) ?? '{}') as { etat?: string; vues?: Record<string, string> };
  if (avant.etat === etat) return;
  const { data, error } = await supabase.from('events').select(COLONNES).eq('couple_id', coupleId).eq('batch_id', TAHITI_LOT);
  if (error) throw error;
  const serveur = data as unknown as EvenementTandem[];
  const lignes = ecarts(voulu, serveur, avant.vues ?? {}, today, new Date().toISOString());
  if (lignes.length) {
    const r = await supabase.from('events').upsert(lignes, { onConflict: 'id' });
    if (r.error) throw r.error;
  }
  const vues = { ...avant.vues, ...Object.fromEntries(lignes.filter((e) => e.deleted_at).map((e) => [e.id, ''])), ...Object.fromEntries(voulu.map((e) => [e.id, signature(e)])) };
  await store.setMeta(CLE, JSON.stringify({ etat, vues }));
}

/** Tient le calendrier de Tandem à jour, une fois Tere synchronisé. Sans réseau, on réessaie à la synchro suivante. */
export function TandemSync() {
  const { store } = useData();
  const { status, pending, lastSyncedAt } = useSyncState();
  const { trip, items } = useTrip();
  const { name, partnerId } = usePeople();
  const tasks = useTasks();
  const { today } = momentOf(trip, new Date());
  const voulu = useMemo(() => echeances(tasks, items, trip, today, name), [tasks, items, trip, today, name]);
  const encours = useRef(false);
  const pret = status === 'idle' && pending === 0 && !!lastSyncedAt && !!partnerId;
  useEffect(() => {
    if (!pret) return;
    const t = setTimeout(() => {
      if (encours.current) return;
      encours.current = true;
      publier(store, trip.couple_id, voulu, today)
        .catch(() => {})
        .finally(() => (encours.current = false));
    }, 2000);
    return () => clearTimeout(t);
  }, [pret, lastSyncedAt, store, trip.couple_id, voulu, today]);
  return null;
}
