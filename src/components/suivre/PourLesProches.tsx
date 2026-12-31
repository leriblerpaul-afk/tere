import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { showError } from '@/components/PhotoStrip';
import { Section, SwitchRow } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useData } from '@/data/DataProvider';
import { publier, repondre, supprimerCommentaire } from '@/data/proches';
import { useProches } from '@/data/useProches';
import { useTrip } from '@/data/TripProvider';
import { plural } from '@/lib/dates';
import { useAuth, usePeople } from '@/providers/AuthProvider';
import { spacing } from '@/theme/themes';

import { Commentaires } from './Commentaires';

/** En bas de chaque journée : la montrer aux proches, et lire leurs réactions. */
export function PourLesProches({ day, vide, enRoute = 0 }: { day: string; vide: boolean; /** Photos et vocaux pas encore envoyés. */ enRoute?: number }) {
  const { store } = useData();
  const { trip, published } = useTrip();
  const on = published.some((p) => p.day === day);
  if (vide && !on) return null;
  return (
    <Section title="Nos proches">
      <SwitchRow
        title="Montrer cette journée"
        subtitle={on ? 'Vos proches voient ses photos, ses vocaux et vos mots, et ce que vous y ajouterez.' : 'Pour l’instant, elle reste entre vous deux.'}
        value={on}
        last
        onChange={(v) => publier(store, trip.id, day, v).catch(showError)}
      />
      {on && enRoute ? (
        <Text variant="caption" tone="muted">
          {plural(enRoute, 'fichier')} encore sur ce téléphone. Vos proches {enRoute > 1 ? 'les' : 'le'} verront après l’envoi : garde l’app ouverte avec du réseau.
        </Text>
      ) : null}
      {on ? <Reactions day={day} /> : null}
    </Section>
  );
}

function Reactions({ day }: { day: string }) {
  const { couple } = useAuth();
  const { me, name } = usePeople();
  const { data, erreur, relire } = useProches(day);
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);
  if (erreur) return <Text variant="caption" tone="muted">Leurs réactions s’affichent quand vous avez du réseau.</Text>;
  if (!data) return null;
  if (!data.token)
    return (
      <View style={{ gap: spacing.sm }}>
        <Text>Il reste à leur envoyer le lien.</Text>
        <Button title="Créer le lien" icon="share" kind="secondary" small style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/proches')} />
      </View>
    );
  const qui = new Map(data.proches.filter((p) => !p.blocked).map((p) => [p.id, p.name]));
  const coeurs = data.jaime.map((j) => qui.get(j.follower_id)).filter(Boolean);
  const lignes = [...data.commentaires]
    .reverse()
    .filter((r) => r.user_id || qui.has(r.follower_id!))
    .map((r) => ({ id: r.id, text: r.text, at: r.created_at, owner: !!r.user_id, name: r.user_id ? name(r.user_id) : qui.get(r.follower_id!)!, effacable: true }));
  const agir = async (f: () => Promise<unknown>) => {
    setEnvoi(true);
    try {
      await f();
      await relire();
    } catch (e) {
      showError(e);
    } finally {
      setEnvoi(false);
    }
  };
  return (
    <View style={{ gap: spacing.md }}>
      <Text tone={coeurs.length ? 'default' : 'muted'}>{coeurs.length ? `${plural(coeurs.length, 'cœur')} : ${coeurs.join(', ')}` : 'Pas encore de réaction.'}</Text>
      <Commentaires lignes={lignes} onEffacer={(id) => void agir(() => supprimerCommentaire(id))} />
      <TextField label="Leur répondre" value={texte} onChangeText={setTexte} multiline maxLength={1000} />
      {texte.trim() && couple ? (
        <Button
          title="Envoyer"
          small
          loading={envoi}
          style={{ alignSelf: 'flex-start' }}
          onPress={() =>
            agir(async () => {
              await repondre(couple.id, me, day, texte.trim());
              setTexte('');
            })
          }
        />
      ) : null}
    </View>
  );
}
