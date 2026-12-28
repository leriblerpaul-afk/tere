import { View } from 'react-native';

import { daysBetween, nightsLabel } from '@/lib/dates';
import { spacing } from '@/theme/themes';

import { DateField } from './ui/DateField';
import { Text } from './ui/Text';

export interface DatesDraft {
  leave_on: string | null;
  start_on: string | null;
  end_on: string | null;
  home_on: string | null;
}

/** Les quatre dates du voyage : la maison et l'île ne partagent pas toujours le même jour. */
export function TripDatesForm({ value, onChange }: { value: DatesDraft; onChange: (d: DatesDraft) => void }) {
  const set = (k: keyof DatesDraft) => (v: string | null) => onChange({ ...value, [k]: v });
  const nights = value.start_on && value.end_on ? daysBetween(value.start_on, value.end_on) : null;
  return (
    <View style={{ gap: spacing.lg }}>
      <DateField label="Départ de la maison" value={value.leave_on} onChange={set('leave_on')} />
      <DateField label="Arrivée à Tahiti" value={value.start_on} onChange={set('start_on')} min={value.leave_on ?? undefined} />
      <DateField label="Départ de Tahiti" value={value.end_on} onChange={set('end_on')} min={value.start_on ?? undefined} />
      <DateField label="Retour à la maison" value={value.home_on} onChange={set('home_on')} min={value.end_on ?? undefined} />
      {nights !== null && nights >= 0 ? <Text tone="muted">{nightsLabel(nights)} sur place. Les dates restent modifiables dans Réglages.</Text> : null}
    </View>
  );
}
