import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { showError } from '@/components/PhotoStrip';
import { Chips, openUrl } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ile } from '@/content/iles';
import { useData } from '@/data/DataProvider';
import { attachFiles } from '@/data/files';
import type { Item, ItemType } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { cuisineLabel, horairesLabel, ideeDuLieu, nomLieu, sorteLabel, TYPE_DU_GENRE, type Lieu } from '@/domain/explorer';
import { TYPE_LABEL } from '@/domain/items';
import { chercherPhotos, grandeTaille, photosAutour, type PhotoLibre } from '@/lib/commons';
import { storeRemoteImage } from '@/lib/files';
import { plural } from '@/lib/dates';
import { newId } from '@/lib/id';
import { openAvis, openMaps } from '@/lib/maps';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

const RANGER: ItemType[] = ['hebergement', 'repas', 'activite', 'note'];

/** Photos libres prises autour du lieu, sinon celles qui portent son nom. */
async function photosDuLieu(l: Lieu, island: string): Promise<PhotoLibre[]> {
  const autour = await photosAutour(l.lat, l.lng);
  if (autour.length >= 3 || !l.nom) return autour;
  const nommees = await chercherPhotos(`${l.nom} ${ile(island).nom}`);
  return [...autour, ...nommees.filter((p) => !autour.some((a) => a.titre === p.titre))];
}

/** Fiche d'un lieu touché sur la carte : ce qu'on en sait, ses photos, et où le ranger. */
export function FicheLieu({ lieu, island, garde, onFermer }: { lieu: Lieu; island: string; garde: Item | undefined; onFermer: () => void }) {
  const c = useColors();
  const { store } = useData();
  const { trip } = useTrip();
  const ici = lieu.id === 'ici';
  const [type, setType] = useState<ItemType>(TYPE_DU_GENRE[lieu.genre]);
  const [nom, setNom] = useState(ici ? '' : nomLieu(lieu));
  const [manque, setManque] = useState(false);
  const [photos, setPhotos] = useState<PhotoLibre[]>([]);
  const [prises, setPrises] = useState<string[]>([]);
  const [busy, setBusy] = useState<'idee' | 'jour' | null>(null);

  useEffect(() => {
    if (ici) return;
    let la = true;
    // Sans réseau ou sans réponse, la fiche marche quand même, sans photos.
    photosDuLieu(lieu, island).then((p) => la && setPhotos(p.slice(0, 18)), () => {});
    return () => {
      la = false;
    };
  }, [lieu, island, ici]);

  async function enregistrer(ensuite: 'idee' | 'jour') {
    if (!nom.trim()) return setManque(true);
    setBusy(ensuite);
    const id = newId();
    await store.save('tere_items', [{ ...ideeDuLieu(lieu, island, type, nom), id, trip_id: trip.id }]);
    try {
      for (const titre of prises) {
        const p = photos.find((x) => x.titre === titre)!;
        const g = await grandeTaille(titre);
        const f = await storeRemoteImage(g.url, g.width, g.height, p.legende);
        await attachFiles(store, [f], { tripId: trip.id, ownerKind: 'item', ownerId: id, kind: 'photo', credit: p.credit });
      }
    } catch (e) {
      showError(e instanceof TypeError ? new Error('Le lieu est enregistré, mais pas toutes ses photos : il faut une connexion.') : e);
    }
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
        {photos.length ? (
          <View style={{ gap: spacing.xs }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Photos autour de ce lieu" style={{ marginHorizontal: -spacing.lg, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}>
              {photos.map((p) => {
                const on = prises.includes(p.titre);
                return (
                  <Pressable
                    key={p.titre}
                    accessibilityRole="checkbox"
                    aria-checked={on}
                    disabled={!!garde}
                    accessibilityLabel={`${p.legende}, par ${p.credit.auteur}`}
                    onPress={() => setPrises((l) => (on ? l.filter((x) => x !== p.titre) : [...l, p.titre]))}
                    style={{ width: 132, height: 100, borderRadius: radius.md, overflow: 'hidden', backgroundColor: c.surfaceAlt, borderWidth: 3, borderColor: on ? c.primary : c.surfaceAlt }}>
                    <Image source={{ uri: p.vignette }} style={{ flex: 1 }} contentFit="cover" transition={150} alt="" />
                    {on ? (
                      <View style={{ position: 'absolute', right: 5, top: 5, width: 26, height: 26, borderRadius: 13, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="check" size={17} color={c.onPrimary} strokeWidth={3} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
            <Text variant="caption" tone="muted">
              {garde ? 'Photos libres prises autour, Wikimedia Commons.' : prises.length ? `${plural(prises.length, 'photo')} à garder avec le lieu.` : 'Touche celles que tu veux garder. Photos libres prises autour, Wikimedia Commons.'}
            </Text>
          </View>
        ) : null}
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
            <Button title="Y aller" icon="pin" kind="secondary" small onPress={() => openMaps({ lat: lieu.lat, lng: lieu.lng, label: nomLieu(lieu) })} />
            {tel ? <Button title="Appeler" icon="phone" kind="secondary" small onPress={() => openUrl(`tel:${tel.replace(/[^\d+]/g, '')}`)} /> : null}
            {lieu.site ? <Button title="Voir le site" icon="link" kind="secondary" small onPress={() => openUrl(lieu.site!)} /> : null}
          </View>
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
