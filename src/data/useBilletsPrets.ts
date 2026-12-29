import { useEffect } from 'react';

import { ensureLocal } from './fileRemote';
import { useSyncState } from './DataProvider';
import { useTripData } from './TripProvider';

/** Garde sur ce téléphone les billets des trajets, sans rien demander : ils s'ouvrent même sans réseau. */
export function useBilletsPrets() {
  const { files, items } = useTripData();
  const { lastSyncedAt } = useSyncState();
  useEffect(() => {
    let la = true;
    const trajets = new Set(items.filter((i) => i.type === 'transport' && i.starts_at).map((i) => i.id));
    void (async () => {
      for (const f of files) if (la && f.kind === 'document' && f.owner_kind === 'item' && trajets.has(f.owner_id) && !f.private) await ensureLocal(f);
    })();
    return () => {
      la = false;
    };
  }, [files, items, lastSyncedAt]);
}
