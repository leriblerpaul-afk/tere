import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { showError } from '@/components/PhotoStrip';
import { Panel } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { aimer, commenter, retirer, sePresenter } from '@/data/suivre';
import type { FilProches, JourPublie } from '@/domain/suivre';
import { longDate, plural } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

import { Commentaires } from './Commentaires';
import { PhotoProche } from './PhotoProche';
import { VocalProche } from './VocalProche';
import { Visionneuse } from './Visionneuse';

/** Une journée vue par un proche : photos, vocaux, mots, j'aime et commentaires. */
export function JourProche({ jour, moi, token, relire }: { jour: JourPublie; moi: FilProches['me']; token: string; relire: () => Promise<void> }) {
  const c = useColors();
  const [grand, setGrand] = useState<number | null>(null);
  /** Ce que la personne voulait faire quand on lui a demandé son prénom. */
  const [ouvert, setOuvert] = useState<'aimer' | 'commenter' | null>(null);
  const [prenom, setPrenom] = useState('');
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const { photos, audio = [] } = jour;
  const suite = photos.slice(1, 4);
  const date = longDate(jour.day);

  const faire = async (action: () => Promise<unknown>) => {
    if (envoi) return;
    setEnvoi(true);
    try {
      await action();
      await relire();
    } catch {
      showError('Vérifie ta connexion, puis réessaie.');
    } finally {
      setEnvoi(false);
    }
  };
  const envoyer = () =>
    faire(async () => {
      if (!moi) await sePresenter(token, prenom.trim());
      if (ouvert === 'aimer') await aimer(token, jour.day, true);
      else await commenter(token, jour.day, texte.trim());
      setTexte('');
      setOuvert(null);
    });
  const pret = (moi || prenom.trim()) && (ouvert === 'aimer' || texte.trim());

  return (
    <View style={{ gap: spacing.md }}>
      <Text variant="heading" accessibilityRole="header">
        {date.replace(/^./, (x) => x.toUpperCase())}
      </Text>
      {photos.length ? (
        <View style={{ gap: spacing.xs }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Photo 1 sur ${photos.length}, ${date}, agrandir`} onPress={() => setGrand(0)}>
            <PhotoProche path={photos[0].path} credit={photos[0].credit} style={{ width: '100%', aspectRatio: (photos[0].w ?? 4) >= (photos[0].h ?? 3) ? 4 / 3 : 1, borderRadius: radius.lg }} />
          </Pressable>
          {suite.length ? (
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              {suite.map((p, n) => (
                <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Photo ${n + 2} sur ${photos.length}, ${date}, agrandir`} onPress={() => setGrand(n + 1)} style={{ flex: 1 }}>
                  <PhotoProche path={p.path} credit={p.credit} style={{ height: 104, borderRadius: radius.md }} />
                  {n === 2 && photos.length > 4 ? (
                    <View style={{ position: 'absolute', right: 6, bottom: 6, borderRadius: radius.pill, backgroundColor: '#06121FCC', paddingHorizontal: 10, paddingVertical: 2 }}>
                      <Text variant="label" style={{ color: '#FBF6EC' }}>
                        +{photos.length - 4}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      {jour.words.map((w) => (
        <View key={w.name + w.text.slice(0, 20)}>
          <Text variant="label" tone="primary">
            {w.name}
          </Text>
          <Text selectable>{w.text}</Text>
        </View>
      ))}
      {audio.length ? (
        <View>
          {audio.map((v, n) => (
            <VocalProche key={v.id} vocal={v} last={n === audio.length - 1} />
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Pressable
          accessibilityRole="switch"
          aria-checked={jour.liked}
          accessibilityLabel={`J’aime le ${date}, ${plural(jour.likes, 'cœur')}`}
          disabled={envoi || moi?.blocked}
          onPress={() => {
            tick();
            if (moi) void faire(() => aimer(token, jour.day, !jour.liked));
            else setOuvert('aimer');
          }}
          style={{ minHeight: 44, minWidth: 64, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: c.surfaceAlt, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm }}>
          <Icon name={jour.liked ? 'heart' : 'heart-outline'} color={c.accent} size={22} />
          {jour.likes ? <Text variant="label">{jour.likes}</Text> : null}
        </Pressable>
        {moi?.blocked ? null : <Button title="Commenter" icon="speech" kind="secondary" small onPress={() => setOuvert(ouvert === 'commenter' ? null : 'commenter')} />}
      </View>
      {ouvert ? (
        <Panel>
          {moi ? null : <TextField label="Ton prénom" value={prenom} onChangeText={setPrenom} maxLength={40} autoComplete="given-name" autoFocus style={{ backgroundColor: c.surface }} />}
          {ouvert === 'commenter' ? <TextField label="Ton commentaire" value={texte} onChangeText={setTexte} multiline maxLength={1000} autoFocus={!!moi} style={{ backgroundColor: c.surface, minHeight: 88, textAlignVertical: 'top' }} /> : null}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button title={ouvert === 'aimer' ? 'Envoyer mon cœur' : 'Envoyer'} small loading={envoi} disabled={!pret} onPress={envoyer} />
            <Button title="Annuler" kind="ghost" small onPress={() => setOuvert(null)} />
          </View>
        </Panel>
      ) : null}
      <Commentaires lignes={jour.comments.map((l) => ({ ...l, effacable: l.mine }))} onEffacer={(id) => void faire(() => retirer(token, id))} />
      <Visionneuse photos={photos} index={grand} onIndex={setGrand} />
    </View>
  );
}
