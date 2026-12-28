import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';

import { useTasks } from '@/data/useTasks';
import { useTrip } from '@/data/TripProvider';
import { exportForClaude } from '@/domain/exchange';
import { usePeople } from '@/providers/AuthProvider';

import { showError } from './PhotoStrip';
import { Row } from './ui/Bits';

/** « Copier pour Claude » : le voyage au format d'échange, sans documents, références ni dépenses. */
export function CopierPourClaude({ last }: { last?: boolean }) {
  const { trip, stages, items } = useTrip();
  const tasks = useTasks();
  const { me, partnerId } = usePeople();
  const [copied, setCopied] = useState(false);
  return (
    <Row
      icon={copied ? 'check' : 'copy'}
      title={copied ? 'Copié, colle-le dans Claude' : 'Copier pour Claude'}
      subtitle="Sans documents, références ni dépenses"
      last={last}
      onPress={async () => {
        try {
          await Clipboard.setStringAsync(JSON.stringify(exportForClaude(trip, stages, items, tasks, { tripId: trip.id, me, partner: partnerId }), null, 1));
          setCopied(true);
          setTimeout(() => setCopied(false), 4000);
        } catch (e) {
          showError(e);
        }
      }}
    />
  );
}
