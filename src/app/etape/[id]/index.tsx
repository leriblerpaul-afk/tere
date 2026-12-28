import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { itemIcon, ItemRow, priceLabel } from '@/components/element/ItemRow';
import { Alertes } from '@/components/itineraire/Alertes';
import { PhotoStrip, useFilesOf } from '@/components/PhotoStrip';
import { MeteoEtape } from '@/components/meteo/Meteo';
import { SouvenirsJour } from '@/components/souvenirs/Souvenirs';
import { Tissu } from '@/components/Tissu';
import { Row, Section, Stepper } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { goBack, SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { useData } from '@/data/DataProvider';
import { moveStages, removeStage } from '@/data/tripActions';
import { useTrip } from '@/data/TripProvider';
import { aUneCarte } from '@/domain/explorer';
import { checkTrip } from '@/domain/guards';
import { ideasOf } from '@/domain/ideas';
import { isBooked, lodgingOfNight } from '@/domain/items';
import { lockedStageIds, nightsOf, resize } from '@/domain/stages';
import { momentOf, stageDays } from '@/domain/timeline';
import { Alert } from '@/lib/alert';
import { hhmm, hour, longDate, nightsLabel, rangeLabel, shortDate } from '@/lib/dates';
import { sunTimes } from '@/lib/geo';
import { openMaps } from '@/lib/maps';
import { offsetAt, toUtcMinutes } from '@/lib/tz';
import { useNow } from '@/lib/useNow';
import { spacing } from '@/theme/themes';

export default function EtapeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store } = useData();
  const { trip, stages, items, likes } = useTrip();
  const photos = useFilesOf('stage', id);
  const now = useNow();
  const { today } = momentOf(trip, now);
  const stage = stages.find((s) => s.id === id);
  if (!stage)
    return (
      <SubScreen title="Étape">
        <EmptyState title="Introuvable" message="Cette étape a été supprimée." />
      </SubScreen>
    );
  const i = ile(stage.island);
  const ideas = ideasOf(items, likes, stages, trip).filter((x) => x.island === stage.island);
  const { days, outside } = stageDays(stage, stages, items);
  const alerts = checkTrip(trip, stages, items, today).filter((a) => a.stageId === stage.id || (a.day && a.day >= stage.arrive_on && a.day < stage.depart_on));
  const sun = sunTimes(stage.arrive_on, i, offsetAt(i.tz, toUtcMinutes(stage.arrive_on, i.tz)));

  async function setNights(n: number) {
    const r = resize(stages, stage!.id, n, lockedStageIds(items));
    await moveStages(store, stages, items, r.stages);
    if (r.conflict) Alert.alert(`${r.conflict.name} est déjà réservée`, `Elle garde ses dates (${rangeLabel(r.conflict.arrive_on, r.conflict.depart_on)}) et les deux étapes se chevauchent. Raccourcis cette étape ou change la réservation.`);
  }

  const add = (jour: string, type?: string) => router.push({ pathname: '/element/nouveau', params: { jour, ...(type ? { type } : {}) } });
  const remove = () => {
    const mine = items.filter((x) => x.stage_id === stage.id);
    const booked = mine.filter(isBooked).length;
    Alert.alert(
      `Retirer ${stage.name} ?`,
      mine.length ? `Ce qui n’est pas réservé retourne dans Idées.${booked ? ` ${booked} réservation(s) gardent leur date.` : ''}` : 'Rien d’autre ne sera supprimé.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Retirer', style: 'destructive', onPress: () => void removeStage(store, stage, items).then(() => goBack()) },
      ],
    );
  };

  return (
    <SubScreen title={stage.name} right={<IconButton icon="edit" label="Modifier l’étape" onPress={() => router.push({ pathname: '/etape/[id]/modifier', params: { id: stage.id } })} />}>
      <View style={{ gap: spacing.lg }}>
        <Tissu island={stage.island} minHeight={150} motif={210}>
          <Text variant="heading" style={{ color: i.encre }}>
            {rangeLabel(stage.arrive_on, stage.depart_on)}
          </Text>
          <Text style={{ color: i.encre }}>{stage.place && stage.place !== stage.name ? stage.place : i.archipel}</Text>
          <Text variant="caption" style={{ color: i.encre }}>
            Soleil de {hour(hhmm(sun.lever))} à {hour(hhmm(sun.coucher))}
          </Text>
        </Tissu>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
          <Stepper label="Nuits" value={nightsOf(stage)} min={0} max={60} format={nightsLabel} onChange={setNights} />
          <Button title="Y aller" icon="pin" small kind="secondary" onPress={() => openMaps({ lat: stage.lat, lng: stage.lng, label: `${stage.place ?? stage.name}, Polynésie française` })} />
        </View>
      </View>

      <MeteoEtape island={stage.island} from={stage.arrive_on} to={stage.depart_on} now={now} />

      <Alertes alerts={alerts.map((a) => ({ ...a, stageId: undefined }))} />

      {stage.notes ? <Text selectable>{stage.notes}</Text> : null}

      {days.map(({ day, items: list }, k) => {
        const last = k === days.length - 1;
        const beds = last ? [] : lodgingOfNight(items, day).filter((x) => !list.includes(x));
        return (
          <Section key={day} title={longDate(day).replace(/^./, (x) => x.toUpperCase())} right={<IconButton icon="plus" style={{ marginVertical: -6 }} label={`Ajouter le ${shortDate(day)}`} onPress={() => add(day)} />}>
            {list.length || beds.length ? (
              <View>
                {list.map((x, n) => (
                  <ItemRow key={x.id} item={x} last={n === list.length - 1 && beds.length === 0} />
                ))}
                {beds.map((x, n) => (
                  <ItemRow key={x.id} item={x} last={n === beds.length - 1} day="Ce soir-là" />
                ))}
              </View>
            ) : (
              <Text tone="muted">{last ? 'Jour du départ.' : 'Journée libre.'}</Text>
            )}
            {day <= today ? <SouvenirsJour day={day} /> : null}
            {!last && !lodgingOfNight(items, day).length && k === 0 ? <Button title="Ajouter l’hébergement" icon="bed" kind="secondary" small style={{ alignSelf: 'flex-start' }} onPress={() => add(day, 'hebergement')} /> : null}
          </Section>
        );
      })}

      {outside.length ? (
        <Section title="Hors des dates de l’étape">
          <View>
            {outside.map((x, n) => (
              <ItemRow key={x.id} item={x} last={n === outside.length - 1} day={shortDate(x.starts_at!)} />
            ))}
          </View>
        </Section>
      ) : null}

      {ideas.length ? (
        <Section title={`Vos idées à ${i.nom}`}>
          <View>
            {ideas.map((x, n) => (
              <Row key={x.item.id} icon={itemIcon(x.item)} title={x.item.title} subtitle={[x.hearts.length === 2 ? 'Double coup de cœur' : null, priceLabel(x.item)].filter(Boolean).join(', ') || null} last={n === ideas.length - 1} onPress={() => router.push({ pathname: '/element/[id]/placer', params: { id: x.item.id } })} />
            ))}
          </View>
        </Section>
      ) : null}

      {aUneCarte(stage.island) ? <Button title={`Explorer ${i.nom} sur la carte`} icon="map" kind="secondary" onPress={() => router.push({ pathname: '/explorer', params: { ile: stage.island } })} /> : null}

      <Section title="Photos de l’étape">
        <PhotoStrip kind="stage" id={stage.id} photos={photos} chercher={i.nom} />
      </Section>
      <Button title="Retirer cette étape" icon="trash" kind="ghost" onPress={remove} />
    </SubScreen>
  );
}
