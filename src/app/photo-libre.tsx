import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { showError } from '@/components/PhotoStrip';
import { LinkText } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { goBack, SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useData } from '@/data/DataProvider';
import { attachFiles } from '@/data/files';
import type { OwnerKind } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { chercherPhotos, grandeTaille, type PhotoLibre } from '@/lib/commons';
import { storeRemoteImage } from '@/lib/files';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

/** Chercher une photo libre de droits sur Wikimedia Commons, et la garder avec son auteur. */
export default function PhotoLibreScreen() {
  const { genre, id, q } = useLocalSearchParams<{ genre: OwnerKind; id: string; q?: string }>();
  const c = useColors();
  const { store } = useData();
  const { trip } = useTrip();
  const [mots, setMots] = useState(q ?? '');
  const [liste, setListe] = useState<PhotoLibre[] | null>(null);
  const [choix, setChoix] = useState<PhotoLibre | null>(null);
  const [busy, setBusy] = useState(false);

  async function occupe(job: () => Promise<void>) {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      showError(e instanceof TypeError ? new Error('Il faut une connexion pour chercher une photo.') : e);
    }
    setBusy(false);
  }
  const chercher = () =>
    occupe(async () => {
      setChoix(null);
      setListe(await chercherPhotos(mots.trim()));
    });
  const garder = (p: PhotoLibre) =>
    occupe(async () => {
      const g = await grandeTaille(p.titre);
      const f = await storeRemoteImage(g.url, g.width, g.height, p.legende);
      await attachFiles(store, [f], { tripId: trip.id, ownerKind: genre, ownerId: id, kind: 'photo', credit: p.credit });
      goBack();
    });

  return (
    <SubScreen
      title="Trouver une photo"
      modal
      footer={choix ? <Button title="Utiliser cette photo" icon="check" loading={busy} onPress={() => garder(choix)} /> : null}>
      <View style={{ gap: spacing.sm }}>
        <TextField label="Chercher" value={mots} onChangeText={setMots} returnKeyType="search" onSubmitEditing={() => mots.trim() && chercher()} hint="Des photos libres de Wikimedia Commons. Le nom de l’auteur reste affiché." />
        <Button title="Chercher" icon="search" kind={liste ? 'secondary' : 'primary'} disabled={!mots.trim()} loading={busy && !choix} onPress={chercher} />
      </View>
      {choix ? (
        <View style={{ gap: spacing.xs }}>
          <Image source={{ uri: choix.vignette }} style={{ width: '100%', aspectRatio: choix.width && choix.height ? choix.width / choix.height : 1.5, maxHeight: 380, borderRadius: radius.md, backgroundColor: c.surfaceAlt }} contentFit="contain" accessibilityLabel={choix.legende} alt={choix.legende} />
          <Text variant="label">{choix.legende}</Text>
          <Text variant="caption" tone="muted">
            {choix.credit.auteur}, {choix.credit.licence}
          </Text>
          <LinkText title="Voir la page de la photo" url={choix.credit.url} />
        </View>
      ) : null}
      {liste?.length === 0 ? <Text tone="muted">Rien trouvé. Essaie avec moins de mots, ou juste le nom de l’île.</Text> : null}
      {liste?.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {liste.map((p) => (
            <Pressable key={p.titre} accessibilityRole="button" accessibilityLabel={`${p.legende}, par ${p.credit.auteur}`} aria-selected={p === choix} onPress={() => setChoix(p)} style={{ flexBasis: '30%', flexGrow: 1, maxWidth: '50%', height: 108, borderRadius: radius.md, overflow: 'hidden', backgroundColor: c.surfaceAlt, borderWidth: 3, borderColor: p === choix ? c.primary : 'transparent' }}>
              <Image source={{ uri: p.vignette }} style={{ flex: 1 }} contentFit="cover" transition={150} alt="" />
            </Pressable>
          ))}
        </View>
      ) : null}
    </SubScreen>
  );
}
