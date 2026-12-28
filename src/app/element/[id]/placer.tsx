import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { DateField, TimeField } from '@/components/ui/DateField';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubScreen } from '@/components/ui/Screen';
import { Section } from '@/components/ui/Bits';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { useData } from '@/data/DataProvider';
import type { Item, Stage } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { islandOf, stageOfDay } from '@/domain/items';
import { addDays, daysFrom, longDate, rangeLabel, weekday } from '@/lib/dates';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

/** Placer une idée : toucher un jour suffit. Elle garde ses photos, ses notes et ses sources. */
export default function PlacerIdee() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store } = useData();
  const { trip, stages, items } = useTrip();
  const item = items.find((i) => i.id === id);
  const [day, setDay] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  if (!item) return null;
  const island = islandOf(item, stages);
  const lodging = item.type === 'hebergement';
  // Les étapes sur la même île d'abord.
  const ordered = [...stages].sort((a, b) => Number(b.island === island) - Number(a.island === island));

  async function place(d: string, stage: Stage | null) {
    const at = stage ?? stageOfDay(stages, d);
    const patch: Partial<Item> = {
      starts_at: d + (time && !lodging ? `T${time}` : ''),
      ends_at: lodging ? (at && at.depart_on > d ? at.depart_on : addDays(d, 1)) : null,
      stage_id: at?.id ?? null,
      tz: ile(at?.island ?? island ?? 'tahiti').tz,
      status: item!.status === 'idee' ? 'choisi' : item!.status,
    };
    await store.save('tere_items', [{ ...patch, id: item!.id }]);
    router.dismissTo(at ? { pathname: '/etape/[id]', params: { id: at.id } } : '/itineraire');
  }

  return (
    <SubScreen
      title={`Quel jour ${item.type === 'note' ? 'la noter' : 'la placer'} ?`}
      modal
      footer={day ? <Button title={`Placer le ${longDate(day)}`} onPress={() => place(day, stageOfDay(stages, day))} /> : undefined}>
      <Text variant="subheading">{item.title}</Text>
      {lodging ? null : <TimeField label="Heure, si tu la connais" value={time} onChange={setTime} clearable placeholder="Dans la journée" />}
      {ordered.map((s) => (
        <Section key={s.id} title={s.name}>
          {s.island === island ? null : island ? <Text variant="caption" tone="muted">Cette idée est à {ile(island).nom}.</Text> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }} accessibilityLabel={`${s.name}, ${rangeLabel(s.arrive_on, s.depart_on)}`}>
            {daysFrom(s.arrive_on, lodging ? addDays(s.depart_on, -1) : s.depart_on).map((d) => (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={`Placer le ${longDate(d)}`}
                onPress={() => place(d, s)}
                style={({ pressed }) => ({ minWidth: 62, minHeight: 60, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: ile(s.island).fond, opacity: pressed ? 0.7 : 1 })}>
                <Text variant="caption" style={{ color: ile(s.island).encre }}>
                  {weekday(d).slice(0, 3)}.
                </Text>
                <Text variant="heading" style={{ color: ile(s.island).encre }}>
                  {Number(d.slice(8))}
                </Text>
              </Pressable>
            ))}
          </View>
        </Section>
      ))}
      {stages.length === 0 ? <EmptyState title="Pas encore d’étape" message="Choisis une date, ou commence par ajouter une étape à l’itinéraire." motif="fougere" /> : null}
      <DateField label="Une autre date" value={day} onChange={setDay} min={trip.leave_on ?? trip.start_on} max={trip.home_on ?? trip.end_on} />
      <View style={{ height: 1, backgroundColor: c.background }} />
    </SubScreen>
  );
}
