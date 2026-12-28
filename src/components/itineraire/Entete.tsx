import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { itemIcon, timeLabel } from '@/components/element/ItemRow';
import { Icon } from '@/components/Icon';
import { SyncBadge } from '@/components/SyncBadge';
import { MeteoDuJour } from '@/components/meteo/Meteo';
import { MenuButton } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import type { Item } from '@/data/tables';
import { useTasks } from '@/data/useTasks';
import { useTrip } from '@/data/TripProvider';
import { dueLabel, upcoming } from '@/domain/tasks';
import { detail, itemsOfDay, lodgingOfNight, stageOfDay } from '@/domain/items';
import { bookings, momentOf, tripKm } from '@/domain/timeline';
import { hhmm, hour, longDate, minutesOf, nightsLabel, daysBetween, plural, rangeLabel, shortDate, timeOf } from '@/lib/dates';
import { sunTimes } from '@/lib/geo';
import { localAt, offsetAt, TAHITI, toUtcMinutes } from '@/lib/tz';

import { Bandeau } from './Bandeau';

/** Bandeau d'accueil : compte à rebours, puis « Aujourd'hui », puis le récapitulatif. */
export function Entete({ now }: { now: Date }) {
  const { trip, stages, items, files, expenses } = useTrip();
  const tasks = useTasks();
  const m = momentOf(trip, now);
  const right = () => <MenuButton />;

  if (m.moment === 'avant') {
    const b = bookings(items);
    const due = upcoming(tasks, trip)[0];
    return (
      <Bandeau
        now={now}
        right={right}
        lagoon={(ink) => (
          <>
          <Text variant="label" style={{ color: ink }}>
            {b.total ? `${plural(b.done, 'réservation faite', 'réservations faites')} sur ${b.total}` : `${nightsLabel(daysBetween(trip.start_on, trip.end_on))} à imaginer ensemble`}
          </Text>
          {due ? (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/tache/[id]', params: { id: due.task.id } })} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: ink }}>
                {due.task.title}, {due.due < m.today ? 'en retard' : `avant le ${dueLabel(due.due, m.today)}`}
              </Text>
            </Pressable>
          ) : null}
          </>
        )}>
        {(ink) => (
          <>
            <Text variant="title" accessibilityRole="header" style={{ color: ink }}>
              {m.days === 1 ? 'C’est demain !' : `Dans ${m.days} jours`}
            </Text>
            <Text style={{ color: ink }}>{rangeLabel(trip.leave_on ?? trip.start_on, trip.home_on ?? trip.end_on)}</Text>
            <SyncBadge color={ink} />
          </>
        )}
      </Bandeau>
    );
  }

  if (m.moment === 'apres') {
    const photos = files.filter((f) => f.kind === 'photo' && !f.credit).length;
    const spent = expenses.filter((e) => e.kind === 'depense').length;
    const islands = new Set(stages.map((s) => s.island)).size;
    return (
      <Bandeau
        now={now}
        right={right}
        lagoon={(ink) => (
          <Text variant="label" style={{ color: ink }}>
            {[plural(islands, 'île'), stages.length > 1 ? `${tripKm(stages)} km entre elles` : null, photos ? plural(photos, 'photo') : null, spent ? plural(spent, 'dépense') : null].filter(Boolean).join(', ')}
          </Text>
        )}>
        {(ink) => (
          <>
            <Text variant="title" accessibilityRole="header" style={{ color: ink }}>
              Quel voyage !
            </Text>
            <Text style={{ color: ink }}>{rangeLabel(trip.start_on, trip.end_on)}</Text>
            <SyncBadge color={ink} />
          </>
        )}
      </Bandeau>
    );
  }

  const stage = stageOfDay(stages, m.today);
  const place = ile(stage?.island ?? 'tahiti');
  const tz = stage ? place.tz : TAHITI;
  const sun = sunTimes(m.today, place, offsetAt(tz, toUtcMinutes(m.today, tz)));
  const nowMin = minutesOf(localAt(tz, now).slice(11));
  const program = itemsOfDay(items, m.today).filter((i) => i.type !== 'hebergement');
  const bed = lodgingOfNight(items, m.today)[0];
  const local = localAt(tz, now);
  const next = items
    .filter((i) => i.type === 'transport' && i.starts_at && (timeOf(i.starts_at) ? i.starts_at > local : i.starts_at >= m.today))
    .sort((a, b) => a.starts_at!.localeCompare(b.starts_at!))[0];
  return (
    <Bandeau
      now={now}
      tz={tz}
      right={right}
      lagoon={(ink) => (
        <>
          {program.map((i) => (
            <Ligne key={i.id} item={i} ink={ink} text={[timeLabel(i), i.title].filter(Boolean).join(', ')} />
          ))}
          {program.length === 0 ? <Text style={{ color: ink }}>Rien de prévu, la journée est à vous.</Text> : null}
          {bed ? <Ligne item={bed} ink={ink} text={`Ce soir : ${[bed.title, bed.place].filter(Boolean).join(', ')}`} /> : null}
          {next && !program.includes(next) ? <Ligne item={next} ink={ink} text={`Prochain trajet : ${detail(next, 'vers') || next.title}, ${shortDate(next.starts_at!)}${timeOf(next.starts_at) ? ` à ${hour(timeOf(next.starts_at))}` : ''}`} /> : null}
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/jour/[day]', params: { day: m.today } })} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="camera" color={ink} size={21} />
            <Text variant="label" style={{ color: ink, flex: 1 }}>
              Raconter la journée
            </Text>
          </Pressable>
        </>
      )}>
      {(ink) => (
        <>
          <Text variant="title" accessibilityRole="header" style={{ color: ink }}>
            Aujourd’hui
          </Text>
          <Text style={{ color: ink }}>
            {longDate(m.today).replace(/^./, (x) => x.toUpperCase())}
            {stage ? `, ${stage.name}` : ''}
          </Text>
          <Text variant="caption" style={{ color: ink }}>
            {nowMin < sun.lever ? `Lever du soleil à ${hour(hhmm(sun.lever))}` : `Coucher du soleil à ${hour(hhmm(sun.coucher))}`}
          </Text>
          <MeteoDuJour island={place.id} day={m.today} ink={ink} />
          <SyncBadge color={ink} />
        </>
      )}
    </Bandeau>
  );
}

function Ligne({ item, ink, text }: { item: Item; ink: string; text: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/element/[id]', params: { id: item.id } })} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name={itemIcon(item)} color={ink} size={21} />
      <Text variant="label" style={{ color: ink, flex: 1 }}>
        {text}
      </Text>
    </Pressable>
  );
}
