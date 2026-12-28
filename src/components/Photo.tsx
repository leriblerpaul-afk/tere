import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import type { TripFile } from '@/data/files';
import { ensureLocal } from '@/data/fileRemote';
import { localUri } from '@/lib/files';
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
  return <Image source={{ uri }} style={style as object} contentFit={contain ? 'contain' : 'cover'} transition={150} accessible={!!label} accessibilityLabel={label} alt={label} />;
}
