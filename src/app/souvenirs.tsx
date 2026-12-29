import { router } from 'expo-router';
import { View } from 'react-native';

import { SouvenirsJour } from '@/components/souvenirs/Souvenirs';
import { Row, Section } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubScreen } from '@/components/ui/Screen';
import { useTrip } from '@/data/TripProvider';
import { momentOf } from '@/domain/timeline';
import { daysFrom, longDate } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { spacing } from '@/theme/themes';

export default function SouvenirsScreen() {
  const { trip, journal, files } = useTrip();
  const { today } = momentOf(trip, useNow());
  const last = trip.home_on ?? trip.end_on;
  const plein = (d: string) => journal.some((j) => j.day === d && j.text.trim()) || files.some((f) => f.owner_kind === 'day' && f.owner_id === d);
  const days = daysFrom(trip.leave_on ?? trip.start_on, last).filter((d) => d <= today || plein(d));
  return (
    <SubScreen title="Souvenirs">
      {days.length ? (
        <View style={{ gap: spacing.lg }}>
          <View>
            <Row icon="note" title="Le livre du voyage" subtitle="Vos photos et vos mots en PDF" onPress={() => router.push('/livre')} />
            <Row icon="heart" title="Nos rêves" subtitle="Ceux à vivre, ceux déjà réalisés" onPress={() => router.push('/reves')} />
            <Row icon="route" title="Le voyage en chiffres" onPress={() => router.push('/chiffres')} last />
          </View>
          {days.map((d) => (
            <Section key={d} title={longDate(d).replace(/^./, (x) => x.toUpperCase())}>
              <SouvenirsJour day={d} />
            </Section>
          ))}
        </View>
      ) : (
        <EmptyState title="À écrire sur place" message="Dès le premier jour, ajoutez ici vos photos et quelques mots, chacun de votre côté." motif="hibiscus" action={<Button title="Voir la page du premier jour" icon="camera" kind="secondary" onPress={() => router.push({ pathname: '/jour/[day]', params: { day: trip.leave_on ?? trip.start_on } })} />} />
      )}
    </SubScreen>
  );
}
