import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { Text } from '@/components/ui/Text';
import { useTrip } from '@/data/TripProvider';
import { shortDate } from '@/lib/dates';
import { usePeople } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

export function useSouvenirs(day: string) {
  const { journal, files } = useTrip();
  return {
    pages: journal.filter((j) => j.day === day && j.text.trim()),
    photos: files.filter((f) => f.owner_kind === 'day' && f.owner_id === day && f.kind === 'photo'),
  };
}

/** Souvenirs d'une journée en petit : quelques photos et les premiers mots. Toucher pour ouvrir la page. */
export function SouvenirsJour({ day }: { day: string }) {
  const c = useColors();
  const { name } = usePeople();
  const { pages, photos } = useSouvenirs(day);
  const vide = !pages.length && !photos.length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={vide ? `Raconter le ${shortDate(day)}` : `Souvenirs du ${shortDate(day)}`}
      onPress={() => router.push({ pathname: '/jour/[day]', params: { day } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, minHeight: 44, justifyContent: 'center', gap: spacing.sm, ...(vide ? {} : { backgroundColor: c.surfaceAlt, borderRadius: radius.lg, padding: spacing.md }) })}>
      {vide ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Icon name="camera" color={c.primary} size={20} />
          <Text variant="label" style={{ color: c.primary }}>
            Raconter cette journée
          </Text>
        </View>
      ) : null}
      {photos.length ? (
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          {photos.slice(0, 4).map((p) => (
            <Photo key={p.id} file={p} style={{ flex: 1, height: 84, borderRadius: radius.sm }} />
          ))}
        </View>
      ) : null}
      {pages.map((p) => (
        <Text key={p.id} numberOfLines={2}>
          <Text variant="label">{name(p.user_id)} : </Text>
          {p.text}
        </Text>
      ))}
    </Pressable>
  );
}
