import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Tissu } from '@/components/Tissu';
import { LinkText, Row } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { motDuJour } from '@/content/mots';
import { useTrip } from '@/data/TripProvider';
import { derniersReserves, ileDeLaSemaine } from '@/domain/envie';
import { aUneCarte } from '@/domain/explorer';
import { normale } from '@/domain/meteo';
import { plural, rangeLabel } from '@/lib/dates';
import { spacing } from '@/theme/themes';

/** Avant le départ : une île à découvrir chaque semaine, un mot chaque jour, et ce qui est déjà réservé. */
export function Envie({ today }: { today: string }) {
  const { stages, items, reves } = useTrip();
  const { ile, etape, fait, source } = ileDeLaSemaine(stages, today);
  const mot = motDuJour(today);
  const reserves = derniersReserves(items);
  const saison = etape ? normale(ile.id, etape.arrive_on, etape.depart_on) : null;
  const carte = aUneCarte(ile.id);
  const ouvrir = () => (carte ? router.push({ pathname: '/explorer', params: { ile: ile.id } }) : etape ? router.push({ pathname: '/etape/[id]', params: { id: etape.id } }) : undefined);
  return (
    <View style={{ gap: spacing.md }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`L’île de la semaine : ${ile.nom}`} onPress={ouvrir}>
        <Tissu island={ile.id} minHeight={132} motif={190}>
          <Text variant="label" style={{ color: ile.encre }}>
            L’île de la semaine
          </Text>
          <Text variant="title" style={{ color: ile.encre }}>
            {ile.nom}
          </Text>
          <Text variant="caption" style={{ color: ile.encre }}>
            {etape ? `Vous y serez du ${rangeLabel(etape.arrive_on, etape.depart_on)}` : ile.archipel}
          </Text>
        </Tissu>
      </Pressable>
      {fait ? <Text variant="subheading">{fait}</Text> : null}
      {saison ? (
        <Text tone="muted">
          {saison.titre} : {saison.texte.replace(/^./, (x) => x.toLowerCase())}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.lg }}>
        {carte ? <Button title="Explorer la carte" icon="pin" kind="secondary" small onPress={ouvrir} /> : null}
        {source && fait ? <LinkText title={source.titre} url={source.url} /> : null}
      </View>
      <View>
        <Row icon="note" title={mot.reo} subtitle={`Mot du jour : ${mot.fr}`} label={`Mot du jour : ${mot.reo}, ${mot.fr}`} onPress={() => router.push('/mots')} />
        <Row icon="heart" title="Nos rêves" subtitle={reves.length ? `${plural(reves.length, 'rêve')} à vivre là-bas` : 'Écrivez ce que vous voulez vivre là-bas'} onPress={() => router.push('/reves')} last={!reserves.length} />
        {reserves.length ? <Row icon="check" title="C’est réservé" subtitle={reserves.map((i) => i.title).join(', ')} onPress={() => router.push('/documents')} label={`C’est réservé : ${reserves.map((i) => i.title).join(', ')}`} last /> : null}
      </View>
    </View>
  );
}
