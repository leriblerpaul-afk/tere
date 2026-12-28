import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ItemForm } from '@/components/element/ItemForm';
import { goBack } from '@/components/ui/Screen';
import { useData } from '@/data/DataProvider';
import { useTrip } from '@/data/TripProvider';
import { draftOf } from '@/domain/form';

export default function ModifierElement() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store } = useData();
  const { items } = useTrip();
  const item = items.find((i) => i.id === id);
  const [initial] = useState(() => (item ? draftOf(item) : null));
  if (!item || !initial) return null;
  return (
    <ItemForm
      title="Modifier"
      submit="Enregistrer"
      idea={!item.starts_at}
      initial={initial}
      existing={item}
      onSave={async (values) => {
        await store.save('tere_items', [{ ...values, id: item.id }]);
        goBack({ pathname: '/element/[id]', params: { id: item.id } });
      }}
    />
  );
}
