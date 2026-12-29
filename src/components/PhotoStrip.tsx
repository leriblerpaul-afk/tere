import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/data/DataProvider';
import { attachFiles, deleteFile, type LocalFile, type TripFile } from '@/data/files';
import type { OwnerKind } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { Alert } from '@/lib/alert';
import { deleteLocal, localUri, pickImages } from '@/lib/files';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

import { Photo } from './Photo';
import { openUrl } from './ui/Bits';
import { Button, IconButton } from './ui/Button';
import { Text } from './ui/Text';

export function useFilesOf(kind: OwnerKind, id: string | null | undefined, what: 'photo' | 'document' = 'photo'): TripFile[] {
  const { files } = useTrip();
  return id ? files.filter((f) => f.owner_kind === kind && f.owner_id === id && f.kind === what) : [];
}

export const showError = (e: unknown) => Alert.alert('Ça n’a pas marché', e instanceof Error ? e.message : String(e));

/** Deux boutons : galerie et appareil photo. `court` : côte à côte, sur un panneau. */
export function AddPhotoButtons({ onPicked, small = true, court }: { onPicked: (f: LocalFile[]) => void | Promise<void>; small?: boolean; court?: boolean }) {
  const c = useColors();
  const [busy, setBusy] = useState<'library' | 'camera' | null>(null);
  const pick = async (source: 'library' | 'camera') => {
    setBusy(source);
    try {
      const list = await pickImages(source);
      if (list.length) await onPicked(list);
    } catch (e) {
      showError(e);
    } finally {
      setBusy(null);
    }
  };
  if (court) {
    const style = { flex: 1, backgroundColor: c.surface };
    return (
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button title="Photo" accessibilityLabel="Prendre une photo" icon="camera" kind="secondary" small style={style} loading={busy === 'camera'} onPress={() => pick('camera')} />
        <Button title="Album" accessibilityLabel="Ajouter des photos" icon="photo" kind="secondary" small style={style} loading={busy === 'library'} onPress={() => pick('library')} />
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      <Button title="Ajouter des photos" icon="photo" kind="secondary" small={small} loading={busy === 'library'} onPress={() => pick('library')} />
      <Button title="Prendre une photo" icon="camera" kind="secondary" small={small} loading={busy === 'camera'} onPress={() => pick('camera')} />
    </View>
  );
}

/** Photos rattachées à un élément, une étape ou une journée. */
export function PhotoStrip({ kind, id, photos, empty, chercher }: { kind: OwnerKind; id: string; photos: TripFile[]; empty?: boolean; /** Mots proposés pour « Trouver une photo ». */ chercher?: string }) {
  const { store } = useData();
  const { trip } = useTrip();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View style={{ gap: spacing.sm }}>
      {photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.lg, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}>
          {photos.map((p, i) => (
            <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1} sur ${photos.length}, agrandir`} onPress={() => setOpen(i)}>
              <Photo file={p} style={{ width: 132, height: 132, borderRadius: radius.md }} />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {empty === false ? null : <AddPhotoButtons onPicked={(f) => attachFiles(store, f, { tripId: trip.id, ownerKind: kind, ownerId: id, kind: 'photo' })} />}
      {chercher ? <Button title="Trouver une photo" icon="search" kind="secondary" small style={{ alignSelf: 'flex-start' }} onPress={() => router.push({ pathname: '/photo-libre', params: { genre: kind, id, q: chercher } })} /> : null}
      <PhotoViewer photos={photos} index={open} onIndex={setOpen} />
    </View>
  );
}

/** Photo en grand, avec son auteur et sa licence s'il y en a. */
export function PhotoViewer({ photos, index, onIndex }: { photos: TripFile[]; index: number | null; onIndex: (i: number | null) => void }) {
  const { store } = useData();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const p = index === null ? null : photos[Math.min(index, photos.length - 1)];
  if (!p || index === null) return null;
  const white = '#FBF6EC';
  return (
    <Modal visible animationType="fade" onRequestClose={() => onIndex(null)}>
      <View style={{ flex: 1, backgroundColor: '#06121F', paddingTop: insets.top, paddingBottom: insets.bottom + spacing.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.sm }}>
          <IconButton icon="close" label="Fermer la photo" color={white} onPress={() => onIndex(null)} />
          <IconButton
            icon="trash"
            label="Supprimer la photo"
            color={white}
            onPress={() =>
              Alert.alert('Supprimer cette photo ?', p.private ? 'Elle n’existe que sur ce téléphone.' : 'Elle disparaîtra de vos deux téléphones.', [
                { text: 'Annuler', style: 'cancel' },
                {
                  text: 'Supprimer',
                  style: 'destructive',
                  onPress: () => {
                    onIndex(photos.length > 1 ? Math.max(0, index - 1) : null);
                    deleteFile(store, p).then(() => deleteLocal(p.id, p.mime)).catch(showError);
                  },
                },
              ])
            }
          />
        </View>
        <Photo file={p} contain label={p.name || 'Photo du voyage'} style={{ width, height: height - insets.top - insets.bottom - 180 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.sm }}>
          <IconButton icon="chevron-left" label="Photo précédente" color={white} disabled={index === 0} onPress={() => onIndex(index - 1)} />
          <View style={{ flex: 1 }}>
            {p.credit ? (
              <Pressable accessibilityRole="link" onPress={() => openUrl(p.credit!.url)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text variant="caption" center style={{ color: white }}>
                  {p.credit.auteur}, {p.credit.licence}
                </Text>
              </Pressable>
            ) : (
              <Text variant="caption" center style={{ color: white }}>
                {index + 1} sur {photos.length}
                {p.failed ? ', envoi impossible' : p.pending ? ', en attente d’envoi' : ''}
              </Text>
            )}
          </View>
          <IconButton icon="chevron-right" label="Photo suivante" color={white} disabled={index >= photos.length - 1} onPress={() => onIndex(index + 1)} />
        </View>
      </View>
    </Modal>
  );
}

/** Photos choisies dans un formulaire, avant l'enregistrement. */
export function DraftPhotos({ files, onChange }: { files: LocalFile[]; onChange: (f: LocalFile[]) => void }) {
  return (
    <View style={{ gap: spacing.sm }}>
      {files.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {files.map((f) => (
            <Pressable
              key={f.id}
              accessibilityRole="button"
              accessibilityLabel="Retirer cette photo"
              onPress={() => {
                deleteLocal(f.id, f.mime);
                onChange(files.filter((x) => x.id !== f.id));
              }}>
              <DraftImage id={f.id} mime={f.mime} />
            </Pressable>
          ))}
        </View>
      ) : null}
      <AddPhotoButtons onPicked={(f) => onChange([...files, ...f])} />
      {files.length ? (
        <Text variant="caption" tone="muted">
          Touche une photo pour la retirer.
        </Text>
      ) : null}
    </View>
  );
}

function DraftImage({ id, mime }: { id: string; mime: string }) {
  const uri = localUri(id, mime);
  return <Photo file={{ id, mime, storage_path: uri ?? '' } as TripFile} style={{ width: 88, height: 88, borderRadius: radius.md }} />;
}
