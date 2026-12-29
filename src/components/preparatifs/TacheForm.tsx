import { useState } from 'react';
import { View } from 'react-native';

import { Chips, openUrl, Section } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Couture } from '@/components/ui/Couture';
import { DateField } from '@/components/ui/DateField';
import { SubScreen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { emojiDe } from '@/content/emojis';
import type { Task } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { useTasks } from '@/data/useTasks';
import { categorieDe, categoriesDuVolet, creerCategorie, ecrireTheme, emojiChoisi, FAMILLES, NOM_MAX, type Categorie } from '@/domain/categories';
import { addDays, daysBetween } from '@/lib/dates';
import { usePeople } from '@/providers/AuthProvider';
import { spacing } from '@/theme/themes';

import { ChoixEmoji } from './ChoixEmoji';
import { Sources } from './Sources';

export type TaskDraft = Pick<Task, 'list' | 'theme' | 'ref' | 'title' | 'assignee'> & { notes: string; days_before: number | null };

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
      <Rangement d={d} set={set} />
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
        </>
      ) : null}
      {footer}
    </SubScreen>
  );
}

/** Le volet, la catégorie, et l'emoji de la tâche. Hors de « À faire », seul l'emoji compte. */
function Rangement({ d, set }: { d: TaskDraft; set: (p: Partial<TaskDraft>) => void }) {
  const tasks = useTasks().filter((t) => t.list === 'avant');
  const cat = categorieDe(d);
  const perso = emojiChoisi(d);
  const [nouvelle, setNouvelle] = useState<{ nom: string; emoji: string; avant: string } | null>(null);
  const [emojis, setEmojis] = useState(false);
  const ranger = (c: Categorie) => set({ theme: ecrireTheme(c, perso) });
  // Appliquée dès qu'elle a un nom : « Enregistrer » la garde, même sans toucher « Créer la catégorie ».
  const creer = (n: { nom: string; emoji: string; avant: string }) => {
    setNouvelle(n);
    const c = creerCategorie(cat.famille, n.nom, n.emoji);
    set({ theme: c ? ecrireTheme(c, perso) : n.avant });
  };
  return (
    <>
      {d.list === 'avant' ? (
        <Section title="Catégorie">
          <Chips
            label="Volet"
            wrap
            value={cat.famille}
            onChange={(f) => {
              if (!f || f === cat.famille) return;
              setNouvelle(null);
              ranger(categoriesDuVolet(f, tasks, cat)[0]);
            }}
            options={FAMILLES.map((f) => ({ value: f.id, label: f.titre, emoji: f.emoji }))}
          />
          <Couture style={{ marginVertical: spacing.xs }} />
          <Chips
            label="Catégorie"
            wrap
            value={cat.id}
            onChange={(id) => {
              const c = categoriesDuVolet(cat.famille, tasks, cat).find((x) => x.id === id);
              if (!c) return;
              setNouvelle(null);
              ranger(c);
            }}
            options={categoriesDuVolet(cat.famille, tasks, cat).map((c) => ({ value: c.id, label: c.label, emoji: c.emoji }))}
          />
          {nouvelle ? (
            <View style={{ gap: spacing.md }}>
              <TextField label="Nom de la catégorie" value={nouvelle.nom} onChangeText={(nom) => creer({ ...nouvelle, nom })} maxLength={NOM_MAX} autoFocus placeholder="Lune de miel, plongée…" />
              <Text variant="label">Son emoji</Text>
              <ChoixEmoji value={nouvelle.emoji} onChange={(emoji) => creer({ ...nouvelle, emoji })} />
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Button title="Créer la catégorie" small disabled={!nouvelle.nom.trim()} onPress={() => setNouvelle(null)} />
                <Button
                  title="Annuler"
                  kind="ghost"
                  small
                  onPress={() => {
                    set({ theme: nouvelle.avant });
                    setNouvelle(null);
                  }}
                />
              </View>
            </View>
          ) : (
            <Button title="Créer une catégorie" icon="plus" kind="secondary" small style={{ alignSelf: 'flex-start' }} onPress={() => setNouvelle({ nom: '', emoji: '🌺', avant: d.theme })} />
          )}
        </Section>
      ) : null}
      {nouvelle ? null : (
        <Section title="Emoji">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 38, lineHeight: 48 }}>
              {emojiDe(d)}
            </Text>
            <Button title={emojis ? 'Terminé' : 'Changer l’emoji'} kind="secondary" small onPress={() => setEmojis(!emojis)} />
            {perso ? <Button title="Remettre d’origine" kind="ghost" small onPress={() => set({ theme: ecrireTheme(cat, null) })} /> : null}
          </View>
          {emojis ? <ChoixEmoji value={emojiDe(d)} onChange={(e) => set({ theme: ecrireTheme(cat, e) })} /> : null}
        </Section>
      )}
    </>
  );
}
