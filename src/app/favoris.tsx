import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { showError } from '@/components/PhotoStrip';
import { Check, LinkText, Panel, Section, Tag } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Couture } from '@/components/ui/Couture';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { useData } from '@/data/DataProvider';
import { useTrip } from '@/data/TripProvider';
import { sorteLabel, type Lieu } from '@/domain/explorer';
import { ileDuFavori, lignesFavoris, lireFavoris, placerFavoris } from '@/domain/favoris';
import { lieuxDe } from '@/lib/carteDetail';
import { plural } from '@/lib/dates';
import { pickTakeout } from '@/lib/files';
import { usePeople } from '@/providers/AuthProvider';
import { spacing } from '@/theme/themes';

const ETAPES = [
  'Ouvre Google Takeout, avec le compte Google de tes favoris.',
  'Touche « Tout désélectionner », puis coche « Enregistré » (tes listes) et « Maps (vos adresses) » (tes étoiles).',
  'Lance l’export. Google t’envoie un e-mail avec un fichier ZIP à télécharger, souvent en quelques minutes.',
  'Reviens ici et choisis ce ZIP, sans l’ouvrir.',
];

/** Favoris Google Maps → idées avec mon coup de cœur. Tout est lu sur le téléphone. */
export default function FavorisScreen() {
  const { store } = useData();
  const { trip, items, likes } = useTrip();
  const { me } = usePeople();
  const [lu, setLu] = useState<ReturnType<typeof placerFavoris> | null>(null);
  const [coches, setCoches] = useState<Set<string>>(new Set());
  const [erreur, setErreur] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fini, setFini] = useState<number | null>(null);

  async function choisir() {
    const textes = await pickTakeout();
    if (!textes.length) return;
    const favoris = textes.flatMap((t) => lireFavoris(t) ?? []);
    if (!favoris.length) return setErreur('Aucun favori dans ce fichier. Choisis le ZIP de Google Takeout, ou un des fichiers CSV du dossier « Enregistré ».');
    const parIle: Record<string, Lieu[]> = {};
    for (const id of new Set(favoris.map(ileDuFavori))) if (id) parIle[id] = await lieuxDe(id).catch(() => []);
    const p = placerFavoris(favoris, (id) => parIle[id] ?? [], items, likes, { tripId: trip.id, me });
    setErreur(null);
    setLu(p);
    setCoches(new Set(p.places.filter((x) => !x.aime).map((x) => x.itemId)));
  }
  const lancer = () => {
    setBusy(true);
    choisir()
      .catch(showError)
      .finally(() => setBusy(false));
  };

  if (fini !== null)
    return (
      <SubScreen title="Favoris importés" modal>
        <EmptyState title={plural(fini, 'coup de cœur ajouté', 'coups de cœur ajoutés')} message="Si l’autre importe aussi ses favoris, les lieux en commun deviennent vos doubles cœurs." motif="hibiscus" action={<Button title="Voir les idées" onPress={() => router.dismissTo('/idees')} />} />
      </SubScreen>
    );

  if (!lu)
    return (
      <SubScreen title="Favoris Google Maps" modal footer={<Button title="Choisir le fichier" icon="file" loading={busy} onPress={lancer} />}>
        <Text>Google te laisse exporter tes propres favoris, gratuitement. Le fichier est lu sur ton téléphone, et seuls les lieux de Polynésie que tu coches sont enregistrés.</Text>
        <View style={{ gap: spacing.md }}>
          {ETAPES.map((e, i) => (
            <View key={e} style={{ flexDirection: 'row', gap: spacing.md }}>
              <Text variant="label">{i + 1}.</Text>
              <Text style={{ flex: 1 }}>{e}</Text>
            </View>
          ))}
        </View>
        <LinkText title="Ouvrir Google Takeout" url="https://takeout.google.com/" />
        {erreur ? (
          <Panel>
            <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
              {erreur}
            </Text>
          </Panel>
        ) : null}
      </SubScreen>
    );

  const choisis = lu.places.filter((p) => coches.has(p.itemId) && !p.aime);
  const iles = [...new Set(lu.places.map((p) => p.ile))];
  const basculer = (id: string) =>
    setCoches((avant) => {
      const s = new Set(avant);
      if (!s.delete(id)) s.add(id);
      return s;
    });

  return (
    <SubScreen
      title="Tes favoris en Polynésie"
      modal
      footer={
        <>
          <Button
            title={choisis.length ? `Ajouter ${plural(choisis.length, 'coup de cœur', 'coups de cœur')}` : 'Rien à ajouter'}
            disabled={!choisis.length || busy}
            onPress={async () => {
              setBusy(true);
              try {
                await store.saveAll(lignesFavoris(choisis, { tripId: trip.id, me }));
                setFini(choisis.length);
              } catch (e) {
                showError(e);
              } finally {
                setBusy(false);
              }
            }}
          />
          <Button title="Choisir un autre fichier" kind="ghost" small onPress={() => setLu(null)} />
        </>
      }>
      <Text tone="muted">
        {[
          lu.places.length ? null : 'Aucun de tes favoris n’est sur une île de Tere.',
          lu.ailleurs ? `${plural(lu.ailleurs, 'favori')} hors de Polynésie, laissé${lu.ailleurs > 1 ? 's' : ''} de côté.` : null,
          lu.sansPosition.length ? `Impossible à situer : ${lu.sansPosition.slice(0, 8).join(', ')}${lu.sansPosition.length > 8 ? '…' : ''}.` : null,
        ]
          .filter(Boolean)
          .join(' ') || 'Décoche ceux que tu ne veux pas.'}
      </Text>
      {iles.map((id) => (
        <Section key={id} title={ile(id).nom}>
          <View>
            {lu.places
              .filter((p) => p.ile === id)
              .map((p, i, l) => (
                <View key={p.itemId}>
                  <Pressable accessibilityRole="checkbox" aria-checked={p.aime || coches.has(p.itemId)} accessibilityLabel={p.favori.nom} disabled={p.aime} onPress={() => basculer(p.itemId)} style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center', minHeight: 60, paddingVertical: spacing.sm }}>
                    <Check on={p.aime || coches.has(p.itemId)} />
                    <View style={{ flex: 1 }}>
                      <Text variant="label">{p.favori.nom}</Text>
                      <Text variant="caption" tone="muted">
                        {p.lieu ? sorteLabel(p.lieu) : p.favori.approx ? 'Sans position exacte, à ouvrir dans Google Maps' : 'Lieu enregistré'}
                      </Text>
                    </View>
                    {p.aime ? <Tag text="Déjà aimé" /> : p.existe ? <Tag text="Déjà dans vos idées" /> : null}
                  </Pressable>
                  {i < l.length - 1 ? <Couture /> : null}
                </View>
              ))}
          </View>
        </Section>
      ))}
    </SubScreen>
  );
}
