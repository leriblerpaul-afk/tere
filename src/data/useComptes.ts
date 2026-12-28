import { useMemo } from 'react';

import { depensesAuto } from '@/domain/partage';
import { usePeople } from '@/providers/AuthProvider';

import type { Expense, Item } from './tables';
import { useTrip } from './TripProvider';

/**
 * Les comptes à deux : dépenses saisies, plus les prix de l'itinéraire dont on sait qui paie.
 * `reglees` s'arrête à ce qui est déjà payé, `toutes` compte aussi ce qui reste à régler.
 */
export function useComptes(): { toutes: Expense[]; reglees: Expense[]; itemOf: (e: Expense) => Item | undefined } {
  const { trip, items, stages, expenses } = useTrip();
  const { ids } = usePeople();
  return useMemo(() => {
    const auto = depensesAuto(items, expenses, stages, trip, ids);
    const byId = new Map(items.map((i) => [i.id, i]));
    return {
      toutes: [...expenses, ...auto],
      reglees: [...expenses, ...auto.filter((e) => byId.get(e.item_id!)?.status === 'paye')],
      itemOf: (e) => (e.item_id ? byId.get(e.item_id) : undefined),
    };
  }, [trip, items, stages, expenses, ids]);
}
