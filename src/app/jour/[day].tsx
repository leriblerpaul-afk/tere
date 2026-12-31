import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { PhotoStrip, useFilesOf } from '@/components/PhotoStrip';
import { PourLesProches } from '@/components/suivre/PourLesProches';
import { useSouvenirs } from '@/components/souvenirs/Souvenirs';
import { Vocaux } from '@/components/souvenirs/Vocal';
import { Section } from '@/components/ui/Bits';
import { IconButton } from '@/components/ui/Button';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useData } from '@/data/DataProvider';
import { ecrire } from '@/data/journal';
import { useTrip } from '@/data/TripProvider';
import { stageOfDay } from '@/domain/items';
import { estVocal } from '@/domain/souvenirs';
import { addDays, de, longDate, shortDate } from '@/lib/dates';
import { usePeople } from '@/providers/AuthProvider';
import { spacing } from '@/theme/themes';

export default function JourScreen() {
  const { day } = useLocalSearchParams<{ day: string }>();
  return <Jour key={day} day={day} />;
}

/** Une journée à raconter : des photos à deux, et chacun ses mots. */
function Jour({ day }: { day: string }) {
  const { store } = useData();
  const { trip, stages } = useTrip();
  const { me, name } = usePeople();
  const { pages, photos } = useSouvenirs(day);
  const vocaux = useFilesOf('day', day, 'document').filter(estVocal);
  const [text, setText] = useState(() => pages.find((p) => p.user_id === me)?.text ?? '');
  const stage = stageOfDay(stages, day);
  const go = (n: number) => router.setParams({ day: addDays(day, n) });
  const save = (t: string, now = false) => ecrire(store, { tripId: trip.id, userId: me, day, text: t }, now);
  const saved = pages.find((p) => p.user_id === me)?.text ?? '';
  return (
    <SubScreen
      title={longDate(day).replace(/^./, (x) => x.toUpperCase())}
      right={
        <View style={{ flexDirection: 'row' }}>
          <IconButton icon="chevron-left" label={`Le ${shortDate(addDays(day, -1))}`} disabled={day <= (trip.leave_on ?? trip.start_on)} onPress={() => go(-1)} />
          <IconButton icon="chevron-right" label={`Le ${shortDate(addDays(day, 1))}`} disabled={day >= (trip.home_on ?? trip.end_on)} onPress={() => go(1)} />
        </View>
      }>
      {stage ? <Text tone="muted">{[stage.name, stage.place !== stage.name ? stage.place : null].filter(Boolean).join(', ')}</Text> : null}
      <Section title="Photos">
        <PhotoStrip kind="day" id={day} photos={photos} />
      </Section>
      <View style={{ gap: spacing.xs }}>
        <TextField
          label="Mes mots"
          value={text}
          onChangeText={(t) => {
            setText(t);
            save(t);
          }}
          onBlur={() => text !== saved && save(text, true)}
          multiline
          maxLength={5000}
          placeholder="Une odeur, une rencontre, un fou rire…"
          style={{ minHeight: 140, textAlignVertical: 'top' }}
        />
        <Text variant="caption" tone="muted">
          {text !== saved ? 'Enregistrement…' : text ? 'Enregistré' : 'S’enregistre tout seul.'}
        </Text>
      </View>
      {pages.filter((p) => p.user_id !== me).map((p) => (
        <Section key={p.id} title={`Les mots ${de(name(p.user_id))}`}>
          <Text selectable>{p.text}</Text>
        </Section>
      ))}
      <Section title="Le vocal du soir">
        <Vocaux day={day} />
      </Section>
      <PourLesProches day={day} vide={!photos.length && !pages.length && !vocaux.length} enRoute={[...photos, ...vocaux].filter((f) => f.pending).length} />
    </SubScreen>
  );
}
