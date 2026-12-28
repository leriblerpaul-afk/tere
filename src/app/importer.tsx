import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { showError } from '@/components/PhotoStrip';
import { Check, Panel, Section, Tag } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Couture } from '@/components/ui/Couture';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useData } from '@/data/DataProvider';
import { useTasks } from '@/data/useTasks';
import { useTrip } from '@/data/TripProvider';
import { batchesFor, previewImport, type Existing, type Preview, type PreviewRow } from '@/domain/exchange';
import { taskRow, type AnyTask } from '@/domain/tasks';
import { plural } from '@/lib/dates';
import { pickText } from '@/lib/files';
import { usePeople } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

const GROUPS = [
  { table: 'tere_stages', title: 'Étapes' },
  { table: 'tere_items', title: 'Éléments et idées' },
  { table: 'tere_tasks', title: 'Préparatifs' },
] as const;

/** Import d'un voyage préparé avec Claude : coller, vérifier, enregistrer. Rien n'est écrit avant l'aperçu. */
/** Une tâche du contenu de départ modifiée par l'import s'enregistre en entier. */
function completeTask(known: AnyTask[], row: Record<string, unknown> & { id: string }) {
  const t = known.find((x) => x.id === row.id);
  return t ? (taskRow(t, row) as Record<string, unknown> & { id: string }) : row;
}

