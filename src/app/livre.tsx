import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, useWindowDimensions, View } from 'react-native';

import { Motif } from '@/components/Motif';
import { showError } from '@/components/PhotoStrip';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { SITUATIONS } from '@/content/mots';
import { ensureLocal } from '@/data/fileRemote';
import { useTrip } from '@/data/TripProvider';
import { chiffres } from '@/domain/chiffres';
import { composer, photosDuLivre } from '@/domain/livre';
import { joursRacontes } from '@/domain/souvenirs';
import { momentOf } from '@/domain/timeline';
import { plural } from '@/lib/dates';
import { fabriquer, LIVRE_POSSIBLE, mesureur, oublier, partager, type Livre } from '@/lib/livre';
import { useNow } from '@/lib/useNow';
import { usePeople } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

const MERCI = SITUATIONS.flatMap((s) => s.phrases).find((p) => p.reo === 'Māuruuru')!;

type Etat = { quoi: 'photos' | 'pages'; fait: number; total: number } | { quoi: 'pret'; livre: Livre; absentes: number } | { quoi: 'erreur'; message: string };

/** Le livre du voyage : fabriqué sur ce téléphone, feuilleté ici, puis gardé en PDF. */
export default function LivreScreen() {
  const { journal, files } = useTrip();
  if (!LIVRE_POSSIBLE || !joursRacontes(journal, files).length)
    return (
      <SubScreen title="Le livre du voyage">
        <EmptyState
          title="Il attend votre première page"
          message="Vos photos et vos mots de chaque journée deviennent un livre à garder ou à imprimer. Racontez une première journée pour le voir naître."
          motif="tiare"
          action={<Button title="Aller aux souvenirs" icon="photo" onPress={() => router.replace('/souvenirs')} />}
        />
      </SubScreen>
    );
  return <Fabrique />;
}

function Fabrique() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const now = useNow();
  const { trip, stages, items, reves, expenses, journal, files } = useTrip();
  const { ids, name } = usePeople();
  const [etat, setEtat] = useState<Etat>({ quoi: 'photos', fait: 0, total: 0 });
  const [tour, setTour] = useState(0);
  const contenu = useRef({ trip, stages, items, reves, journal, files, prenoms: ids.map(name).sort((a, b) => a.localeCompare(b)), auteur: name, chiffres: chiffres({ trip, stages, items, reves, expenses, journal, files }, momentOf(trip, now).today).liste, mot: MERCI });

  // Le livre est fabriqué une fois à l'ouverture, avec ce qui existe à ce moment-là.
  useEffect(() => {
    let la = true;
    let livre: Livre | null = null;
    void (async () => {
      try {
        const pages = composer(contenu.current, await mesureur());
        const photos = photosDuLivre(pages);
        let absentes = 0;
        for (const [n, f] of photos.entries()) {
          if (!la) return;
          setEtat({ quoi: 'photos', fait: n, total: photos.length });
          if (!(await ensureLocal(f))) absentes++;
        }
        if (!la) return;
        setEtat({ quoi: 'pages', fait: 0, total: pages.length });
        livre = await fabriquer(pages, contenu.current.trip.title, (n) => la && setEtat({ quoi: 'pages', fait: n, total: pages.length }), () => la);
        if (livre && la) setEtat({ quoi: 'pret', livre, absentes });
        else if (livre) oublier(livre);
      } catch (e) {
        if (la) setEtat({ quoi: 'erreur', message: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      la = false;
      if (livre) oublier(livre);
    };
  }, [tour]);

  const i = ile(stages[0]?.island ?? 'tahiti');
  const refaire = () => {
    setEtat({ quoi: 'photos', fait: 0, total: 0 });
    setTour(tour + 1);
  };
  if (etat.quoi === 'erreur')
    return (
      <SubScreen title="Le livre du voyage">
        <EmptyState title="Le livre n’a pas pu être fabriqué" message={etat.message} motif="tiare" action={<Button title="Réessayer" icon="swap" onPress={refaire} />} />
      </SubScreen>
    );
  if (etat.quoi !== 'pret')
    return (
      <SubScreen title="Le livre du voyage">
        <View style={{ alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.xxl }} accessibilityLiveRegion="polite">
          <Motif id={i.motif} fond={i.fond} encre={i.encre} size={180} tissu cousu style={{ borderRadius: radius.lg }} />
          <Text variant="heading" center>
            {etat.quoi === 'photos' ? 'On rassemble vos photos' : 'On met en page'}
          </Text>
          <Text tone="muted" center tabular>
            {etat.total ? `${etat.fait} sur ${etat.total}` : 'Un instant…'}
          </Text>
        </View>
      </SubScreen>
    );

  const { livre, absentes } = etat;
  const w = Math.min(330, width - 2 * spacing.lg - 28);
  const h = Math.round(w * 1.4143);
  return (
    <SubScreen title="Le livre du voyage">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={w + spacing.md} decelerationRate="fast" accessibilityLabel="Pages du livre" style={{ marginHorizontal: -spacing.lg, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
        {livre.apercus.map((uri, n) => (
          <Image key={uri} source={{ uri }} accessibilityLabel={`Page ${n + 1} sur ${livre.apercus.length}`} style={{ width: w, height: h, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border }} />
        ))}
      </ScrollView>
      <Text tone="muted" center>
        {plural(livre.apercus.length, 'page')} au format A4. Fais glisser pour feuilleter.
      </Text>
      {absentes ? (
        <Text tone="danger" center>
          {plural(absentes, 'photo manque', 'photos manquent')} : elles ne sont pas encore sur ce téléphone. Reviens avec du réseau.
        </Text>
      ) : null}
      <Button title="Garder le PDF" icon="download" onPress={() => void partager(livre.pdf, `${trip.title}.pdf`).catch(showError)} />
      <Text variant="caption" tone="muted" center>
        À garder dans Fichiers, à envoyer, ou à faire imprimer. Tout est fabriqué sur ce téléphone, rien n’est envoyé.
      </Text>
    </SubScreen>
  );
}
