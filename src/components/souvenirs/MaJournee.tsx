import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Photo } from '@/components/Photo';
import { AddPhotoButtons } from '@/components/PhotoStrip';
import { Panel } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useData } from '@/data/DataProvider';
import { attachFiles } from '@/data/files';
import { useTrip } from '@/data/TripProvider';
import { usePeople } from '@/providers/AuthProvider';
import { radius, spacing } from '@/theme/themes';

import { useSouvenirs } from './Souvenirs';

/** La journée en cours, en tête du fil : photo en un geste, mots en deux. */
export function MaJournee({ day }: { day: string }) {
  const { store } = useData();
  const { trip } = useTrip();
  const { me, name } = usePeople();
  const { pages, photos } = useSouvenirs(day);
  const ouvrir = () => router.push({ pathname: '/jour/[day]', params: { day } });
  const vide = !photos.length && !pages.length;
  const mien = pages.some((p) => p.user_id === me);
  return (
    <Panel>
      <Text variant="heading" accessibilityRole="header">
        Votre journée
      </Text>
      {vide ? <Text tone="muted">Une photo, trois mots : votre carnet s’écrit au fil des jours.</Text> : null}
      {photos.length ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Voir les photos du jour, ${photos.length}`} onPress={ouvrir} style={{ flexDirection: 'row', gap: spacing.xs }}>
          {photos.slice(-3).map((p) => (
            <Photo key={p.id} file={p} style={{ flex: 1, height: photos.length === 1 ? 180 : 112, borderRadius: radius.md }} />
          ))}
        </Pressable>
      ) : null}
      {pages.map((p) => (
        <Text key={p.id} numberOfLines={3}>
          <Text variant="label">{name(p.user_id)} : </Text>
          {p.text}
        </Text>
      ))}
      <Button title={mien ? 'Continuer mon récit' : 'Raconter la journée'} icon="edit" onPress={ouvrir} />
      <AddPhotoButtons court onPicked={(f) => attachFiles(store, f, { tripId: trip.id, ownerKind: 'day', ownerId: day, kind: 'photo' })} />
    </Panel>
  );
}
