import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { showError } from '@/components/PhotoStrip';
import { TacheForm } from '@/components/preparatifs/TacheForm';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { goBack, SubScreen } from '@/components/ui/Screen';
import { useData } from '@/data/DataProvider';
import type { Task } from '@/data/tables';
import { useTasks } from '@/data/useTasks';
import { taskRow } from '@/domain/tasks';
import { Alert } from '@/lib/alert';

export default function TacheScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store } = useData();
  const t = useTasks().find((x) => x.id === id);
  const [initial] = useState(() => (t ? { list: t.list, ref: t.ref, theme: t.theme, title: t.title, notes: t.notes ?? '', assignee: t.assignee, days_before: t.days_before } : null));
  if (!t || !initial)
    return (
      <SubScreen title="Tâche" modal>
        <EmptyState title="Introuvable" message="Cette tâche a été supprimée." />
      </SubScreen>
    );
  const save = (patch: Partial<Task>) =>
    void store
      .save('tere_tasks', [taskRow(t, patch)])
      .then(() => goBack('/preparatifs'))
      .catch(showError);
  return (
    <TacheForm
      heading={t.list === 'valise' ? 'Dans la valise' : 'Tâche'}
      initial={initial}
      url={t.url}
      sources={t.sources}
      checkedOn={t.checked_on}
      onSave={(d) => save({ ...d, notes: d.notes || null })}
      footer={
        <Button
          title="Supprimer"
          icon="trash"
          kind="ghost"
          onPress={() =>
            Alert.alert(`Supprimer « ${t.title} » ?`, 'Elle disparaît sur vos deux téléphones.', [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Supprimer', style: 'destructive', onPress: () => save({ deleted_at: new Date().toISOString() }) },
            ])
          }
        />
      }
    />
  );
}
