import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';

import { showError } from '@/components/PhotoStrip';
import { Row } from '@/components/ui/Bits';
import type { VocalPublie } from '@/domain/suivre';
import { chargerPhoto, visible } from '@/lib/photoProche';
import { ecouter, type Lecture } from '@/lib/vocal';

/** Un vocal publié. Chargé à l'approche de l'écran : iPhone ne lit un son que s'il est prêt au moment du toucher. */
export function VocalProche({ vocal, last }: { vocal: VocalPublie; last: boolean }) {
  const cadre = useRef<ComponentRef<typeof View>>(null);
  const lecture = useRef<Lecture | null>(null);
  const [joue, setJoue] = useState(false);
  useEffect(() => visible(cadre.current, () => void chargerPhoto(vocal.path).catch(() => {})), [vocal.path]);
  useEffect(() => () => lecture.current?.arreter(), []);
  const jouer = async () => {
    if (joue) {
      lecture.current?.arreter();
      setJoue(false);
      return;
    }
    let uri: string;
    try {
      uri = await chargerPhoto(vocal.path);
    } catch (e) {
      return showError(`Le vocal n’est pas arrivé (${/^code/.test((e as Error).message) ? (e as Error).message : 'réseau'}). Réessaie dans un instant.`);
    }
    try {
      setJoue(true);
      lecture.current = await ecouter(uri, () => setJoue(false));
    } catch (e) {
      setJoue(false);
      showError(e);
    }
  };
  const nom = vocal.name || 'Vocal';
  return (
    <View ref={cadre}>
      <Row icon={joue ? 'stop' : 'play'} title={nom} subtitle={joue ? 'Lecture en cours' : 'Toucher pour écouter'} right={<View />} label={`${joue ? 'Arrêter' : 'Écouter'} ${nom}`} onPress={() => void jouer()} last={last} />
    </View>
  );
}
