import { useMemo } from 'react';

import { mergeTasks, type AnyTask } from '@/domain/tasks';
import { usePeople } from '@/providers/AuthProvider';

import { useTrip } from './TripProvider';

/** Toutes les tâches : celles enregistrées et le contenu de départ pas encore touché. */
export function useTasks(): AnyTask[] {
  const { trip, stages, items, taskRows } = useTrip();
  const { me, partnerId } = usePeople();
  return useMemo(() => mergeTasks(taskRows, trip, stages, items, partnerId ? [me, partnerId] : [me]), [taskRows, trip, stages, items, me, partnerId]);
}
