import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { DepenseForm } from '@/components/budget/DepenseForm';
import { PhotoStrip, useFilesOf } from '@/components/PhotoStrip';
import { Section } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { goBack, SubScreen } from '@/components/ui/Screen';
import { useData } from '@/data/DataProvider';
import { useTrip } from '@/data/TripProvider';
import { draftOfExpense } from '@/domain/expense';
import { Alert } from '@/lib/alert';
import { usePeople } from '@/providers/AuthProvider';

export default function ModifierDepense() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store } = useData();
  const { expenses } = useTrip();
  const { me, ids } = usePeople();
  const receipts = useFilesOf('expense', id);
  const e = expenses.find((x) => x.id === id);
  const [initial] = useState(() => (e ? draftOfExpense(e, me, ids) : null));
  if (!e || !initial)
    return (
      <SubScreen title="Dépense" modal>
        <EmptyState title="Introuvable" message="Cette dépense a été supprimée." />
      </SubScreen>
    );
  return (
    <DepenseForm
      title={e.kind === 'remboursement' ? 'Remboursement' : 'Dépense'}
      initial={initial}
      existing={e}
      onDone={() => goBack('/budget')}
      footer={
        <>
          {receipts.length ? (
            <Section title="Reçus">
              <PhotoStrip kind="expense" id={e.id} photos={receipts} empty={false} />
            </Section>
          ) : null}
          <Button
            title="Supprimer"
            icon="trash"
            kind="ghost"
            onPress={() =>
              Alert.alert(`Supprimer « ${e.title} » ?`, 'L’équilibre sera recalculé sur vos deux téléphones.', [
                { text: 'Annuler', style: 'cancel' },
                { text: 'Supprimer', style: 'destructive', onPress: () => void store.remove('tere_expenses', [e.id]).then(() => goBack('/budget')) },
              ])
            }
          />
        </>
      }
    />
  );
}
