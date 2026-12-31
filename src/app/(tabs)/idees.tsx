import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { itemIcon } from '@/components/element/ItemRow';
import { Icon } from '@/components/Icon';
import { IdeeCard } from '@/components/idees/IdeeCard';
import { showError } from '@/components/PhotoStrip';
import { SyncBadge } from '@/components/SyncBadge';
import { Check, Chips, Panel } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { Couture } from '@/components/ui/Couture';
import { EmptyState } from '@/components/ui/EmptyState';
import { MenuButton } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { useData } from '@/data/DataProvider';
import { useTrip } from '@/data/TripProvider';
import { BUDGETS, filterIdeas, ideasOf, NO_FILTER, type Idea, type IdeaFilter } from '@/domain/ideas';
import { TYPE_LABEL, TYPES } from '@/domain/items';
import { momentOf } from '@/domain/timeline';
import { Alert } from '@/lib/alert';
import { plural } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

const newIdea = (island: string | null) => router.push({ pathname: '/element/nouveau', params: { idee: '1', ...(island ? { ile: island } : {}) } });

export default function IdeesScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { store } = useData();
  const { trip, stages, items, likes } = useTrip();
  const { today } = momentOf(trip, useNow());
  const [f, setF] = useState<IdeaFilter>(NO_FILTER);
  const [filters, setFilters] = useState(false);
  const all = useMemo(() => ideasOf(items, likes, stages, trip), [items, likes, stages, trip]);
  const list = useMemo(() => filterIdeas(all, f), [all, f]);
  const islands = [...new Set(all.map((i) => i.island).filter((x) => x !== null))];
  // Sélection pour supprimer en une fois. Seules les idées affichées comptent : un filtre protège le reste.
  const [coches, setCoches] = useState<Set<string> | null>(null);
  const [supprimees, setSupprimees] = useState<string[]>([]);
  const choisies = coches ? list.filter((i) => coches.has(i.item.id)) : [];
  const sansCoeur = list.filter((i) => !i.hearts.length);
  const basculer = (id: string) =>
    setCoches((avant) => {
      const s = new Set(avant);
      if (!s.delete(id)) s.add(id);
      return s;
    });
  const cocher = (l: Idea[]) => setCoches(new Set(l.map((i) => i.item.id)));
  const supprimer = () => {
    const ids = choisies.map((i) => i.item.id);
    const aimees = choisies.filter((i) => i.hearts.length).length;
    Alert.alert(`Supprimer ${plural(ids.length, 'idée')} ?`, `${aimees ? `Dont ${aimees} avec un coup de cœur. ` : ''}Elles disparaîtront de vos deux téléphones.`, [
      { text: 'Garder', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          void store
            .remove('tere_items', ids)
            .then(() => {
              setSupprimees(ids);
              setCoches(null);
            })
            .catch(showError),
      },
    ]);
  };
  const annuler = () =>
    void store
      .save('tere_items', supprimees.map((id) => ({ id, deleted_at: null })))
      .then(() => setSupprimees([]))
      .catch(showError);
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
      {supprimees.length ? (
        <Panel>
          <Text variant="label" accessibilityLiveRegion="polite">
            {plural(supprimees.length, 'idée supprimée', 'idées supprimées')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Button title="Annuler la suppression" icon="refresh" small onPress={annuler} />
            <Button title="C’est bon" kind="ghost" small onPress={() => setSupprimees([])} />
          </View>
        </Panel>
      ) : null}
      {all.length ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {coches ? (
              <>
                <Button title="Tout cocher" icon="check" kind="secondary" small onPress={() => cocher(list)} />
                {sansCoeur.length && sansCoeur.length < list.length ? <Button title="Celles sans cœur" icon="heart-outline" kind="secondary" small onPress={() => cocher(sansCoeur)} /> : null}
                {choisies.length ? <Button title="Tout décocher" kind="ghost" small onPress={() => cocher([])} /> : null}
              </>
            ) : (
              <>
                <Button title="Ajouter une idée" icon="plus" small onPress={() => newIdea(f.island)} />
                <Button title="Importer" icon="download" kind="secondary" small onPress={() => router.push('/importer')} />
                <Button title="Favoris Google Maps" icon="heart" kind="secondary" small onPress={() => router.push('/favoris')} />
                <Button title="Trier et supprimer" icon="trash" kind="secondary" small onPress={() => { setSupprimees([]); cocher([]); }} />
              </>
            )}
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
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <FlatList
        style={{ flex: 1 }}
        data={list}
        keyExtractor={(i) => i.item.id}
        ListHeaderComponent={header}
        extraData={coches}
        renderItem={({ item }) => (coches ? <LigneACocher idea={item} on={coches.has(item.item.id)} onPress={() => basculer(item.item.id)} /> : <IdeeCard idea={item} today={today} />)}
        ItemSeparatorComponent={coches ? Couture : Espace}
        initialNumToRender={coches ? 14 : 6}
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
      {coches ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, padding: spacing.md, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.background }}>
          <Button title="Terminer" kind="secondary" onPress={() => setCoches(null)} />
          <Button title={choisies.length ? `Supprimer (${choisies.length})` : 'Supprimer'} icon="trash" kind="accent" disabled={!choisies.length} onPress={supprimer} />
        </View>
      ) : null}
    </View>
  );
}

const Espace = () => <View style={{ height: spacing.lg }} />;

/** Une idée sur une ligne, à cocher. */
function LigneACocher({ idea: { item, island, hearts }, on, onPress }: { idea: Idea; on: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={item.title} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingVertical: spacing.sm }}>
      <Check on={on} />
      <Icon name={itemIcon(item)} color={c.textMuted} size={22} />
      <View style={{ flex: 1 }}>
        <Text variant="label">{item.title}</Text>
        <Text variant="caption" tone="muted">
          {[TYPE_LABEL[item.type], island ? ile(island).nom : null].filter(Boolean).join(', ')}
        </Text>
      </View>
      {hearts.length ? (
        <View accessibilityLabel={plural(hearts.length, 'coup de cœur', 'coups de cœur')} style={{ flexDirection: 'row' }}>
          {hearts.map((h) => (
            <Icon key={h} name="heart" color={c.accent} size={20} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}
