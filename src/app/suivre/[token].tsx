import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, AppState, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Carte } from '@/components/carte/Carte';
import { Bandeau } from '@/components/itineraire/Bandeau';
import { Installer } from '@/components/suivre/Installer';
import { JourProche } from '@/components/suivre/JourProche';
import { ProgrammeProche } from '@/components/suivre/ProgrammeProche';
import { SansLien } from '@/components/suivre/SansLien';
import { Tissu } from '@/components/Tissu';
import { Button } from '@/components/ui/Button';
import { Couture } from '@/components/ui/Couture';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { filGarde, lireFil, reconnaitre } from '@/data/suivre';
import { etapeEnCours, journeesParEtape, nomsDe, pourLaCarte, type FilProches } from '@/domain/suivre';
import { plural } from '@/lib/dates';
import { oublierPhotos } from '@/lib/photoProche';
import { localAt, TAHITI } from '@/lib/tz';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

export default function SuivreScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <Suivre key={token} token={token} />;
}

/** Le voyage vu par les proches. Tout ce qui s'affiche vient de `tere_follow_feed`. */
function Suivre({ token }: { token: string }) {
  const { theme, setChoice } = useTheme();
  const c = theme.colors;
  const now = useNow();
  const insets = useSafeAreaInsets();
  const [fil, setFil] = useState<FilProches | null>(() => filGarde(token));
  const [etat, setEtat] = useState<'lecture' | 'ok' | 'coupé' | 'hors ligne'>('lecture');
  const [mode, setMode] = useState<'fil' | 'programme' | 'carte'>('fil');
  const [cible, setCible] = useState<string | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const relire = useCallback(async () => {
    try {
      const lu = await lireFil(token);
      setFil(lu);
      setEtat(lu ? 'ok' : 'coupé');
      if (lu) void oublierPhotos(lu.days.flatMap((d) => [...d.photos, ...(d.audio ?? [])].map((p) => p.path)));
    } catch {
      setEtat('hors ligne');
    }
  }, [token]);
  useEffect(() => {
    reconnaitre(token);
    // relire() ne met l'état à jour qu'après la réponse du serveur, pas de rendu en cascade.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void relire();
    const minuteur = setInterval(() => AppState.currentState === 'active' && void relire(), 120_000);
    const retour = AppState.addEventListener('change', (s) => s === 'active' && void relire());
    return () => {
      clearInterval(minuteur);
      retour.remove();
    };
  }, [relire, token]);

  // La carte montre toutes les îles prévues, ou seulement celles déjà atteintes si l'itinéraire est caché.
  const etapes = useMemo(() => pourLaCarte(fil?.program?.stages ?? fil?.stages ?? []), [fil]);
  if (etat === 'coupé') return <SansLien />;
  if (!fil)
    return (
      <View style={{ flex: 1, backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.lg }}>
        {etat === 'lecture' ? (
          <ActivityIndicator color={c.primary} accessibilityLabel="Chargement du voyage" />
        ) : (
          <EmptyState title="Pas de réseau" message="Le voyage s’affichera dès que tu auras de la connexion." motif="hibiscus" action={<Button title="Réessayer" onPress={() => void relire()} />} />
        )}
      </View>
    );

  const changer = (m: typeof mode) => {
    setCible(null);
    setMode(m);
  };
  const bascule = <Segmented label="Affichage" value={mode} onChange={changer} options={[{ value: 'fil', label: 'Fil' }, ...(fil.program ? [{ value: 'programme' as const, label: 'Prévu' }] : []), { value: 'carte', label: 'Carte' }]} />;
  if (mode === 'carte')
    return (
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <View style={{ paddingTop: insets.top + spacing.sm, paddingBottom: spacing.sm, paddingHorizontal: spacing.lg }}>{bascule}</View>
        <Carte
          stages={etapes}
          items={[]}
          onEtape={(s) => {
            setCible(s.id);
            setMode(fil.program && !journeesParEtape(fil).some((j) => j.etape?.id === s.id) ? 'programme' : 'fil');
          }}
        />
      </View>
    );

  const ici = etapeEnCours(fil.stages);
  const photos = fil.days.reduce((n, d) => n + d.photos.length, 0);
  return (
    <ScrollView ref={scroll} style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxl * 2 }} keyboardShouldPersistTaps="handled">
      <Bandeau
        now={now}
        tz={ici ? ile(ici.island).tz : TAHITI}
        lagoon={(ink) => (
          <Text variant="label" style={{ color: ink }}>
            {fil.days.length ? [plural(fil.days.length, 'journée racontée', 'journées racontées'), photos ? plural(photos, 'photo') : null].filter(Boolean).join(', ') : 'Leurs premières photos arriveront ici.'}
          </Text>
        )}>
        {(ink) => (
          <>
            <Text variant="title" accessibilityRole="header" style={{ color: ink }}>
              {nomsDe(fil.names)}
            </Text>
            <Text style={{ color: ink }}>{ici ? `En ce moment, ${ici.name}` : 'Leur voyage en Polynésie'}</Text>
            {etat === 'hors ligne' ? (
              <Text variant="caption" style={{ color: ink }}>
                Hors ligne, dernières nouvelles reçues
              </Text>
            ) : null}
          </>
        )}
      </Bandeau>
      <View style={{ padding: spacing.lg, gap: spacing.xl, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        {bascule}
        <Installer />
        {mode === 'programme' && fil.program ? <ProgrammeProche programme={fil.program} today={localAt(TAHITI, now).slice(0, 10)} cible={cible} /> : null}
        {mode === 'programme' || fil.days.length ? null : <EmptyState title="Bientôt des nouvelles" message="Dès qu’une journée sera racontée, elle apparaîtra ici avec ses photos." motif="tiare" />}
        {(mode === 'programme' ? [] : journeesParEtape(fil)).map(({ jour, etape, nouvelle }, n) => (
            <View
              key={jour.day}
              style={{ gap: spacing.lg }}
              onLayout={(e) => {
                if (cible && nouvelle && etape?.id === cible) {
                  scroll.current?.scrollTo({ y: e.nativeEvent.layout.y + 200, animated: true });
                  setCible(null);
                }
              }}>
              {nouvelle && etape ? (
                <Tissu island={etape.island} minHeight={92} motif={150}>
                  <Text variant="title" style={{ color: ile(etape.island).encre }}>
                    {etape.name}
                  </Text>
                </Tissu>
              ) : n ? (
                <Couture />
              ) : null}
              <JourProche jour={jour} moi={fil.me} token={token} relire={relire} />
            </View>
          ))}
        <Button title={theme.dark ? 'Passer en clair' : 'Passer en sombre'} kind="ghost" small style={{ alignSelf: 'center' }} onPress={() => setChoice(theme.dark ? 'lagon' : 'nuit')} />
      </View>
    </ScrollView>
  );
}
