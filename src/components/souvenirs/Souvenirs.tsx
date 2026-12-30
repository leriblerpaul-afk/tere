import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { Text } from '@/components/ui/Text';
import { useTrip } from '@/data/TripProvider';
import type { Stage } from '@/data/tables';
import { stageOfDay } from '@/domain/items';
import { estVocal, joursRacontes } from '@/domain/souvenirs';
import { plural, shortDate } from '@/lib/dates';
import { usePeople } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

export function useSouvenirs(day: string) {
  const { journal, files } = useTrip();
  return {
    pages: journal.filter((j) => j.day === day && j.text.trim()),
    photos: files.filter((f) => f.owner_kind === 'day' && f.owner_id === day && f.kind === 'photo'),
    vocaux: files.filter((f) => estVocal(f) && f.owner_id === day),
  };
}

/** Souvenirs d'une journée en petit : quelques photos et les premiers mots. Toucher pour ouvrir la page. */
export function SouvenirsJour({ day }: { day: string }) {
  const c = useColors();
  const { name } = usePeople();
  const { pages, photos, vocaux } = useSouvenirs(day);
  const vide = !pages.length && !photos.length && !vocaux.length;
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
      {vocaux.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Icon name="mic" color={c.primary} size={20} />
          <Text variant="label" style={{ color: c.primary }}>
            {plural(vocaux.length, 'vocal à réécouter', 'vocaux à réécouter')}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Sous la carte d'une étape : ses journées déjà racontées, à faire défiler. */
export function SouvenirsEtape({ stage, stages }: { stage: Stage; stages: Stage[] }) {
  const c = useColors();
  const { journal, files } = useTrip();
  const jours = joursRacontes(journal, files).filter((j) => stageOfDay(stages, j.day)?.id === stage.id);
  if (!jours.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={`Journées racontées, ${stage.name}`} style={{ marginHorizontal: -spacing.lg, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>
      {jours.map(({ day, photos, text }) => (
        <Pressable
          key={day}
          accessibilityRole="button"
          accessibilityLabel={`Souvenirs du ${shortDate(day)}`}
          onPress={() => router.push({ pathname: '/jour/[day]', params: { day } })}
          style={({ pressed }) => ({ width: 132, gap: spacing.xs, opacity: pressed ? 0.7 : 1 })}>
          {photos[0] ? (
            <Photo file={photos[0]} style={{ width: 132, height: 104, borderRadius: radius.md }} />
          ) : (
            <View style={{ width: 132, height: 104, borderRadius: radius.md, backgroundColor: c.surfaceAlt, padding: spacing.sm + 2 }}>
              <Text variant="caption" numberOfLines={4}>
                {text}
              </Text>
            </View>
          )}
          <Text variant="caption" tone="muted">
            {[shortDate(day), photos.length > 1 ? plural(photos.length, 'photo') : null].filter(Boolean).join(', ')}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
