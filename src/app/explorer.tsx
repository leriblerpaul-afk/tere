import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CarteDetail } from '@/components/explorer/CarteDetail';
import { FicheLieu } from '@/components/explorer/FicheLieu';
import type { IconName } from '@/components/Icon';
import { Chips, openUrl, Row } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { goBack } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useTrip } from '@/data/TripProvider';
import { cadreIle, chercherLieux, cuisineLabel, dejaGarde, GENRES, ilesAExplorer, ileDeDepart, nomLieu, sorteLabel, type Genre, type Lieu } from '@/domain/explorer';
import { plural } from '@/lib/dates';
import { lieuxDe } from '@/lib/carteDetail';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

const ICONE: Record<Genre, IconName> = { dormir: 'bed', manger: 'fork', faire: 'mask', achats: 'bag', utile: 'info', services: 'settings', nature: 'map' };

/** Carte précise d'une île, avec ses lieux à garder dans le voyage. */
export default function ExplorerScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const p = useLocalSearchParams<{ ile?: string }>();
  const { stages, items } = useTrip();
  const [island, setIsland] = useState(() => ileDeDepart(p.ile, stages));
  const [charge, setCharge] = useState<{ ile: string; lieux: Lieu[] } | null>(null);
  const [genre, setGenre] = useState<Genre | null>(null);
  const [texte, setTexte] = useState('');
  const [liste, setListe] = useState(false);
  const [choix, setChoix] = useState<Lieu | null>(null);
  const [erreur, setErreur] = useState(false);
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let la = true;
    lieuxDe(island).then((lieux) => la && setCharge({ ile: island, lieux }), () => la && setErreur(true));
    return () => {
      la = false;
    };
  }, [island, essai]);

  const options = useMemo(() => ilesAExplorer(stages).map((i) => ({ value: i.id, label: i.nom })), [stages]);
  const lieux = useMemo(() => (charge?.ile === island ? charge.lieux : []), [charge, island]);
  const montres = useMemo(() => chercherLieux(lieux, texte, genre), [lieux, texte, genre]);
  const gardes = useMemo(() => {
    const [o, s, e, n] = cadreIle(island);
    return items.filter((i) => i.type !== 'transport' && i.lat !== null && i.lng !== null && i.lng > o && i.lng < e && i.lat > s && i.lat < n);
  }, [items, island]);

  const changerIle = (id: string | null) => {
    if (!id || id === island) return;
    setChoix(null);
    setErreur(false);
    setIsland(id);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={{ paddingTop: insets.top + spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginHorizontal: -spacing.sm }}>
          <IconButton icon="chevron-left" label="Retour" onPress={() => goBack()} />
          <Text variant="heading" style={{ flex: 1 }} accessibilityRole="header">
            Explorer
          </Text>
          <Button
            title={liste ? 'Carte' : 'Chercher'}
            icon={liste ? 'map' : 'search'}
            kind="secondary"
            small
            onPress={() => {
              setChoix(null);
              setListe(!liste);
            }}
          />
        </View>
        <Chips label="Île" value={island} onChange={changerIle} options={options} />
        <Chips label="Montrer" allowNone value={genre} onChange={(g) => { setGenre(g); setChoix(null); }} options={GENRES} />
        {liste ? <TextField value={texte} onChangeText={setTexte} accessibilityLabel="Chercher un lieu" placeholder="Nom, pizza, plage, vêtements…" autoCorrect={false} returnKeyType="search" /> : null}
      </View>
      {erreur ? (
        <EmptyState
          title="Carte pas encore sur ce téléphone"
          message="Il faut une connexion la première fois. Ensuite, elle marche sans réseau."
          motif="raie"
          action={<Button title="Réessayer" icon="refresh" onPress={() => { setErreur(false); setEssai((n) => n + 1); }} />}
        />
      ) : (
        <View style={{ flex: 1 }}>
          <CarteDetail key={`${island}${essai}`} ile={island} lieux={montres} tout={!genre && !texte.trim()} gardes={gardes} choix={choix} onLieu={(id) => setChoix(lieux.find((l) => l.id === id) ?? null)} onGarde={(id) => router.push({ pathname: '/element/[id]', params: { id } })} onVide={() => setChoix(null)} onPoser={(lat, lng) => setChoix({ id: 'ici', genre: genre ?? 'faire', sorte: 'ici', lat, lng })} onErreur={() => setErreur(true)} />
          <View style={{ position: 'absolute', left: spacing.sm, bottom: 0, flexDirection: 'row', gap: 4 }}>
            <Credit titre="© OpenStreetMap" url="https://www.openstreetmap.org/copyright" />
            <Credit titre="Overture Maps" url="https://docs.overturemaps.org/attribution/" />
          </View>
          {choix ? <FicheLieu key={`${choix.id}${choix.lat}`} lieu={choix} island={island} garde={dejaGarde(items, choix)} onFermer={() => setChoix(null)} /> : null}
          {liste ? (
            <FlatList
              data={montres}
              keyExtractor={(l) => l.id}
              keyboardShouldPersistTaps="handled"
              style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.background }}
              contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + spacing.xxl, width: '100%', maxWidth: 720, alignSelf: 'center' }}
              initialNumToRender={14}
              ListHeaderComponent={<Text variant="caption" tone="muted">{plural(montres.length, 'lieu', 'lieux')}. Il en manque un ? Appuie longuement sur la carte pour l’ajouter.</Text>}
              renderItem={({ item: l, index }) => (
                <Row
                  icon={ICONE[l.genre]}
                  title={nomLieu(l)}
                  subtitle={[l.nom ? sorteLabel(l) : null, cuisineLabel(l), l.approx ? 'position approximative' : null, dejaGarde(items, l) ? 'déjà gardé' : null].filter(Boolean).join(', ') || null}
                  last={index === montres.length - 1}
                  onPress={() => {
                    setListe(false);
                    setChoix(l);
                  }}
                />
              )}
            />
          ) : null}
        </View>
      )}
    </View>
  );
}

function Credit({ titre, url }: { titre: string; url: string }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${titre}, ouvre le navigateur`} onPress={() => openUrl(url)} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
      <Text variant="caption" style={{ color: c.text, backgroundColor: c.surface, borderRadius: 6, paddingHorizontal: 5, fontSize: 13, lineHeight: 18 }}>
        {titre}
      </Text>
    </Pressable>
  );
}
