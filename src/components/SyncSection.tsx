import { useData, useSyncState } from '@/data/DataProvider';
import { retryFiles } from '@/data/files';

import { Section } from './ui/Bits';
import { Button } from './ui/Button';
import { Text } from './ui/Text';

export function relativeTime(iso: string | null): string {
  if (!iso) return 'jamais';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'à l’instant';
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return `il y a ${d} jour${d > 1 ? 's' : ''}`;
}

export function SyncSection() {
  const { store, syncNow } = useData();
  const { status, pending, rejected, lastSyncedAt, lastError } = useSyncState();
  const text =
    status === 'offline'
      ? 'Hors ligne. Tes modifications sont gardées sur ce téléphone et partiront au retour du réseau.'
      : status === 'error'
        ? 'La synchro a rencontré un problème, elle réessaiera toute seule.'
        : pending > 0
          ? `${pending} modification${pending > 1 ? 's' : ''} en cours d’envoi.`
          : 'Tout est à jour.';
  return (
    <Section title="Synchronisation">
      <Text>{text}</Text>
      {status === 'error' && lastError ? (
        <Text variant="caption" tone="danger" selectable>
          {lastError}
        </Text>
      ) : null}
      {rejected > 0 ? <Text tone="danger">{rejected} modification(s) refusée(s) par le serveur. Elles sont gardées ici, tu peux les renvoyer.</Text> : null}
      <Text variant="caption" tone="muted">
        Dernière synchro {relativeTime(lastSyncedAt)}.
      </Text>
      <Button
        title={rejected > 0 ? 'Renvoyer' : 'Synchroniser maintenant'}
        icon="refresh"
        kind="secondary"
        small
        loading={status === 'syncing'}
        style={{ alignSelf: 'flex-start' }}
        onPress={async () => {
          if (rejected > 0) await store.retryRejected();
          await retryFiles(store);
          await syncNow();
        }}
      />
    </Section>
  );
}
