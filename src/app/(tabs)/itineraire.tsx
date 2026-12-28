import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { ItemRow } from '@/components/element/ItemRow';
import { Alertes } from '@/components/itineraire/Alertes';
import { Entete } from '@/components/itineraire/Entete';
import { EtapeCard } from '@/components/itineraire/EtapeCard';
import { Button } from '@/components/ui/Button';
import { Fil } from '@/components/ui/Couture';
import { EmptyState } from '@/components/ui/EmptyState';
import { Text } from '@/components/ui/Text';
import { useData } from '@/data/DataProvider';
import { useTrip } from '@/data/TripProvider';
import { checkTrip } from '@/domain/guards';
import { legs, momentOf, ownerOf } from '@/domain/timeline';
import { longDate, shortDate } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

export default function ItineraireScreen() {
  const c = useColors();
  const now = useNow();
  const { syncNow } = useData();
  const { trip, stages, items } = useTrip();
  const [refreshing, setRefreshing] = useState(false);
  const { today } = momentOf(trip, now);
  const alerts = useMemo(() => checkTrip(trip, stages, items, today), [trip, stages, items, today]);
  const thread = useMemo(() => legs(stages, items), [stages, items]);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={c.primary}
            colors={[c.primary]}
            onRefresh={() => {
              setRefreshing(true);
              syncNow().finally(() => setRefreshing(false));
            }}
          />
        }
        contentContainerStyle={{ paddingBottom: spacing.xxl * 2 }}>
        <Entete now={now} />
        <View style={{ padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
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
                  {leg.before ? <EtapeCard stage={leg.before} stages={stages} trip={trip} items={items.filter((i) => ownerOf(i, stages)?.id === leg.before!.id)} /> : null}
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
        </View>
      </ScrollView>
    </View>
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
