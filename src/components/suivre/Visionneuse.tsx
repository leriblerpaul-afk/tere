import { Modal, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import type { PhotoPubliee } from '@/domain/suivre';
import { spacing } from '@/theme/themes';

import { PhotoProche } from './PhotoProche';

/** Photos d'une journée en grand. */
export function Visionneuse({ photos, index, onIndex }: { photos: PhotoPubliee[]; index: number | null; onIndex: (i: number | null) => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const p = index === null ? null : photos[index];
  if (!p || index === null) return null;
  const blanc = '#FBF6EC';
  return (
    <Modal visible animationType="fade" onRequestClose={() => onIndex(null)}>
      <View style={{ flex: 1, backgroundColor: '#06121F', paddingTop: insets.top, paddingBottom: insets.bottom + spacing.sm }}>
        <View style={{ paddingHorizontal: spacing.sm, alignItems: 'flex-start' }}>
          <IconButton icon="close" label="Fermer la photo" color={blanc} onPress={() => onIndex(null)} />
        </View>
        <PhotoProche key={p.id} path={p.path} credit={p.credit} contain label={`Photo ${index + 1} sur ${photos.length}`} style={{ width, height: height - insets.top - insets.bottom - 130 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.sm }}>
          <IconButton icon="chevron-left" label="Photo précédente" color={blanc} disabled={index === 0} onPress={() => onIndex(index - 1)} />
          <Text variant="caption" style={{ color: blanc }}>
            {index + 1} sur {photos.length}
          </Text>
          <IconButton icon="chevron-right" label="Photo suivante" color={blanc} disabled={index >= photos.length - 1} onPress={() => onIndex(index + 1)} />
        </View>
      </View>
    </Modal>
  );
}
