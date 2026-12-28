import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import type { TripFile } from '@/data/files';
import { ensureLocal } from '@/data/fileRemote';
import { localUri } from '@/lib/files';
import { Text } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';

/** Adresse locale d'un fichier, téléchargé une seule fois. Null tant qu'il n'est pas là. */
export function useLocalFile(f: Pick<TripFile, 'id' | 'mime' | 'storage_path'> | null | undefined): string | null {
  const [found, setFound] = useState<{ id: string; uri: string | null } | null>(null);
  const here = f ? localUri(f.id, f.mime) : null;
  const id = f?.id;
  const path = f?.storage_path;
  const mime = f?.mime;
  useEffect(() => {
    if (!id || !path || !mime || here) return;
    let alive = true;
    ensureLocal({ id, mime, storage_path: path }).then((uri) => alive && setFound({ id, uri }));
    return () => {
      alive = false;
    };
  }, [id, path, mime, here]);
  return here ?? (found && found.id === id ? found.uri : null);
}

/** Photo du voyage ; `fallback` (le tissu de l'île) tant qu'elle n'est pas sur ce téléphone. */
export function Photo({ file, style, label, fallback, contain }: { file: TripFile; style?: ViewStyle; label?: string; fallback?: ReactNode; contain?: boolean }) {
  const c = useColors();
  const uri = useLocalFile(file);
  if (!uri) return <View style={[{ backgroundColor: c.surfaceAlt, overflow: 'hidden' }, style]}>{fallback}</View>;
  const image = (s: object) => <Image source={{ uri }} style={s} contentFit={contain ? 'contain' : 'cover'} transition={150} accessible={!!label} accessibilityLabel={label} alt={label} />;
  if (!file.credit || contain) return image(style as object);
  // Photo de Wikimedia Commons : l'auteur et la licence restent visibles.
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      {image({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 })}
      <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ position: 'absolute', right: 0, bottom: 0, maxWidth: '100%', backgroundColor: '#06121FCC', color: '#FBF6EC', fontSize: 12, lineHeight: 17, paddingHorizontal: 6 }}>
        {file.credit.auteur}, {file.credit.licence}
      </Text>
    </View>
  );
}
