import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IdeeCard } from '@/components/idees/IdeeCard';
import { SyncBadge } from '@/components/SyncBadge';
import { Chips } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { MenuButton } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { useTrip } from '@/data/TripProvider';
import { BUDGETS, filterIdeas, ideasOf, NO_FILTER, type IdeaFilter } from '@/domain/ideas';
import { TYPE_LABEL, TYPES } from '@/domain/items';
import { momentOf } from '@/domain/timeline';
import { useNow } from '@/lib/useNow';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

const newIdea = (island: string | null) => router.push({ pathname: '/element/nouveau', params: { idee: '1', ...(island ? { ile: island } : {}) } });

export default function IdeesScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { trip, stages, items, likes } = useTrip();
  const { today } = momentOf(trip, useNow());
  const [f, setF] = useState<IdeaFilter>(NO_FILTER);
  const [filters, setFilters] = useState(false);
  const all = useMemo(() => ideasOf(items, likes, stages, trip), [items, likes, stages, trip]);
  const list = useMemo(() => filterIdeas(all, f), [all, f]);
  const islands = [...new Set(all.map((i) => i.island).filter((x) => x !== null))];
  const active = Number(!!f.type) + Number(!!f.budget) + Number(f.loved);

  const header = (
    <View style={{ gap: spacing.lg, paddingBottom: spacing.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="title" accessibilityRole="header">
            Idées
          </Text>
          <SyncBadge />
        </View>
        {all.length ? <IconButton icon="filter" label={`Filtrer${active ? `, ${active} filtre(s) actif(s)` : ''}`} bg={active || filters ? c.surfaceAlt : undefined} onPress={() => setFilters(!filters)} /> : null}
        <MenuButton />
      </View>
      {all.length ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Button title="Ajouter une idée" icon="plus" small onPress={() => newIdea(f.island)} />
            <Button title="Importer" icon="download" kind="secondary" small onPress={() => router.push('/importer')} />
            <Button title="Favoris Google Maps" icon="heart" kind="secondary" small onPress={() => router.push('/favoris')} />
          </View>
          {islands.length > 1 ? <Chips label="Île" allowNone value={f.island} onChange={(island) => setF({ ...f, island })} options={islands.map((i) => ({ value: i, label: ile(i).nom }))} /> : null}
          {filters ? (
            <View style={{ gap: spacing.md }}>
              <Chips label="Type" allowNone value={f.type} onChange={(type) => setF({ ...f, type })} options={TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))} />
              <Chips label="Budget pour deux" allowNone value={f.budget} onChange={(budget) => setF({ ...f, budget })} options={BUDGETS} />
              <Chips label="Coups de cœur" allowNone value={f.loved ? 'oui' : null} onChange={(v) => setF({ ...f, loved: !!v })} options={[{ value: 'oui', label: 'Nos doubles cœurs' }]} />
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: c.background }}
      data={list}
      keyExtractor={(i) => i.item.id}
      ListHeaderComponent={header}
      renderItem={({ item }) => <IdeeCard idea={item} today={today} />}
      ItemSeparatorComponent={() => <View style={{ height: spacing.lg }} />}
      initialNumToRender={6}
      contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl * 2, width: '100%', maxWidth: 720, alignSelf: 'center' }}
      ListEmptyComponent={
        all.length ? (
          <EmptyState title="Rien avec ces filtres" motif="ape" action={<Button title="Tout afficher" kind="secondary" onPress={() => setF(NO_FILTER)} />} />
        ) : (
          <EmptyState
            title="Qu’est-ce qui vous fait envie ?"
            message="Note tout ce que vous aimeriez faire, avec des photos et un lien. Vous déciderez ensemble de ce qui entre dans l’itinéraire."
            motif="vanille"
            action={
              <>
                <Button title="Ajouter une idée" icon="plus" onPress={() => newIdea(null)} />
                <Button title="Importer depuis Claude" icon="download" kind="secondary" onPress={() => router.push('/importer')} />
                <Button title="Favoris Google Maps" icon="heart" kind="secondary" onPress={() => router.push('/favoris')} />
              </>
            }
          />
        )
      }
    />
  );
}
