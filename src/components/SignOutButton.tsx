import { useData, useSyncState } from '@/data/DataProvider';
import { pendingFileCount } from '@/data/files';
import { Alert } from '@/lib/alert';
import { signOut } from '@/lib/auth';

import { Button } from './ui/Button';

/** Déconnexion : prévient si quelque chose n'existe que sur ce téléphone. */
export function SignOutButton() {
  const { store, wipe } = useData();
  const { pending, rejected } = useSyncState();

  async function leave() {
    try {
      await signOut();
      await wipe();
    } catch {
      Alert.alert('Pas de réseau', 'Il faut une connexion pour te déconnecter proprement. Réessaie plus tard.');
    }
  }

  async function ask() {
    const files = await pendingFileCount(store);
    const kept = (await store.db.all('SELECT 1 FROM private_files')).length;
    const lost = [
      pending + rejected > 0 ? `${pending + rejected} modification(s) pas encore envoyée(s)` : '',
      files > 0 ? `${files} fichier(s) en attente` : '',
      kept > 0 ? `${kept} document(s) gardé(s) uniquement sur ce téléphone` : '',
    ].filter(Boolean);
    Alert.alert('Se déconnecter ?', lost.length ? `Tu perdrais : ${lost.join(', ')}.` : 'Le voyage reste en ligne, tu le retrouveras en te reconnectant.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: lost.length ? 'destructive' : 'default', onPress: leave },
    ]);
  }
  return <Button title="Se déconnecter" kind="ghost" onPress={ask} />;
}
