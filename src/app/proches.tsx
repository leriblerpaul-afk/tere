import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Share, View } from 'react-native';

import { showError } from '@/components/PhotoStrip';
import { openUrl, Panel, Row, Section, SwitchRow } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { useData } from '@/data/DataProvider';
import { bloquer, couperLien, montrerProgramme, nouveauLien, publier } from '@/data/proches';
import { useProches } from '@/data/useProches';
import { useTrip } from '@/data/TripProvider';
import { joursRacontes } from '@/domain/souvenirs';
import { lienProches } from '@/domain/suivre';
import { Alert } from '@/lib/alert';
import { longDate, plural, shortDate } from '@/lib/dates';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

const ORIGINE = Platform.OS === 'web' ? window.location.origin : 'https://tere-app.pages.dev';

/** Tout ce que voient les proches se règle ici : le lien, les journées, les personnes. */
export default function ProchesScreen() {
  const c = useColors();
  const { store } = useData();
  const { trip, journal, files, published } = useTrip();
  const { data, erreur, relire } = useProches();
  const [travail, setTravail] = useState(false);
  const [copie, setCopie] = useState(false);
  const jours = joursRacontes(journal, files.filter((f) => !f.private), true).reverse();
  const montre = new Set(published.map((p) => p.day));
  const lien = data?.token ? lienProches(ORIGINE, data.token) : null;
  const nom = new Map(data?.proches.map((p) => [p.id, p.name]));
  const derniers = (data?.commentaires ?? []).filter((r) => r.follower_id).slice(0, 5);

  const agir = async (f: () => Promise<unknown>) => {
    setTravail(true);
    try {
      await f();
      await relire();
    } catch (e) {
      showError(e);
    } finally {
      setTravail(false);
    }
  };
  const copier = async (url: string) => {
    await Clipboard.setStringAsync(url);
    setCopie(true);
    setTimeout(() => setCopie(false), 4000);
  };
  // Sans feuille de partage (ordinateur), on copie.
  const envoyer = (url: string) => Share.share({ message: `Suis notre voyage en Polynésie : ${url}` }).catch((e: Error) => (e?.name === 'AbortError' ? undefined : copier(url).catch(showError)));

  return (
    <SubScreen title="Nos proches">
      <View style={{ gap: spacing.sm }}>
        <Text>Vos proches suivent le voyage avec un lien, sans compte. Envoyez-le une seule fois : chaque journée que vous montrez s’y ajoute toute seule.</Text>
        <Text tone="muted">Ils voient les journées que vous montrez, avec photos, vocaux et mots, et votre itinéraire prévu. Jamais vos adresses, prix, réservations, notes, idées ni documents.</Text>
      </View>

      <Section title="Le lien">
        {erreur ? (
          <Panel>
            <Text>Le lien se règle avec du réseau.</Text>
            <Button title="Réessayer" kind="secondary" small style={{ alignSelf: 'flex-start', backgroundColor: c.surface }} onPress={() => void relire()} />
          </Panel>
        ) : !data ? (
          <ActivityIndicator color={c.primary} accessibilityLabel="Lecture du lien" />
        ) : lien ? (
          <>
            <Button title="Envoyer le lien" icon="share" onPress={() => void envoyer(lien)} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <Button title={copie ? 'Copié' : 'Copier'} icon={copie ? 'check' : 'copy'} kind="secondary" small onPress={() => void copier(lien).catch(showError)} />
              <Button title="Voir comme eux" icon="link" kind="secondary" small onPress={() => openUrl(lien)} />
            </View>
            <Text variant="caption" tone="muted">
              Toute personne qui a le lien peut regarder. S’il circule trop, change-le : l’ancien s’arrête aussitôt.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <Button
                title="Changer le lien"
                kind="ghost"
                small
                disabled={travail}
                onPress={() =>
                  Alert.alert('Changer le lien ?', 'L’ancien ne marchera plus pour personne. Il faudra envoyer le nouveau.', [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Changer', onPress: () => void agir(nouveauLien) },
                  ])
                }
              />
              <Button
                title="Couper le lien"
                kind="ghost"
                small
                disabled={travail}
                onPress={() =>
                  Alert.alert('Couper le lien ?', 'Plus personne ne pourra suivre le voyage. Vos journées et leurs commentaires restent ici.', [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Couper', style: 'destructive', onPress: () => void agir(() => couperLien(data.token!)) },
                  ])
                }
              />
            </View>
          </>
        ) : (
          <Button title="Créer le lien" icon="link" loading={travail} onPress={() => void agir(nouveauLien)} />
        )}
      </Section>

      {data?.token ? (
        <Section title="L’itinéraire prévu">
          {data.aJour ? null : <Text tone="muted">Pour que vos photos et vocaux arrivent chez vos proches, il reste à relancer tere.sql dans Supabase.</Text>}
          {data.programme === null ? null : (
            <SwitchRow
              title="Montrer tout l’itinéraire"
              subtitle={data.programme ? 'Îles, dates, hébergements, activités et trajets, par leur nom.' : 'Vos proches ne voient que les îles déjà atteintes.'}
              value={data.programme}
              last
              onChange={(v) => void agir(() => montrerProgramme(data.token!, v))}
            />
          )}
        </Section>
      ) : null}

      <Section title="Journées montrées">
        {jours.length ? (
          <View>
            {jours.map((j, i) => (
              <SwitchRow
                key={j.day}
                title={longDate(j.day).replace(/^./, (x) => x.toUpperCase())}
                subtitle={[j.photos.length ? plural(j.photos.length, 'photo') : null, j.vocaux.length ? plural(j.vocaux.length, 'vocal', 'vocaux') : null, j.text ? 'vos mots' : null].filter(Boolean).join(', ')}
                value={montre.has(j.day)}
                last={i === jours.length - 1}
                onChange={(v) => publier(store, trip.id, j.day, v).catch(showError)}
              />
            ))}
          </View>
        ) : (
          <Text tone="muted">Vos journées racontées apparaîtront ici. Vous choisirez lesquelles montrer, une par une.</Text>
        )}
      </Section>

      {derniers.length ? (
        <Section title="Derniers commentaires">
          <View>
            {derniers.map((r, i) => (
              <Row key={r.id} title={r.text} subtitle={`${nom.get(r.follower_id!) ?? 'Un proche'}, sur le ${shortDate(r.day)}`} last={i === derniers.length - 1} onPress={() => router.push({ pathname: '/jour/[day]', params: { day: r.day } })} />
            ))}
          </View>
        </Section>
      ) : null}

      {data?.proches.length ? (
        <Section title="Ceux qui ont donné leur prénom">
          <View>
            {data.proches.map((p, i) => (
              <SwitchRow
                key={p.id}
                title={p.name}
                subtitle={p.blocked ? 'Ses commentaires sont masqués' : 'Peut aimer et commenter'}
                value={!p.blocked}
                last={i === data.proches.length - 1}
                onChange={(v) => void agir(() => bloquer(p.id, !v))}
              />
            ))}
          </View>
        </Section>
      ) : null}
    </SubScreen>
  );
}
