import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Couture } from '@/components/ui/Couture';
import { Text } from '@/components/ui/Text';
import { emojiDe } from '@/content/emojis';
import { useData } from '@/data/DataProvider';
import { useTrip } from '@/data/TripProvider';
import { dueDay, dueLabel, taskRow, type AnyTask } from '@/domain/tasks';
import { success, tick } from '@/lib/haptics';
import { usePeople } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

import { Tiare } from './Tiare';

/** À gauche on coche, à droite on ouvre. Deux cibles larges, jamais confondues. */
export function TacheRow({ task, today, last, who = true }: { task: AnyTask; today: string; last?: boolean; who?: boolean }) {
  const c = useColors();
  const { store } = useData();
  const { trip } = useTrip();
  const { me, name } = usePeople();
  const on = !!task.done_at;
  const due = task.list === 'avant' ? dueDay(task, trip) : null;
  const late = !on && !!due && due < today;
  const subtitle = [
    on ? (task.done_by ? `Fait par ${task.done_by === me ? 'toi' : name(task.done_by)}` : 'Fait') : due ? (late ? `En retard, prévu le ${dueLabel(due, today)}` : `Avant le ${dueLabel(due, today)}`) : null,
    who && task.assignee !== 'both' ? (task.assignee === me ? 'pour toi' : `pour ${name(task.assignee)}`) : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        <Pressable
          accessibilityRole="checkbox"
          aria-checked={on}
          accessibilityLabel={task.title}
          onPress={() => {
            if (on) tick();
            else success();
            store.save('tere_tasks', [taskRow(task, { done_at: on ? null : new Date().toISOString(), done_by: on ? null : me })]);
          }}
          style={{ width: 54, minHeight: 56, justifyContent: 'center' }}>
          <Tiare on={on} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ouvrir ${task.title}${subtitle ? `, ${subtitle}` : ''}`}
          onPress={() => router.push({ pathname: '/tache/[id]', params: { id: task.id } })}
          style={({ pressed }) => ({ flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, opacity: pressed ? 0.6 : 1 })}>
          <Text aria-hidden maxFontSizeMultiplier={1.2} style={{ fontSize: 24, lineHeight: 32, width: 34, textAlign: 'center', opacity: on ? 0.5 : 1 }}>
            {emojiDe(task)}
          </Text>
          <View style={{ flex: 1 }}>
            <Text variant="label" tone={on ? 'muted' : 'default'} style={on ? { textDecorationLine: 'line-through' } : undefined}>
              {task.title}
            </Text>
            {subtitle ? (
              <Text variant="caption" tone={late ? 'danger' : 'muted'}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Icon name="chevron-right" color={c.textMuted} size={18} />
        </Pressable>
      </View>
      {last ? null : <Couture />}
    </View>
  );
}
