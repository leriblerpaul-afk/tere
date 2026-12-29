import { useState } from 'react';
import { View } from 'react-native';

import { useLocalFile } from '@/components/Photo';
import { PhotoViewer, showError, useFilesOf } from '@/components/PhotoStrip';
import { Panel, Row, SwitchRow } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useData } from '@/data/DataProvider';
import { ensureLocal } from '@/data/fileRemote';
import { attachFiles, deleteFile, type LocalFile, type TripFile } from '@/data/files';
import type { OwnerKind } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { estIdentite, etat } from '@/domain/documents';
import { Alert } from '@/lib/alert';
import { deleteLocal, openFile, pickDocument, pickImages } from '@/lib/files';
import { formatBytes } from '@/lib/format';
import { SCAN } from '@/lib/photoMath';
import { spacing } from '@/theme/themes';

/** Billets, vouchers, assurance : la liste, puis de quoi en ajouter. */
export function Documents({ kind, id, prive = false }: { kind: OwnerKind; id: string; prive?: boolean }) {
  const docs = useFilesOf(kind, id, 'document');
  return (
    <View style={{ gap: spacing.sm }}>
      {docs.length ? (
        <View>
          {docs.map((f, n) => (
            <DocumentRow key={f.id} file={f} last={n === docs.length - 1} />
          ))}
        </View>
      ) : null}
      <AjouterDocument kind={kind} id={id} prive={prive} />
    </View>
  );
}

/** Ouvre un document gardé sur ce téléphone, ou le télécharge d'abord. `vue` s'affiche à côté du bouton. */
export function useOuvrir(file: TripFile) {
  const ici = !!useLocalFile(file);
  const [voir, setVoir] = useState<number | null>(null);
  const image = file.mime.startsWith('image/');
  const nom = file.name || 'Document';

  async function ouvrir() {
    try {
      if (!ici && !(await ensureLocal(file))) throw new Error('Ce document n’est pas encore sur ce téléphone. Ouvre-le une fois avec du réseau.');
      if (image) setVoir(0);
      else await openFile(file.id, file.mime, nom);
    } catch (e) {
      showError(e);
    }
  }
  return { ici, nom, ouvrir, vue: image ? <PhotoViewer photos={[file]} index={voir} onIndex={setVoir} /> : null };
}

export function DocumentRow({ file, last }: { file: TripFile; last?: boolean }) {
  const { store } = useData();
  const { ici, nom, ouvrir, vue } = useOuvrir(file);
  const supprimer = () =>
    Alert.alert(`Supprimer « ${nom} » ?`, file.private ? 'Il n’existe que sur ce téléphone.' : 'Il disparaîtra de vos deux téléphones.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => void deleteFile(store, file).then(() => deleteLocal(file.id, file.mime)).catch(showError) },
    ]);
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Row icon={file.private ? 'lock' : 'file'} title={nom} subtitle={[formatBytes(file.size_bytes ?? 0), etat(file, ici)].join(', ')} last={last} right={<View />} onPress={ouvrir} label={`Ouvrir ${nom}, ${etat(file, ici)}`} />
        </View>
        <IconButton icon="trash" label={`Supprimer ${nom}`} onPress={supprimer} />
      </View>
      {vue}
    </>
  );
}

function AjouterDocument({ kind, id, prive }: { kind: OwnerKind; id: string; prive: boolean }) {
  const { store } = useData();
  const { trip } = useTrip();
  const [f, setF] = useState<LocalFile | null>(null);
  const [nom, setNom] = useState('');
  const [garder, setGarder] = useState(prive);
  const [busy, setBusy] = useState(false);

  async function choisir(source: 'fichier' | 'camera') {
    setBusy(true);
    try {
      const r = source === 'fichier' ? await pickDocument() : (await pickImages('camera', SCAN))[0];
      if (r) {
        setF(r);
        setNom(source === 'fichier' ? r.name.replace(/\.\w{2,4}$/, '') : '');
        setGarder(prive || estIdentite(r.name));
      }
    } catch (e) {
      showError(e);
    }
    setBusy(false);
  }
  async function enregistrer() {
    if (!f) return;
    try {
      await attachFiles(store, [{ ...f, name: nom.trim() || 'Document' }], { tripId: trip.id, ownerKind: kind, ownerId: id, kind: 'document', private: garder });
      setF(null);
    } catch (e) {
      showError(e);
    }
  }

  if (!f)
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button title="Ajouter un document" icon="file" kind="secondary" small loading={busy} onPress={() => choisir('fichier')} />
        <Button title="Photographier" icon="camera" kind="secondary" small disabled={busy} onPress={() => choisir('camera')} />
      </View>
    );
  return (
    <Panel>
      <TextField
        label="Nom du document"
        value={nom}
        onChangeText={(v) => {
          setNom(v);
          if (estIdentite(v) && !estIdentite(nom)) setGarder(true);
        }}
        placeholder="Billet, voucher, assurance…"
        maxLength={200}
      />
      <SwitchRow title="Garder uniquement sur ce téléphone" subtitle={garder ? 'Jamais envoyé. Si tu perds le téléphone, cette copie est perdue.' : 'Rangé dans votre espace privé, lisible sur vos deux téléphones.'} value={garder} onChange={setGarder} last />
      <Button title="Enregistrer le document" icon="check" onPress={enregistrer} />
      <Button
        title="Annuler"
        kind="ghost"
        onPress={() => {
          deleteLocal(f.id, f.mime);
          setF(null);
        }}
      />
      {garder ? null : <Text variant="caption" tone="muted">{formatBytes(f.size)}</Text>}
    </Panel>
  );
}
