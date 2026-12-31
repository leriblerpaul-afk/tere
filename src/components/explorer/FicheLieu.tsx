import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Chips, openUrl } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ile } from '@/content/iles';
import { useData } from '@/data/DataProvider';
import type { Item, ItemType } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { cuisineLabel, horairesLabel, ideeDuLieu, nomLieu, sorteLabel, sourceLieu, TYPE_DU_GENRE, type Lieu } from '@/domain/explorer';
import { TYPE_LABEL } from '@/domain/items';
import { newId } from '@/lib/id';
import { openAvis, openMaps } from '@/lib/maps';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

const RANGER: ItemType[] = ['hebergement', 'repas', 'activite', 'note'];

/** Fiche d'un lieu touché sur la carte : ce qu'on en sait, et où le ranger. */
export function FicheLieu({ lieu, island, garde, onFermer }: { lieu: Lieu; island: string; garde: Item | undefined; onFermer: () => void }) {
  const c = useColors();
  const { store } = useData();
  const { trip } = useTrip();
  const ici = lieu.id === 'ici';
  const [type, setType] = useState<ItemType>(TYPE_DU_GENRE[lieu.genre]);
  const [nom, setNom] = useState(ici ? '' : nomLieu(lieu));
  const [manque, setManque] = useState(false);
  const [busy, setBusy] = useState<'idee' | 'jour' | null>(null);

  async function enregistrer(ensuite: 'idee' | 'jour') {
    if (!nom.trim()) return setManque(true);
    setBusy(ensuite);
    const id = newId();
    await store.save('tere_items', [{ ...ideeDuLieu(lieu, island, type, nom), id, trip_id: trip.id }]);
    setBusy(null);
    if (ensuite === 'jour') router.push({ pathname: '/element/[id]/placer', params: { id } });
    if (ici) onFermer();
  }

  const horaires = horairesLabel(lieu.horaires);
  const sous = [ici ? null : sorteLabel(lieu), lieu.etoiles ? `${lieu.etoiles} étoile${lieu.etoiles > 1 ? 's' : ''}` : null, cuisineLabel(lieu) || null, lieu.altitude ? `${lieu.altitude} m` : null, lieu.adresse].filter(Boolean).join(', ');
  const [tel] = (lieu.tel ?? '').split(';');

  return (
    <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '66%', alignSelf: 'center', width: '100%', maxWidth: 720, backgroundColor: c.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingTop: spacing.md, paddingLeft: spacing.lg, paddingRight: spacing.sm }}>
        <View style={{ flex: 1, paddingTop: 6 }}>
          <Text variant="heading" accessibilityRole="header">
            {ici ? 'Ajouter ce lieu' : nomLieu(lieu)}
          </Text>
          {sous ? <Text tone="muted">{sous}</Text> : null}
        </View>
        <IconButton icon="close" label="Fermer" onPress={onFermer} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.md, gap: spacing.lg }} keyboardShouldPersistTaps="handled">
        {horaires ? (
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Icon name="clock" color={c.textMuted} size={21} />
            <View style={{ flex: 1 }}>
              <Text>{horaires}</Text>
              <Text variant="caption" tone="muted">
                Selon OpenStreetMap, à vérifier
              </Text>
            </View>
          </View>
        ) : null}
        {ici ? null : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {lieu.nom ? <Button title="Avis et photos Google" icon="search" kind="secondary" small onPress={() => openAvis(lieu.nom!, ile(island).nom)} /> : null}
            <Button title="Y aller" icon="pin" kind="secondary" small onPress={() => openMaps(lieu.approx ? { lat: null, lng: null, label: `${nomLieu(lieu)}, ${ile(island).nom}, Polynésie française` } : { lat: lieu.lat, lng: lieu.lng, label: nomLieu(lieu) })} />
            {tel ? <Button title="Appeler" icon="phone" kind="secondary" small onPress={() => openUrl(`tel:${tel.replace(/[^\d+]/g, '')}`)} /> : null}
            {lieu.site ? <Button title="Voir le site" icon="link" kind="secondary" small onPress={() => openUrl(lieu.site!)} /> : null}
          </View>
        )}
        {ici ? null : (
          <Text variant="caption" tone="muted">
            {[lieu.approx ? 'Position approximative : cherche-le par son nom avant de partir.' : null, lieu.incertain ? 'Peu d’informations récentes : vérifie qu’il existe toujours.' : null, `Fiche : ${sourceLieu(lieu)}.`].filter(Boolean).join(' ')}
          </Text>
        )}
        {garde ? null : (
          <>
            {lieu.nom ? null : <TextField label="Nom" value={nom} onChangeText={(v) => { setNom(v); setManque(false); }} placeholder="Pension, plage, spot de snorkeling…" error={manque ? 'Donne-lui un nom.' : null} />}
            <Chips label="Ranger dans" value={type} onChange={(t) => t && setType(t)} options={RANGER.map((t) => ({ value: t, label: TYPE_LABEL[t] }))} />
          </>
        )}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.lg }}>
        {garde ? (
          <Button title={garde.starts_at ? 'Dans votre itinéraire, ouvrir' : 'Dans vos idées, ouvrir'} icon="heart" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/element/[id]', params: { id: garde.id } })} />
        ) : (
          <>
            <Button title="Garder l’idée" style={{ flex: 1, paddingHorizontal: spacing.md }} loading={busy === 'idee'} disabled={!!busy} onPress={() => enregistrer('idee')} />
            <Button title="Choisir le jour" kind="accent" style={{ flex: 1, paddingHorizontal: spacing.md }} loading={busy === 'jour'} disabled={!!busy} onPress={() => enregistrer('jour')} />
          </>
        )}
      </View>
    </View>
  );
}
