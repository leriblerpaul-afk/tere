import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Poids } from '@/components/preparatifs/Poids';
import { RappelsSection } from '@/components/preparatifs/Rappels';
import { TacheRow } from '@/components/preparatifs/TacheRow';
import { Couronne } from '@/components/preparatifs/Tiare';
import { Chips, Section } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Couture } from '@/components/ui/Couture';
import { EmptyState } from '@/components/ui/EmptyState';
import { TabScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import type { Task, Theme } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { useTasks } from '@/data/useTasks';
import { THEMES_TACHES } from '@/domain/exchange';
import { LISTS, progress, THEME_ORDER, upcoming, type AnyTask } from '@/domain/tasks';
import { momentOf } from '@/domain/timeline';
import { plural } from '@/lib/dates';
import { usePeople } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

export default function PreparatifsScreen() {
  const { trip } = useTrip();
  const tasks = useTasks();
  const { me, partnerId, name } = usePeople();
  const { today, moment } = momentOf(trip, new Date());
  const [list, setList] = useState<Task['list']>(moment === 'avant' ? 'avant' : 'retour');
  const mine = tasks.filter((t) => t.list === list);
  const add = (assignee?: string) => router.push({ pathname: '/tache/nouvelle', params: { liste: list, ...(assignee ? { pour: assignee } : {}) } });

  return (
    <TabScreen title="Préparatifs">
      <Chips label="Liste" value={list} onChange={(v) => v && setList(v)} options={LISTS} />
      {list === 'avant' ? (
        <AFaire tasks={mine} today={today} />
      ) : list === 'valise' ? (
        <>
          <Poids />
          {[me, ...(partnerId ? [partnerId] : []), 'both'].map((who) => {
            const l = mine.filter((t) => t.assignee === who);
            const p = progress(l);
            return (
              <Section key={who} title={who === 'both' ? 'Pour vous deux' : who === me ? 'Ma valise' : `Valise de ${name(who)}`} right={<Compte {...p} />}>
                <Lignes tasks={l} today={today} who={false} />
                <Button title="Ajouter" icon="plus" kind="secondary" small accessibilityLabel={`Ajouter ${who === 'both' ? 'pour vous deux' : who === me ? 'dans ma valise' : `dans la valise de ${name(who)}`}`} style={{ alignSelf: 'flex-start' }} onPress={() => add(who)} />
              </Section>
            );
          })}
        </>
      ) : (
        <>
          {list === 'depart' ? <Button title="Prêt pour le départ ?" icon="download" onPress={() => router.push('/pret')} /> : null}
          <Lignes tasks={mine} today={today} />
          <Button title="Ajouter" icon="plus" kind="secondary" small style={{ alignSelf: 'flex-start' }} onPress={() => add()} />
        </>
      )}
      {list === 'avant' ? (
        <>
          <Button title="Ajouter une tâche" icon="plus" onPress={() => add()} />
          <RappelsSection />
        </>
      ) : null}
    </TabScreen>
  );
}

function Lignes({ tasks, today, who }: { tasks: AnyTask[]; today: string; who?: boolean }) {
  if (!tasks.length) return <Text tone="muted">Rien ici pour l’instant.</Text>;
  return (
    <View>
      {tasks.map((t, i) => (
        <TacheRow key={t.id} task={t} today={today} last={i === tasks.length - 1} who={who} />
      ))}
    </View>
  );
}

function Compte({ done, total }: { done: number; total: number }) {
  return total ? (
    <Text variant="label" tone="muted" tabular accessibilityLabel={`${done} sur ${total}`}>
      {done} / {total}
    </Text>
  ) : null;
}

function AFaire({ tasks, today }: { tasks: AnyTask[]; today: string }) {
  const { trip } = useTrip();
  const [open, setOpen] = useState<Theme | null>(null);
  const c = useColors();
  const themes = THEME_ORDER.concat('valise').map((k) => ({ k, list: tasks.filter((t) => t.theme === k) })).filter((x) => x.list.length);
  const p = progress(tasks);
  const next = upcoming(tasks, trip).slice(0, 3);
  if (!tasks.length) return <EmptyState title="Liste vide" motif="tiare" />;
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
        <Couronne done={themes.map((t) => t.list.every((x) => x.done_at))}>
          <Text variant="heading" tabular>
            {p.done} / {p.total}
          </Text>
        </Couronne>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading">{p.done === p.total ? 'Tout est prêt !' : `${plural(p.total - p.done, 'tâche')} à faire`}</Text>
          <Text tone="muted">Une fleur s’ouvre pour chaque thème terminé.</Text>
        </View>
      </View>
      {next.length ? (
        <Section title="Bientôt">
          <Lignes tasks={next.map((x) => x.task)} today={today} />
        </Section>
      ) : null}
      <Section title="Par thème">
        <View>
          {themes.map(({ k, list }, n) => {
            const q = progress(list);
            const on = open === k;
            return (
              <View key={k}>
                <Pressable
                  accessibilityRole="button"
                  aria-expanded={on}
                  accessibilityLabel={`${THEMES_TACHES[k]}, ${q.done} sur ${q.total}`}
                  onPress={() => setOpen(on ? null : k)}
                  style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <Text variant="label" style={{ flex: 1 }}>
                    {THEMES_TACHES[k]}
                  </Text>
                  <Compte {...q} />
                  <Icon name={on ? 'chevron-up' : 'chevron-down'} color={c.textMuted} size={20} />
                </Pressable>
                {on ? (
                  <View style={{ paddingBottom: spacing.md }}>
                    <Lignes tasks={list} today={today} />
                  </View>
                ) : null}
                {n < themes.length - 1 ? <Couture /> : null}
              </View>
            );
          })}
        </View>
      </Section>
    </>
  );
}
