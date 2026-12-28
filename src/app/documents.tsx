import { router } from 'expo-router';
import { View } from 'react-native';

import { DocumentRow, Documents } from '@/components/documents/Documents';
import { itemIcon } from '@/components/element/ItemRow';
import { Row, Section } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { useTrip } from '@/data/TripProvider';
import { IDENTITE, PAPIERS } from '@/domain/documents';
import { isBooked } from '@/domain/items';
import { shortDate } from '@/lib/dates';

export default function DocumentsScreen() {
  const { files, items } = useTrip();
  const docs = files.filter((f) => f.kind === 'document' && f.owner_kind === 'item');
  const avec = items.filter((i) => docs.some((d) => d.owner_id === i.id)).sort((a, b) => (a.starts_at ?? '9').localeCompare(b.starts_at ?? '9'));
  const sans = items.filter((i) => i.starts_at && i.type !== 'note' && isBooked(i) && !avec.includes(i)).sort((a, b) => a.starts_at!.localeCompare(b.starts_at!));
  return (
    <SubScreen title="Documents">
      <Button title="Prêt pour le départ ?" icon="download" onPress={() => router.push('/pret')} />
      {avec.map((i) => (
        <Section key={i.id} title={i.title} right={i.starts_at ? <Text tone="muted">{shortDate(i.starts_at)}</Text> : null}>
          <View>
            {docs.filter((d) => d.owner_id === i.id).map((d, n, l) => (
              <DocumentRow key={d.id} file={d} last={n === l.length - 1} />
            ))}
          </View>
        </Section>
      ))}
      {sans.length ? (
        <Section title="Réservé, sans document">
          <View>
            {sans.map((i, n) => (
              <Row key={i.id} icon={itemIcon(i)} title={i.title} subtitle={shortDate(i.starts_at!)} last={n === sans.length - 1} onPress={() => router.push({ pathname: '/element/[id]', params: { id: i.id } })} />
            ))}
          </View>
        </Section>
      ) : null}
      <Section title="Assurance et autres papiers">
        <Documents kind="trip" id={PAPIERS} />
      </Section>
      <Section title="Pièces d’identité">
        <Text tone="muted">Une photo du passeport aide en cas de perte. Par défaut elle reste sur ce téléphone et n’est jamais envoyée.</Text>
        <Documents kind="trip" id={IDENTITE} prive />
      </Section>
    </SubScreen>
  );
}
