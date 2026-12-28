import { useEffect, useMemo, useState } from 'react';

import { showError } from '@/components/PhotoStrip';
import { Section, SwitchRow } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useTrip } from '@/data/TripProvider';
import { useTasks } from '@/data/useTasks';
import { reminders } from '@/domain/tasks';
import { momentOf } from '@/domain/timeline';
import { Alert } from '@/lib/alert';
import { shareText } from '@/lib/files';
import { buildIcs } from '@/lib/ics';
import { disableReminders, enableReminders, remindersOn, remindersSupported, scheduleReminders } from '@/lib/notifications';
import { usePeople } from '@/providers/AuthProvider';

function useReminders() {
  const { trip, items } = useTrip();
  const tasks = useTasks();
  const { me } = usePeople();
  const { today } = momentOf(trip, new Date());
  return useMemo(() => reminders(tasks, items, trip, me, today), [tasks, items, trip, me, today]);
}

/** Garde les rappels à jour dès que les tâches ou les dates changent. */
export function RappelsSync() {
  const list = useReminders();
  useEffect(() => {
    if (!remindersOn()) return;
    const t = setTimeout(() => void scheduleReminders(list), 1500);
    return () => clearTimeout(t);
  }, [list]);
  return null;
}

export function RappelsSection() {
  const list = useReminders();
  const [on, setOn] = useState(remindersOn);
  return (
    <Section title="Rappels">
      <Text>🌺 Vos échéances sont aussi dans le calendrier de Tandem, pour vous deux. Il vous prévient 5 jours avant et la veille, à 9 h, si les rappels y sont activés.</Text>
      {remindersSupported ? (
        <SwitchRow
          title="Me rappeler les échéances"
          subtitle="Le matin à 9 h, sur ce téléphone"
          value={on}
          last
          onChange={async (v) => {
            try {
              if (!v) await disableReminders();
              else if (await enableReminders()) await scheduleReminders(list);
              else return Alert.alert('Notifications bloquées', 'Autorise les notifications de Tere dans les réglages du téléphone.');
              setOn(v);
            } catch (e) {
              showError(e);
            }
          }}
        />
      ) : (
        null
      )}
      {list.length ? <Button title="Ajouter à mon agenda" icon="calendar" kind="secondary" small style={{ alignSelf: 'flex-start' }} onPress={() => Promise.resolve(shareText('tere-echeances.ics', 'text/calendar', buildIcs(list, new Date().toISOString()))).catch(showError)} /> : null}
    </Section>
  );
}
