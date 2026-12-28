import { useState } from 'react';

import { Chips, openUrl, Section } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { DateField } from '@/components/ui/DateField';
import { SubScreen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { EMOJI_THEME } from '@/content/emojis';
import type { Task, Theme } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { THEMES_TACHES } from '@/domain/exchange';
import { THEME_ORDER } from '@/domain/tasks';
import { addDays, daysBetween } from '@/lib/dates';
import { usePeople } from '@/providers/AuthProvider';

import { Sources } from './Sources';

export type TaskDraft = Pick<Task, 'list' | 'theme' | 'title' | 'assignee'> & { notes: string; days_before: number | null };

export function TacheForm({ heading, initial, url, sources, checkedOn, onSave, footer }: { heading: string; initial: TaskDraft; url?: string | null; sources?: Task['sources']; checkedOn?: string | null; onSave: (d: TaskDraft) => void; footer?: React.ReactNode }) {
  const { trip } = useTrip();
  const { ids, name } = usePeople();
  const [d, setD] = useState(initial);
  // Une information sourcée se lit d'abord ; on la modifie si on veut.
  const [editing, setEditing] = useState(!initial.notes);
  const set = (p: Partial<TaskDraft>) => setD((x) => ({ ...x, ...p }));
  const leave = trip.leave_on ?? trip.start_on;
  return (
    <SubScreen title={heading} modal footer={<Button title="Enregistrer" disabled={!d.title.trim()} onPress={() => onSave({ ...d, title: d.title.trim(), notes: d.notes.trim() })} />}>
      <TextField label="Tâche" value={d.title} onChangeText={(title) => set({ title })} maxLength={200} multiline autoFocus={!initial.title} />
      {editing ? (
        <TextField label="Notes" value={d.notes} onChangeText={(notes) => set({ notes })} multiline style={{ minHeight: 100, textAlignVertical: 'top' }} />
      ) : (
        <Section>
          <Text selectable>{d.notes}</Text>
          <Button title="Modifier les notes" icon="edit" kind="ghost" small style={{ alignSelf: 'flex-start' }} onPress={() => setEditing(true)} />
        </Section>
      )}
      {url ? <Button title="Ouvrir le site officiel" icon="link" kind="secondary" onPress={() => openUrl(url)} /> : null}
      <Sources list={sources} checkedOn={checkedOn} />
      {ids.length > 1 ? (
        <Section title="Pour qui ?">
          <Segmented label="Responsable" value={d.assignee} onChange={(assignee) => set({ assignee })} options={[...ids.map((id) => ({ value: id, label: name(id) })), { value: 'both', label: 'Les deux' }]} />
        </Section>
      ) : null}
      {d.list === 'avant' ? (
        <>
          <DateField label="À faire avant le" value={d.days_before === null ? null : addDays(leave, -d.days_before)} onChange={(day) => set({ days_before: day ? daysBetween(day, leave) : null })} />
          <Text variant="caption" tone="muted">
            Si vous changez la date de départ, cette échéance se décale avec elle.
          </Text>
          <Chips label="Thème" wrap value={d.theme} onChange={(theme) => theme && set({ theme })} options={THEME_ORDER.map((k: Theme) => ({ value: k, label: THEMES_TACHES[k], emoji: EMOJI_THEME[k] }))} />
        </>
      ) : null}
      {footer}
    </SubScreen>
  );
}
