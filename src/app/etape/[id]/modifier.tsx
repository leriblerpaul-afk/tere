import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { DateField } from '@/components/ui/DateField';
import { goBack, SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useData } from '@/data/DataProvider';
import { useTrip } from '@/data/TripProvider';
import { shiftedItems } from '@/domain/stages';
import { daysBetween } from '@/lib/dates';
import { spacing } from '@/theme/themes';

export default function ModifierEtape() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store } = useData();
  const { stages, items } = useTrip();
  const stage = stages.find((s) => s.id === id);
  const [f, setF] = useState(() => ({ name: stage?.name ?? '', place: stage?.place ?? '', notes: stage?.notes ?? '', arrive: stage?.arrive_on ?? null, depart: stage?.depart_on ?? null }));
  const [error, setError] = useState<string | null>(null);
  if (!stage) return null;

  async function save() {
    if (!f.name.trim()) return setError('Donne un nom à l’étape.');
    if (!f.arrive || !f.depart || f.depart < f.arrive) return setError('Le départ doit être après l’arrivée.');
    await store.saveAll([
      { table: 'tere_stages', rows: [{ id: stage!.id, name: f.name.trim().slice(0, 80), place: f.place.trim() || null, notes: f.notes.trim() || null, arrive_on: f.arrive, depart_on: f.depart }] },
      { table: 'tere_items', rows: shiftedItems(items, stage!.id, daysBetween(stage!.arrive_on, f.arrive)) },
    ]);
    goBack({ pathname: '/etape/[id]', params: { id: stage!.id } });
  }

  return (
    <SubScreen title="Modifier l’étape" modal footer={<Button title="Enregistrer" onPress={save} />}>
      <View style={{ gap: spacing.lg }}>
        <TextField label="Nom" value={f.name} onChangeText={(name) => setF({ ...f, name })} />
        <TextField label="Lieu" value={f.place} onChangeText={(place) => setF({ ...f, place })} placeholder="Village, baie, motu…" />
        <DateField label="Arrivée" value={f.arrive} onChange={(arrive) => setF({ ...f, arrive })} />
        <DateField label="Départ" value={f.depart} onChange={(depart) => setF({ ...f, depart })} min={f.arrive ?? undefined} />
        <Text variant="caption" tone="muted">
          Les éléments non réservés suivent l’arrivée. Les autres étapes ne bougent pas.
        </Text>
        <TextField label="Notes" value={f.notes} onChangeText={(notes) => setF({ ...f, notes })} multiline style={{ minHeight: 104, textAlignVertical: 'top' }} />
        {error ? <Text tone="danger">{error}</Text> : null}
      </View>
    </SubScreen>
  );
}
