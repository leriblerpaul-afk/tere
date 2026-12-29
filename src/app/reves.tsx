import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AddPhotoButtons, PhotoStrip, showError, useFilesOf } from '@/components/PhotoStrip';
import { Check, Row, Section } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { Couture } from '@/components/ui/Couture';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useData } from '@/data/DataProvider';
import { attachFiles } from '@/data/files';
import type { Item } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { faitLe, reveProposes, trierReves } from '@/domain/reves';
import { contextOf } from '@/domain/tasks';
import { momentOf } from '@/domain/timeline';
import { Alert } from '@/lib/alert';
import { longDate, plural } from '@/lib/dates';
import { success } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { useNow } from '@/lib/useNow';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

/** Ce que vous rêvez de vivre là-bas. Un rêve coché gagne sa photo, et sa place dans le livre. */
export default function RevesScreen() {
  const c = useColors();
  const { store } = useData();
  const { trip, stages, items, reves } = useTrip();
  const { today } = momentOf(trip, useNow());
  const [texte, setTexte] = useState('');
  const faits = reves.filter(faitLe).length;
  const proposes = reveProposes(trip, reves, contextOf(trip, stages, items).baleines);
  const ajouter = (id: string, title: string) => store.save('tere_items', [{ id, trip_id: trip.id, type: 'note', status: 'idee', title: title.trim().slice(0, 200), details: { reve: true }, deleted_at: null }]).catch(showError);
  const ecrire = () => {
    if (!texte.trim()) return;
    void ajouter(newId(), texte);
    setTexte('');
  };
  return (
    <SubScreen title="Nos rêves">
      {reves.length ? (
        <View>
          <Text tone="muted">{faits ? `${plural(faits, 'rêve réalisé', 'rêves réalisés')} sur ${reves.length}` : 'Cochez chaque rêve le jour où il se réalise.'}</Text>
          {trierReves(reves).map((r) => (
            <Reve key={r.id} reve={r} today={today} />
          ))}
        </View>
      ) : (
        <EmptyState title="De quoi rêvez-vous ?" message="Écrivez ce que vous voulez vivre là-bas. Chaque rêve réalisé gagne sa photo et sa page dans le livre du voyage." motif="raie" />
      )}
      <View style={{ gap: spacing.sm }}>
        <TextField label="Un rêve à vous" value={texte} onChangeText={setTexte} placeholder="Danser pieds nus sous la pluie…" maxLength={200} returnKeyType="done" onSubmitEditing={ecrire} />
        <Button title="Ajouter ce rêve" icon="plus" disabled={!texte.trim()} onPress={ecrire} />
      </View>
      {proposes.length ? (
        <Section title="Pour s’inspirer">
          <View>
            {proposes.map((p, n) => (
              <Row key={p.id} title={p.titre} right={<Text variant="label" style={{ color: c.primary }}>Ajouter</Text>} label={`Ajouter : ${p.titre}`} onPress={() => void ajouter(p.id, p.titre)} last={n === proposes.length - 1} />
            ))}
          </View>
        </Section>
      ) : null}
    </SubScreen>
  );
}

function Reve({ reve, today }: { reve: Item; today: string }) {
  const { store } = useData();
  const { trip } = useTrip();
  const photos = useFilesOf('item', reve.id);
  const fait = faitLe(reve);
  const cocher = () => {
    if (!fait) success();
    void store.save('tere_items', [{ id: reve.id, details: { ...reve.details, fait: fait ? null : today } }]).catch(showError);
  };
  const retirer = () =>
    Alert.alert(`Retirer « ${reve.title} » ?`, 'Il disparaîtra de vos deux téléphones.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: () => void store.remove('tere_items', [reve.id]).catch(showError) },
    ]);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable accessibilityRole="checkbox" aria-checked={!!fait} accessibilityLabel={reve.title} onPress={cocher} style={{ flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
          <Check on={!!fait} />
          <View style={{ flex: 1 }}>
            <Text variant="label">{reve.title}</Text>
            {fait ? (
              <Text variant="caption" tone="leaf">
                Réalisé le {longDate(fait)}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <IconButton icon="trash" label={`Retirer ${reve.title}`} onPress={retirer} />
      </View>
      {fait ? (
        <View style={{ paddingBottom: spacing.md, gap: spacing.sm }}>
          {photos.length ? <PhotoStrip kind="item" id={reve.id} photos={photos} empty={false} /> : null}
          {photos.length ? null : <AddPhotoButtons onPicked={(f) => attachFiles(store, f, { tripId: trip.id, ownerKind: 'item', ownerId: reve.id, kind: 'photo' })} />}
        </View>
      ) : null}
      <Couture />
    </View>
  );
}
