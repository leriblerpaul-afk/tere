import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { View, type ViewStyle } from 'react-native';

import { chargerPhoto, visible } from '@/lib/photoProche';
import { useColors } from '@/theme/ThemeProvider';

/** Photo publiée, téléchargée seulement quand elle approche de l'écran. */
export function PhotoProche({ path, style, contain, label }: { path: string; style?: ViewStyle; contain?: boolean; label?: string }) {
  const c = useColors();
  const cadre = useRef<ComponentRef<typeof View>>(null);
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let ici = true;
    const arreter = visible(cadre.current, () => void chargerPhoto(path).then((u) => ici && setUri(u)));
    return () => {
      ici = false;
      arreter();
    };
  }, [path]);
  return (
    <View ref={cadre} style={[{ backgroundColor: contain ? 'transparent' : c.border, overflow: 'hidden' }, style]}>
      {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit={contain ? 'contain' : 'cover'} transition={150} accessible={!!label} accessibilityLabel={label} alt={label} /> : null}
    </View>
  );
}