export default function ImporterScreen() {
  const c = useColors();
  const { store } = useData();
  const { trip } = useTrip();
  const { me, partnerId } = usePeople();
  const known = useTasks();
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const [showSame, setShowSame] = useState(false);

  async function read(t: string) {
    setText(t);
    const [stages, items, tasks] = await Promise.all([store.queryAll('tere_stages'), store.queryAll('tere_items'), store.queryAll('tere_tasks')]);
    // Le contenu de départ compte aussi : réimporter l'export de Tere ne le présente pas comme nouveau.
    const seen = new Set(tasks.map((x) => x.id));
    const all = [...tasks, ...known.filter((x) => !seen.has(x.id))];
    const p = previewImport(t, { stages, items, tasks: all } as unknown as Existing, { tripId: trip.id, me, partner: partnerId });
    if (p.error) {
      setError(p.error);
      return;
    }
    setError(null);
    setPreview(p);
    setChecked(new Set(p.rows.filter((r) => r.checked).map((r) => r.id)));
  }

  const counts = useMemo(() => {
    const n = (s: PreviewRow['state']) => preview?.rows.filter((r) => r.state === s).length ?? 0;
    return { nouveau: n('nouveau'), modifie: n('modifie'), inchange: n('inchange') };
  }, [preview]);

  if (done !== null)
    return (
      <SubScreen title="Import terminé" modal>
        <EmptyState
          title={plural(done, 'ligne enregistrée', 'lignes enregistrées')}
          message="C’est aussi sur l’autre téléphone, dès qu’il a du réseau."
          motif="hibiscus"
          action={
            <>
              <Button title="Voir l’itinéraire" onPress={() => router.dismissTo('/itineraire')} />
              <Button title="Voir les idées" kind="secondary" onPress={() => router.dismissTo('/idees')} />
            </>
          }
        />
      </SubScreen>
    );

  if (!preview)
    return (
      <SubScreen title="Importer depuis Claude" modal footer={text.trim() ? <Button title="Voir l’aperçu" onPress={() => read(text).catch(showError)} /> : undefined}>
        <Text>Demande à Claude le voyage au format Tere, copie sa réponse, puis colle-la ici. Rien n’est enregistré avant que tu aies vérifié.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <Button
            title="Coller"
            icon="copy"
            onPress={async () => {
              try {
                const t = await Clipboard.getStringAsync();
                if (t.trim()) await read(t);
                else setError('Le presse-papiers est vide.');
              } catch {
                setError('Ton téléphone refuse l’accès au presse-papiers. Fais un appui long dans le champ ci-dessous, puis Coller.');
              }
            }}
          />
          <Button
            title="Choisir un fichier"
            icon="file"
            kind="secondary"
            onPress={() =>
              pickText()
                .then((t) => (t ? read(t) : undefined))
                .catch(showError)
            }
          />
        </View>
        {error ? (
          <Panel>
            <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
              {error}
            </Text>
          </Panel>
        ) : null}
        <TextField label="Ou colle le texte ici" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 180, maxHeight: 320, textAlignVertical: 'top', fontSize: 16 }} />
      </SubScreen>
    );

  const toggle = (id: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <SubScreen
      title="Vérifie avant d’enregistrer"
      modal
      footer={
        <>
          <Button
            title={checked.size ? `Enregistrer ${plural(checked.size, 'ligne')}` : 'Rien à enregistrer'}
            disabled={checked.size === 0}
            onPress={async () => {
              try {
                await store.saveAll(batchesFor(preview.rows, checked).map((b) => (b.table === 'tere_tasks' ? { ...b, rows: b.rows.map((r) => completeTask(known, r)) } : b)));
                setDone(checked.size);
              } catch (e) {
                showError(e);
              }
            }}
          />
          <Button title="Revenir au texte" kind="ghost" small onPress={() => setPreview(null)} />
        </>
      }>
      <View style={{ gap: spacing.xs }}>
        <Text variant="subheading">
          {[counts.nouveau ? plural(counts.nouveau, 'nouveauté') : null, counts.modifie ? plural(counts.modifie, 'modification') : null, counts.inchange ? `${counts.inchange} sans changement` : null].filter(Boolean).join(', ')}
        </Text>
        <Text tone="muted">Rien n’est supprimé. Ce que vous avez changé à la main est décoché.</Text>
      </View>
      {preview.warnings.length ? (
        <Panel>
          <Text variant="label">{plural(preview.warnings.length, 'remarque')}</Text>
          {preview.warnings.slice(0, 12).map((w, i) => (
            <Text key={i} variant="caption">
              {w}
            </Text>
          ))}
          {preview.warnings.length > 12 ? <Text variant="caption">Et {preview.warnings.length - 12} autres.</Text> : null}
        </Panel>
      ) : null}
      {GROUPS.map((g) => {
        const rows = preview.rows.filter((r) => r.table === g.table && r.state !== 'inchange');
        if (!rows.length) return null;
        return (
          <Section key={g.table} title={g.title}>
            <View>
              {rows.map((r, i) => (
                <View key={r.id}>
                  <Pressable accessibilityRole="checkbox" aria-checked={checked.has(r.id)} accessibilityLabel={`${r.title}, ${r.state === 'nouveau' ? 'nouveau' : 'modifié'}`} onPress={() => toggle(r.id)} style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center', minHeight: 60, paddingVertical: spacing.sm }}>
                    <Check on={checked.has(r.id)} />
                    <View style={{ flex: 1 }}>
                      <Text variant="label">{r.title}</Text>
                      {r.subtitle ? <Text variant="caption" tone="muted">{r.subtitle}</Text> : null}
                      {r.state === 'modifie' && r.changes.length ? <Text variant="caption">Change : {r.changes.join(', ')}</Text> : null}
                      {r.handEdited ? <Text variant="caption" tone="danger">Modifié à la main depuis le dernier import</Text> : null}
                    </View>
                    <Tag text={r.state === 'nouveau' ? 'Nouveau' : 'Modifié'} bg={r.state === 'nouveau' ? c.leaf : c.sun} fg={r.state === 'nouveau' ? c.onLeaf : c.onSun} />
                  </Pressable>
                  {i < rows.length - 1 ? <Couture /> : null}
                </View>
              ))}
            </View>
          </Section>
        );
      })}
      {counts.inchange ? (
        <View style={{ gap: spacing.sm }}>
          <Button title={showSame ? 'Masquer les lignes sans changement' : `Voir les ${counts.inchange} sans changement`} kind="ghost" small onPress={() => setShowSame(!showSame)} />
          {showSame ? preview.rows.filter((r) => r.state === 'inchange').map((r) => <Text key={r.id} variant="caption" tone="muted">{[r.title, r.subtitle].filter(Boolean).join(', ')}</Text>) : null}
        </View>
      ) : null}
    </SubScreen>
  );
}
