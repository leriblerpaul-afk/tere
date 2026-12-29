import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ItemRow } from '@/components/element/ItemRow';
import { Alertes } from '@/components/itineraire/Alertes';
import { Billet } from '@/components/itineraire/Billet';
import { Carte } from '@/components/carte/Carte';
import { Entete } from '@/components/itineraire/Entete';
import { Envie } from '@/components/itineraire/Envie';
import { Pose } from '@/components/itineraire/Pose';
import { EtapeCard } from '@/components/itineraire/EtapeCard';
import { MaJournee } from '@/components/souvenirs/MaJournee';
import { SouvenirsEtape } from '@/components/souvenirs/Souvenirs';
import { Button } from '@/components/ui/Button';
import { Fil } from '@/components/ui/Couture';
import { EmptyState } from '@/components/ui/EmptyState';
import { MenuButton } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { useVague } from '@/components/ui/Vague';
import { motDuJour } from '@/content/mots';
import { useTrip } from '@/data/TripProvider';
import { useBilletsPrets } from '@/data/useBilletsPrets';
import { checkTrip } from '@/domain/guards';
import { legs, momentOf, ownerOf } from '@/domain/timeline';
import { longDate, shortDate } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

export default function ItineraireScreen() {
  const c = useColors();
  const now = useNow();
  const { trip, stages, items } = useTrip();
  const insets = useSafeAreaInsets();
  const { nouvelle } = useLocalSearchParams<{ nouvelle?: string }>();
  const { props, vague } = useVague();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const debut = useRef<ComponentRef<typeof View>>(null);
  const [mode, setMode] = useState<'fil' | 'carte'>('fil');
  useBilletsPrets();
  const { today, moment } = momentOf(trip, now);
  const alerts = useMemo(() => checkTrip(trip, stages, items, today), [trip, stages, items, today]);
  const thread = useMemo(() => legs(stages, items), [stages, items]);

  const bascule = <Segmented label="Affichage" value={mode} onChange={setMode} options={[{ value: 'fil', label: 'Fil' }, { value: 'carte', label: 'Carte' }]} />;
  if (mode === 'carte')
    return (
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: insets.top + spacing.sm, paddingBottom: spacing.sm, paddingHorizontal: spacing.lg }}>
          <View style={{ flex: 1 }}>{bascule}</View>
          <MenuButton />
        </View>
        <Carte stages={stages} items={items} />
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        ref={scroll}
        {...props}
        contentContainerStyle={{ paddingBottom: spacing.xxl * 2 }}>
        <View ref={debut} collapsable={false} />
        <Entete now={now} />
        <View style={{ padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          <Billet now={now} />
          {moment === 'avant' && stages.length ? <Envie today={today} /> : null}
          {moment === 'apres' ? (
            <View style={{ gap: spacing.sm }}>
              <Button title="Voir le livre du voyage" icon="note" onPress={() => router.push('/livre')} />
              <Button title="Le voyage en chiffres" icon="route" kind="secondary" onPress={() => router.push('/chiffres')} />
            </View>
          ) : null}
          {moment === 'pendant' ? <MaJournee day={today} /> : null}
          {bascule}
          <Alertes alerts={alerts} />
          {stages.length === 0 ? (
            <EmptyState
              title="Par où commence-t-on ?"
              message={`Vous arrivez le ${longDate(trip.start_on)}. Choisis une première île et un nombre de nuits, les dates se calculent toutes seules.`}
              motif="uru"
              action={
                <>
                  <Button title="Ajouter une étape" icon="plus" onPress={() => router.push('/etape/nouvelle')} />
                  <Button title="Importer depuis Claude" icon="download" kind="secondary" onPress={() => router.push('/importer')} />
                </>
              }
            />
          ) : null}
          {stages.length || items.some((i) => i.starts_at) ? (
            <View>
              {thread.map((leg, k) => (
                <View key={leg.before?.id ?? `fin${k}`}>
                  <Trajet items={leg.items} first={k === 0} last={!leg.before} />
                  {leg.before ? (
                    <Pose
                      nouvelle={leg.before.id === nouvelle}
                      onPlace={(y) => debut.current?.measureInWindow((_x, y0) => scroll.current?.scrollTo({ y: Math.max(0, y - y0 - 170), animated: true }))}
                      onEnd={() => router.setParams({ nouvelle: undefined })}>
                      <EtapeCard stage={leg.before} stages={stages} trip={trip} items={items.filter((i) => ownerOf(i, stages)?.id === leg.before!.id)} />
                      <SouvenirsEtape stage={leg.before} stages={stages} />
                    </Pose>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
          {stages.length ? (
            <View style={{ gap: spacing.sm }}>
              <Button title="Ajouter une étape" icon="plus" onPress={() => router.push('/etape/nouvelle')} />
              {stages.length > 1 ? <Button title="Changer l’ordre" icon="swap" kind="ghost" onPress={() => router.push('/etape/ordre')} /> : null}
            </View>
          ) : null}
          {moment === 'avant' && stages.length ? null : <MotDuJour day={today} />}
        </View>
      </ScrollView>
      {vague}
    </View>
  );
}

/** Une ligne discrète, tout en bas. */
function MotDuJour({ day }: { day: string }) {
  const c = useColors();
  const m = motDuJour(day);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Mot du jour : ${m.reo}, ${m.fr}`} onPress={() => router.push('/mots')} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="caption" tone="muted" center>
        Mot du jour
      </Text>
      <Text center>
        <Text variant="label" style={{ color: c.primary }}>{m.reo}</Text>  {m.fr}
      </Text>
    </Pressable>
  );
}

/** Ce qui relie deux cartes : un fil cousu et les trajets. */
function Trajet({ items, first, last }: { items: ReturnType<typeof legs>[number]['items']; first: boolean; last: boolean }) {
  if (items.length === 0)
    return first || last ? null : (
      <View style={{ paddingLeft: spacing.lg + 8 }}>
        <Fil height={26} />
      </View>
    );
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md, paddingLeft: first || last ? 0 : spacing.sm, paddingVertical: spacing.xs }}>
      {first || last ? null : (
        <View style={{ justifyContent: 'center' }}>
          <Fil height={items.length * 66} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        {last ? <Text variant="label" tone="muted" style={{ marginTop: spacing.md }}>Et après</Text> : null}
        {items.map((i, n) => (
          <ItemRow key={i.id} item={i} last={n === items.length - 1} day={shortDate(i.starts_at!)} />
        ))}
      </View>
    </View>
  );
}
