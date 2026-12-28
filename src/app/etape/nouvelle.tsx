import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { MotifIle } from '@/components/Motif';
import { Stepper } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ile, ileId, ILES } from '@/content/iles';
import { useData } from '@/data/DataProvider';
import { addStage } from '@/data/tripActions';
import { useTrip } from '@/data/TripProvider';
import { nextStageDates } from '@/domain/stages';
import { nightsLabel, rangeLabel } from '@/lib/dates';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

/** Une île, un nombre de nuits, terminé. */
export default function NouvelleEtape() {
  const c = useColors();
  const p = useLocalSearchParams<{ ile?: string }>();
  const { store } = useData();
  const { trip, stages } = useTrip();
  const [island, setIsland] = useState<string | null>(p.ile ?? null);
  const [nights, setNights] = useState(3);
  const [query, setQuery] = useState('');
  const saving = useRef(false);
  const list = useMemo(() => {
    const q = ileId(query);
    return q ? ILES.filter((i) => ileId(i.nom).includes(q) || ileId(i.archipel).includes(q)) : ILES;
  }, [query]);
  const dates = nextStageDates(stages, trip.start_on, nights);

  const footer = island ? (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <Text variant="heading">{ile(island).nom}</Text>
          <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
            {rangeLabel(dates.arrive_on, dates.depart_on)}
          </Text>
        </View>
        <Stepper label="Nuits" value={nights} onChange={setNights} min={0} max={30} format={nightsLabel} />
      </View>
      <Button
        title="Ajouter l’étape"
        onPress={async () => {
          if (saving.current) return;
          saving.current = true;
          const id = await addStage(store, trip, stages, island, nights);
          router.dismissTo({ pathname: '/itineraire', params: { nouvelle: id } });
        }}
      />
    </>
  ) : undefined;

  return (
    <SubScreen title="Où dormez-vous ensuite ?" modal scroll={false} footer={footer}>
      <TextField accessibilityLabel="Chercher une île" placeholder="Chercher une île" value={query} onChangeText={setQuery} autoCorrect={false} />
      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        numColumns={3}
        initialNumToRender={26}
        keyboardShouldPersistTaps="handled"
        columnWrapperStyle={{ gap: spacing.sm }}
        contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.lg }}
        ListEmptyComponent={<Text tone="muted">Aucune île de ce nom.</Text>}
        renderItem={({ item: i }) => {
          const on = i.id === island;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${i.nom}, ${i.archipel}`}
              onPress={() => setIsland(i.id)}
              style={{ flex: 1, maxWidth: '32%', gap: 4 }}>
              <View style={{ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: i.fond, alignItems: 'center', borderWidth: 3, borderColor: on ? c.text : 'transparent', paddingVertical: 6 }}>
                <MotifIle island={i.id} size={78} />
              </View>
              <Text variant="label" center style={{ fontSize: 16 }}>
                {i.nom}
              </Text>
            </Pressable>
          );
        }}
      />
    </SubScreen>
  );
}
