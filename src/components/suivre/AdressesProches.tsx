import { useEffect, useRef, useState } from 'react';

import { signerPourLesProches } from '@/data/adressesProches';
import { useSyncState } from '@/data/DataProvider';
import { useTripData } from '@/data/TripProvider';
import { estVocal } from '@/domain/souvenirs';
import { useAuth } from '@/providers/AuthProvider';

/** Prépare les photos et vocaux des journées montrées, sans rien afficher. L'un ou l'autre téléphone suffit. */
export function AdressesProches() {
  const { couple } = useAuth();
  const { files, published } = useTripData();
  const { lastSyncedAt } = useSyncState();
  const fait = useRef('');
  const enCours = useRef(false);
  /** Quelque chose a changé pendant l'envoi : on repasse une fois après. */
  const encore = useRef(false);
  const [tour, setTour] = useState(0);
  const id = couple?.id;
  useEffect(() => {
    if (!id) return;
    if (enCours.current) {
      encore.current = true;
      return;
    }
    const jours = new Set(published.map((p) => p.day));
    const montres = files.filter((f) => f.owner_kind === 'day' && jours.has(f.owner_id) && !f.pending && !f.private && (f.kind === 'photo' || estVocal(f)));
    const cle = montres.map((f) => f.id).sort().join();
    if (cle === fait.current) return;
    enCours.current = true;
    void signerPourLesProches(id, montres)
      .then((ok) => {
        if (ok) fait.current = cle;
      })
      .catch(() => {})
      .finally(() => {
        enCours.current = false;
        if (encore.current) {
          encore.current = false;
          setTour((n) => n + 1);
        }
      });
  }, [id, files, published, lastSyncedAt, tour]);
  return null;
}
