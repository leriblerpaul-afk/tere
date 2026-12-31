import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { PhotoPubliee } from '@/domain/suivre';
import { chargerPhoto, souciDe, visible } from '@/lib/photoProche';
import { useColors } from '@/theme/ThemeProvider';

/** Photo publiée, téléchargée seulement quand elle approche de l'écran. */
export function PhotoProche({ photo, style, contain, label }: { photo: PhotoPubliee; style?: ViewStyle; contain?: boolean; label?: string }) {
  const { path, url, credit } = photo;
  const c = useColors();
  const cadre = useRef<ComponentRef<typeof View>>(null);
  const [uri, setUri] = useState<string | null>(null);
  const [souci, setSouci] = useState<string | null>(null);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let ici = true;
    const arreter = visible(cadre.current, () => {
      chargerPhoto(path, url).then(
        (u) => {
          if (!ici) return;
          setUri(u);
          setSouci(null);
        },
        (e: Error) => ici && setSouci(souciDe(e)),
      );
    });
    return () => {
      ici = false;
      arreter();
    };
  }, [path, url, essai]);
  return (
    <View ref={cadre} style={[{ backgroundColor: contain ? 'transparent' : c.border, overflow: 'hidden' }, style]}>
      {uri ? (
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit={contain ? 'contain' : 'cover'} transition={150} accessible={!!label} accessibilityLabel={label} alt={label} />
      ) : souci ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Recharger la photo"
          onPress={() => {
            setSouci(null);
            setEssai(essai + 1);
          }}
          style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', padding: 6 }}>
          <Text variant="caption" center style={{ color: contain ? '#FBF6EC' : '#0E2F33' }}>
            Photo non reçue. {souci}
          </Text>
        </Pressable>
      ) : null}
      {uri && credit ? (
        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ position: 'absolute', right: 0, bottom: 0, maxWidth: '100%', backgroundColor: '#06121FCC', color: '#FBF6EC', fontSize: 12, lineHeight: 17, paddingHorizontal: 6 }}>
          {credit.auteur}, {credit.licence}
        </Text>
      ) : null}
    </View>
  );
}
