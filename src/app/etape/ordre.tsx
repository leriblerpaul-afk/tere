import { useState } from 'react';
import { View } from 'react-native';

import { SortableList } from '@/components/SortableList';
import { Panel } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { goBack, SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { useData } from '@/data/DataProvider';
import { moveStages } from '@/data/tripActions';
import { useTrip } from '@/data/TripProvider';
import { lockedStageIds, reflow } from '@/domain/stages';
import { nightsLabel, rangeLabel } from '@/lib/dates';
import { spacing } from '@/theme/themes';

export default function OrdreEtapes() {
  const { store } = useData();
  const { stages, items } = useTrip();
  const [order, setOrder] = useState(() => stages.map((s) => s.id));
  const [touched, setTouched] = useState(false);
  const list = order.map((id) => stages.find((s) => s.id === id)).filter((s) => !!s);
  const locked = lockedStageIds(items);
  // Tant que rien n'a bougé, les dates (et les jours libres entre deux étapes) restent telles quelles.
  const plan = touched ? reflow(list, locked, stages[0]?.arrive_on ?? '') : { stages: list, conflicts: [] };
  const datesOf = (id: string) => plan.stages.find((s) => s.id === id);

  return (
    <SubScreen
      title="Changer l’ordre"
      modal
      footer={
        <Button
          title="Enregistrer cet ordre"
          disabled={!touched || plan.conflicts.length > 0}
          onPress={async () => {
            await moveStages(store, stages, items, plan.stages);
            goBack();
          }}
        />
      }>
      <Text tone="muted">Glisse une étape par sa poignée. Les dates se recalculent à la suite ; ce qui est réservé ne bouge pas.</Text>
      {plan.conflicts.map((x) => (
        <Panel key={x.locked.id}>
          <Text variant="label" tone="danger">
            {x.locked.name} est déjà réservée
          </Text>
          <Text>
            Elle garde ses dates, mais {x.other.name} déborderait de {nightsLabel(x.nights)}. Essaie un autre ordre ou raccourcis une étape.
          </Text>
        </Panel>
      ))}
      <SortableList
        items={list}
        keyOf={(s) => s.id}
        nameOf={(s) => s.name}
        rowHeight={82}
        onChange={(next) => {
          setTouched(true);
          setOrder(next.map((s) => s.id));
        }}
        render={(s) => {
          const d = datesOf(s.id) ?? s;
          return (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
              <View style={{ width: 14, alignSelf: 'stretch', backgroundColor: ile(s.island).fond }} />
              <View style={{ flex: 1 }}>
                <Text variant="label" numberOfLines={1}>
                  {s.name}
                </Text>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {rangeLabel(d.arrive_on, d.depart_on)}
                  {locked.has(s.id) ? ', réservé' : ''}
                </Text>
              </View>
            </View>
          );
        }}
      />
    </SubScreen>
  );
}
