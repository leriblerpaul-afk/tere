import { useLocalSearchParams } from 'expo-router';

import { showError } from '@/components/PhotoStrip';
import { TacheForm } from '@/components/preparatifs/TacheForm';
import { goBack } from '@/components/ui/Screen';
import { useData } from '@/data/DataProvider';
import type { Task } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { LISTS } from '@/domain/tasks';
import { newId } from '@/lib/id';

export default function NouvelleTache() {
  const p = useLocalSearchParams<{ liste?: string; pour?: string }>();
  const { store } = useData();
  const { trip } = useTrip();
  const list = LISTS.find((l) => l.value === p.liste)?.value ?? 'avant';
  return (
    <TacheForm
      heading={list === 'valise' ? 'Dans la valise' : 'Nouvelle tâche'}
      initial={{ list, ref: null, theme: list === 'valise' ? 'valise' : 'vols', title: '', notes: '', assignee: p.pour ?? 'both', days_before: list === 'avant' ? 30 : null } as Parameters<typeof TacheForm>[0]['initial']}
      onSave={(d) =>
        void store
          .save('tere_tasks', [{ ...d, notes: d.notes || null, id: newId(), trip_id: trip.id, sort_order: 500 } as Partial<Task> & { id: string }])
          .then(() => goBack('/preparatifs'))
          .catch(showError)
      }
    />
  );
}
