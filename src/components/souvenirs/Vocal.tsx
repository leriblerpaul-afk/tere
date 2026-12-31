import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { useLocalFile } from '@/components/Photo';
import { showError, useFilesOf } from '@/components/PhotoStrip';
import { Panel, Row } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useData } from '@/data/DataProvider';
import { ensureLocal } from '@/data/fileRemote';
import { attachFiles, deleteFile, type TripFile } from '@/data/files';
import { useTrip } from '@/data/TripProvider';
import { estVocal } from '@/domain/souvenirs';
import { Alert } from '@/lib/alert';
import { deleteLocal } from '@/lib/files';
import { DUREE_MAX, ecouter, enregistrer, VOCAL_POSSIBLE, type Lecture, type Prise } from '@/lib/vocal';
import { useColors } from '@/theme/ThemeProvider';

/** Le vocal du soir : une minute au plus, à deux, à réécouter plus tard. Les proches l'entendent si la journée leur est montrée. */
export function Vocaux({ day }: { day: string }) {
  const c = useColors();
  const { store } = useData();
  const { trip } = useTrip();
  const vocaux = useFilesOf('day', day, 'document').filter(estVocal);
  const [debut, setDebut] = useState<number | null>(null);
  const [secondes, setSecondes] = useState(0);
  const [occupe, setOccupe] = useState(false);
  const prise = useRef<Prise | null>(null);

  const finir = async () => {
    const p = prise.current;
    if (!p) return;
    prise.current = null;
    setDebut(null);
    setOccupe(true);
    try {
      const r = await p.finir();
      if (r) await attachFiles(store, [r.fichier], { tripId: trip.id, ownerKind: 'day', ownerId: day, kind: 'document' });
      else throw new Error('Rien n’a été enregistré. Réessaie en parlant un peu plus près.');
    } catch (e) {
      showError(e);
    }
    setOccupe(false);
  };
  const finirRef = useRef(finir);
  useEffect(() => {
    finirRef.current = finir;
  });
  useEffect(() => {
    if (debut === null) return;
    const t = setInterval(() => {
      const s = Math.floor((performance.now() - debut) / 1000);
      setSecondes(s);
      if (s >= DUREE_MAX) void finirRef.current();
    }, 250);
    return () => clearInterval(t);
  }, [debut]);
  // Quitter la page en parlant : le vocal est gardé, le micro s'éteint.
  useEffect(() => () => void (prise.current ? finirRef.current() : null), []);

  const commencer = async () => {
    setOccupe(true);
    try {
      prise.current = await enregistrer();
      setSecondes(0);
      setDebut(performance.now());
    } catch (e) {
      showError(e);
    }
    setOccupe(false);
  };

  return (
    <View style={{ gap: 8 }}>
      {vocaux.length ? (
        <View>
          {vocaux.map((v, n) => (
            <Ecoute key={v.id} vocal={v} last={n === vocaux.length - 1} />
          ))}
        </View>
      ) : null}
      {debut !== null ? (
        <Panel>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="mic" color={c.accent} size={26} />
            <Text variant="heading" tabular accessibilityLiveRegion="none" style={{ flex: 1 }}>
              {`0:${String(Math.min(secondes, 59)).padStart(2, '0')}`}
            </Text>
            <Text variant="caption" tone="muted">
              une minute au plus
            </Text>
          </View>
          <Button title="Terminer" icon="stop" kind="accent" onPress={finir} />
        </Panel>
      ) : VOCAL_POSSIBLE() ? (
        <Button title={vocaux.length ? 'Enregistrer un autre vocal' : 'Enregistrer un vocal'} icon="mic" kind="secondary" loading={occupe} onPress={commencer} />
      ) : null}
      {vocaux.length ? null : (
        <Text variant="caption" tone="muted">
          Racontez la journée à deux, avant de dormir. Vos proches l’entendent seulement si vous leur montrez cette journée.
        </Text>
      )}
    </View>
  );
}

function Ecoute({ vocal, last }: { vocal: TripFile; last: boolean }) {
  const { store } = useData();
  // Téléchargé dès qu'il s'affiche : il se lit au premier toucher, même sans réseau ensuite.
  useLocalFile(vocal);
  const [joue, setJoue] = useState(false);
  const lecture = useRef<Lecture | null>(null);
  useEffect(() => () => lecture.current?.arreter(), []);
  const jouer = async () => {
    if (joue) {
      lecture.current?.arreter();
      setJoue(false);
      return;
    }
    try {
      const uri = await ensureLocal(vocal);
      if (!uri) throw new Error('Ce vocal n’est pas encore sur ce téléphone. Écoute-le une fois avec du réseau.');
      setJoue(true);
      lecture.current = await ecouter(uri, () => setJoue(false));
    } catch (e) {
      setJoue(false);
      showError(e);
    }
  };
  const supprimer = () =>
    Alert.alert('Supprimer ce vocal ?', 'Il disparaîtra de vos deux téléphones.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => void deleteFile(store, vocal).then(() => deleteLocal(vocal.id, vocal.mime)).catch(showError) },
    ]);
  const nom = vocal.name || 'Vocal';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>
        <Row icon={joue ? 'stop' : 'play'} title={nom} subtitle={vocal.failed ? 'L’envoi n’a pas marché' : vocal.pending ? 'En attente de réseau' : joue ? 'Lecture en cours' : 'Toucher pour écouter'} right={<View />} label={`${joue ? 'Arrêter' : 'Écouter'} ${nom}`} onPress={jouer} last={last} />
      </View>
      <IconButton icon="trash" label={`Supprimer ${nom}`} onPress={supprimer} />
    </View>
  );
}
