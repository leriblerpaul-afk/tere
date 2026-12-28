import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { QuiPaieElement } from '@/components/budget/QuiPaie';
import { DepenseRow } from '@/components/budget/DepenseRow';
import { Documents } from '@/components/documents/Documents';
import { priceLabel, StatusTag, timeLabel } from '@/components/element/ItemRow';
import { CoeurButton } from '@/components/idees/CoeurButton';
import { Alertes } from '@/components/itineraire/Alertes';
import { PhotoStrip, useFilesOf } from '@/components/PhotoStrip';
import { Tissu } from '@/components/Tissu';
import { Chips, LinkText, openUrl, Panel, Row, Section, Tag } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { goBack, SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { useData } from '@/data/DataProvider';
import type { ItemStatus } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { checkTrip } from '@/domain/guards';
import { PRIX_ANCIEN, priceIsOld, toCheck } from '@/domain/ideas';
import { detail, islandOf, itemNights, pricedNights, STATUS_LABEL, STATUSES, TYPE_FIELDS, TYPE_LABEL } from '@/domain/items';
import { avecPaiement, CHACUN, DEUX, sansPayeur } from '@/domain/partage';
import { momentOf } from '@/domain/timeline';
import { Alert } from '@/lib/alert';
import { longDate, nightsLabel, shortDate, timeOf } from '@/lib/dates';
import { eur, priceEurCents } from '@/lib/money';
import { openAvis, openMaps } from '@/lib/maps';
import { durationLabel, durationMinutes, zoneLabel } from '@/lib/tz';
import { useNow } from '@/lib/useNow';
import { usePeople } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

export default function ElementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const now = useNow();
  const { store } = useData();
  const { trip, stages, items, likes, expenses } = useTrip();
  const { ids, name } = usePeople();
  const item = items.find((i) => i.id === id);
  const photos = useFilesOf('item', id);
  if (!item)
    return (
      <SubScreen title="Élément">
        <EmptyState title="Introuvable" message="Cet élément a été supprimé." />
      </SubScreen>
    );

  const { today } = momentOf(trip, now);
  const island = islandOf(item, stages);
  const lodging = item.type === 'hebergement';
  const nights = itemNights(item);
  const cents = priceEurCents(item, pricedNights(item, stages), trip.usd_rate_micro);
  const showTotal = cents !== null && cents > 0 && !(item.price_currency === 'EUR' && (item.price_basis ?? 'total') === 'total');
  const spent = expenses.filter((e) => e.item_id === item.id);
  const avis = !!island && (item.type === 'hebergement' || item.type === 'repas' || item.type === 'activite');
  const alerts = checkTrip(trip, stages, items, today).filter((a) => a.itemId === item.id);
  const old = priceIsOld(item, today);
  const timed = timeOf(item.starts_at) && timeOf(item.ends_at);
  const facts: [string, string][] = [
    ...(detail(item, 'de') || detail(item, 'vers') ? [['Trajet', [detail(item, 'de'), detail(item, 'vers')].filter(Boolean).join(' vers ')] as [string, string]] : []),
    ...(item.place ? [['Lieu', item.place] as [string, string]] : []),
    ...TYPE_FIELDS[item.type].filter((f) => f.key !== 'de' && f.key !== 'vers' && detail(item, f.key)).map((f): [string, string] => [f.label, detail(item, f.key)]),
    ...(item.cancel_before ? [['Annulation gratuite jusqu’au', longDate(item.cancel_before)] as [string, string]] : []),
    ...(item.booking_ref ? [['Référence', item.booking_ref] as [string, string]] : []),
  ];

  const payePar = (payeur: string) => void store.save('tere_items', [{ id: item!.id, details: avecPaiement(item!.details, { payeur, pour: DEUX }) }]);

  async function setStatus(status: ItemStatus) {
    await store.save('tere_items', [{ id: item!.id, status }]);
    // Payé sans qu'on sache par qui : une question suffit, l'équilibre se calcule avec le prix.
    if (status === 'paye' && sansPayeur([{ ...item!, status }], expenses, ids).length)
      Alert.alert('Qui a payé ?', 'Le prix entre tout seul dans vos comptes, partagé en deux.', [
        ...ids.map((id) => ({ text: name(id), onPress: () => payePar(id) })),
        { text: 'Chacun sa part', onPress: () => payePar(CHACUN) },
        { text: 'Plus tard', style: 'cancel' as const },
      ]);
  }

  const remove = () =>
    Alert.alert(`Supprimer « ${item.title} » ?`, 'Il disparaîtra de vos deux téléphones.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => void store.remove('tere_items', [item.id]).then(() => goBack()) },
    ]);

  return (
    <SubScreen title={TYPE_LABEL[item.type]} right={<IconButton icon="edit" label="Modifier" onPress={() => router.push({ pathname: '/element/[id]/modifier', params: { id: item.id } })} />}>
      <View style={{ gap: spacing.md }}>
        {island && photos.length === 0 ? (
          <Tissu island={island} minHeight={120} motif={180}>
            <Text variant="label" style={{ color: ile(island).encre }}>
              {ile(island).nom}
            </Text>
          </Tissu>
        ) : null}
        <Text variant="title" accessibilityRole="header" style={{ fontSize: 29, lineHeight: 33 }}>
          {item.title}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }}>
          <StatusTag status={item.status} />
          {island && photos.length ? <Tag text={ile(island).nom} /> : null}
          {toCheck(item) ? <Tag text="À vérifier" bg={c.sun} fg={c.onSun} /> : null}
          {!item.starts_at ? <View style={{ marginLeft: 'auto' }}><CoeurButton itemId={item.id} hearts={likes.filter((l) => l.item_id === item.id).map((l) => l.user_id)} title={item.title} /></View> : null}
        </View>
        {item.starts_at ? (
          <View>
            <Text variant="subheading">
              {lodging && item.ends_at ? `Du ${longDate(item.starts_at)} au ${longDate(item.ends_at)}` : longDate(item.starts_at).replace(/^./, (x) => x.toUpperCase())}
            </Text>
            {lodging ? <Text tone="muted">{nightsLabel(nights)}</Text> : timeLabel(item) ? <Text tone="muted">{timeLabel(item)}{timed ? `, ${durationLabel(durationMinutes(item.starts_at, item.tz, item.ends_at!, item.end_tz))}` : ''}</Text> : <Text tone="muted">Dans la journée</Text>}
            {item.end_tz && item.end_tz !== item.tz ? <Text variant="caption" tone="muted">Départ à l’heure de {zoneLabel(item.tz)}, arrivée à l’heure de {zoneLabel(item.end_tz)}.</Text> : null}
          </View>
        ) : null}
        {priceLabel(item) ? (
          <View>
            <Text variant="subheading" tabular>
              {priceLabel(item)}
            </Text>
            {showTotal ? <Text tone="muted" tabular>{eur(cents)} pour nous deux{item.price_basis === 'par_nuit' ? `, ${nightsLabel(pricedNights(item, stages))}` : ''}</Text> : null}
            {item.price_currency === 'USD' && cents === null ? <Text variant="caption" tone="muted">Renseigne le taux du dollar dans Budget pour le voir en euros.</Text> : null}
            {old ? <Text variant="caption" tone="danger">Prix vérifié le {shortDate(item.checked_on!)}, il y a plus de {PRIX_ANCIEN} jours : à recontrôler.</Text> : null}
          </View>
        ) : null}
      </View>

      <Alertes alerts={alerts.map((a) => ({ ...a, itemId: undefined }))} open />

      {item.starts_at ? null : <Button title="Mettre dans l’itinéraire" icon="calendar" onPress={() => router.push({ pathname: '/element/[id]/placer', params: { id: item.id } })} />}

      {item.type === 'note' || !item.starts_at ? null : (
        <Section title="Où en est-on ?">
          <Chips label="Statut" wrap value={item.status} onChange={(s) => s && s !== item.status && setStatus(s)} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
        </Section>
      )}

      {item.type !== 'note' && item.price_minor ? <QuiPaieElement item={item} /> : null}

      {item.why ? (
        <Section title="Pourquoi c’est pour nous">
          <Text>{item.why}</Text>
        </Section>
      ) : null}
      {item.notes ? (
        <Section title={item.starts_at ? 'Notes' : 'Description'}>
          <Text selectable>{item.notes}</Text>
        </Section>
      ) : null}

      {avis || item.place || item.lat !== null || item.phone || item.url ? <View style={{ gap: spacing.sm, flexDirection: 'row', flexWrap: 'wrap' }}>
        {item.place || (item.lat !== null && item.lng !== null) ? <Button title="Y aller" icon="pin" kind="secondary" small onPress={() => openMaps({ lat: item.lat, lng: item.lng, label: [item.place ?? item.title, island ? ile(island).nom : ''].filter(Boolean).join(', ') })} /> : null}
        {avis ? <Button title="Avis et photos Google" icon="search" kind="secondary" small onPress={() => openAvis(item.title, ile(island).nom)} /> : null}
        {item.phone ? <Button title="Appeler" icon="phone" kind="secondary" small onPress={() => openUrl(`tel:${item.phone!.replace(/[^\d+]/g, '')}`)} /> : null}
        {item.url ? <Button title="Voir le site" icon="link" kind="secondary" small onPress={() => openUrl(item.url!)} /> : null}
      </View> : null}

      <Section title="Photos">
        <PhotoStrip kind="item" id={item.id} photos={photos} chercher={[item.type === 'activite' || !island ? item.title : '', island ? ile(island).nom : ''].filter(Boolean).join(' ')} />
      </Section>

      {item.type === 'note' ? null : (
        <Section title="Documents">
          <Documents kind="item" id={item.id} />
        </Section>
      )}

      {facts.length ? (
        <View>
          {facts.map(([k, v], i) => (
            <Row key={k} title={k} subtitle={v} last={i === facts.length - 1} />
          ))}
        </View>
      ) : null}

      {spent.length ? (
        <Section title="Dépenses liées">
          <View>
            {spent.map((e, n) => (
              <DepenseRow key={e.id} e={e} last={n === spent.length - 1} />
            ))}
          </View>
        </Section>
      ) : null}

      {item.loved?.length ? <Points title="Ce que les voyageurs aiment" list={item.loved} color={c.leaf} /> : null}
      {item.criticized?.length ? <Points title="Ce qu’ils critiquent" list={item.criticized} color={c.accent} /> : null}
      {item.reviews?.length ? (
        <Section title="Avis">
          {item.reviews.map((r, i) => (
            <Panel key={i}>
              <Text variant="label">{r.site}</Text>
              <Text tabular>
                {typeof r.note === 'number' ? `${String(r.note).replace('.', ',')} sur ${r.sur ?? 5}` : 'Note non donnée'}
                {r.nombre ? `, ${r.nombre} avis` : ''}
              </Text>
              {r.url ? <LinkText title={`Lire sur ${r.site}`} url={r.url} /> : null}
            </Panel>
          ))}
        </Section>
      ) : null}
      {item.sources?.length ? (
        <Section title="Sources">
          {item.checked_on ? <Text variant="caption" tone="muted">Vérifié le {longDate(item.checked_on, true)}</Text> : null}
          <View>{item.sources.map((s) => <LinkText key={s.url} title={s.titre || s.url} url={s.url} />)}</View>
        </Section>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        {item.starts_at ? (
          <Button
            title="Remettre dans Idées"
            icon="bulb"
            kind="secondary"
            onPress={() => store.save('tere_items', [{ id: item.id, starts_at: null, ends_at: null, stage_id: null, status: item.status === 'choisi' ? 'idee' : item.status, details: { ...item.details, ...(island ? { ile: island } : {}) } }])}
          />
        ) : null}
        <Button title="Supprimer" icon="trash" kind="ghost" onPress={remove} />
      </View>
    </SubScreen>
  );
}

function Points({ title, list, color }: { title: string; list: string[]; color: string }) {
  return (
    <Section title={title}>
      {list.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: color, marginTop: 8, transform: [{ rotate: '45deg' }] }} />
          <Text style={{ flex: 1 }}>{t}</Text>
        </View>
      ))}
    </Section>
  );
}
