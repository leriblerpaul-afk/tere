import { useCallback, useEffect, useState } from 'react';

import { lireProches, type Proches } from './proches';

/** Lien, proches et réactions, relus à l'ouverture. `erreur` : hors ligne, ou serveur pas encore prêt. */
export function useProches(day?: string): { data: Proches | null; erreur: boolean; relire: () => Promise<void> } {
  const [data, setData] = useState<Proches | null>(null);
  const [erreur, setErreur] = useState(false);
  const relire = useCallback(async () => {
    try {
      setData(await lireProches(day));
      setErreur(false);
    } catch {
      setErreur(true);
    }
  }, [day]);
  useEffect(() => {
    // relire() ne met l'état à jour qu'après la réponse du serveur, pas de rendu en cascade.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void relire();
  }, [relire]);
  return { data, erreur, relire };
}
