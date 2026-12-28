import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ItemForm } from '@/components/element/ItemForm';
import { goBack } from '@/components/ui/Screen';
import { ile } from '@/content/iles';
import { useData } from '@/data/DataProvider';
import { attachFiles } from '@/data/files';
import type { Item, ItemType } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { emptyDraft } from '@/domain/form';
import { stageOfDay, TYPES } from '@/domain/items';
import { newId } from '@/lib/id';
import { TAHITI } from '@/lib/tz';

/** `jour` : ajouté à une journée. `idee` : ajouté aux idées, sans date. */
export default function NouvelElement() {
  const p = useLocalSearchParams<{ jour?: string; type?: string; idee?: string; ile?: string }>();
  const { store } = useData();
  const { trip, stages } = useTrip();
  const [initial] = useState(() => {
    const type = (TYPES as string[]).includes(p.type ?? '') ? (p.type as ItemType) : 'activite';
    const stage = p.jour ? stageOfDay(stages, p.jour) : null;
    const tz = stage ? ile(stage.island).tz : TAHITI;
    return emptyDraft(type, { day: p.jour ?? null, endDay: type === 'hebergement' && stage && stage.depart_on > (p.jour ?? '') ? stage.depart_on : null, tz, endTz: tz, island: p.ile ?? null, basis: type === 'hebergement' ? 'par_nuit' : 'total' });
  });
  return (
    <ItemForm
      title={p.idee ? 'Nouvelle idée' : 'Ajouter'}
      submit={p.idee ? 'Ajouter aux idées' : 'Ajouter'}
      idea={!!p.idee}
      initial={initial}
      onSave={async (values, photos) => {
        const id = newId();
        await store.save('tere_items', [{ ...(values as Partial<Item>), id, trip_id: trip.id }]);
        if (photos.length) await attachFiles(store, photos, { tripId: trip.id, ownerKind: 'item', ownerId: id, kind: 'photo' });
        if (p.idee) router.replace({ pathname: '/element/[id]', params: { id } });
        else goBack();
      }}
    />
  );
}
