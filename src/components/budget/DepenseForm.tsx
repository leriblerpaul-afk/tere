import { useState } from 'react';
import { View } from 'react-native';

import { showError } from '@/components/PhotoStrip';
import { Photo } from '@/components/Photo';
import { Chips, Panel, Section, Stepper, SwitchRow } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { DateField } from '@/components/ui/DateField';
import { SubScreen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { attachFiles, type LocalFile, type TripFile } from '@/data/files';
import { useData } from '@/data/DataProvider';
import type { Expense, ExpenseCategory, SplitMode } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { CATEGORY_LABEL } from '@/domain/budget';
import { readExpense, type ExpenseDraft, type ExpenseErrors } from '@/domain/expense';
import { dayNumber, plural } from '@/lib/dates';
import { pickImages } from '@/lib/files';
import { newId } from '@/lib/id';
import { CURRENCIES, eur } from '@/lib/money';
import { SCAN } from '@/lib/photoMath';
import { usePeople } from '@/providers/AuthProvider';
import { radius, spacing } from '@/theme/themes';

import { TauxDollar } from './TauxDollar';

const MODES: { value: SplitMode; label: string }[] = [
  { value: 'moitie', label: 'Moitié-moitié' },
  { value: 'parts', label: 'En parts' },
  { value: 'montants', label: 'Montants exacts' },
  { value: 'seul', label: 'Pour une personne' },
];

/** Les dépenses de tous les jours d'abord : c'est pour elles qu'on ouvre ce formulaire debout. */
const ORDER: ExpenseCategory[] = ['repas', 'courses', 'activites', 'transport', 'souvenirs', 'hebergement', 'vols', 'autre'];

export function DepenseForm({ title, initial, existing, footer, onDone }: { title: string; initial: ExpenseDraft; existing?: Expense | null; footer?: React.ReactNode; onDone: () => void }) {
  const { store } = useData();
  const { trip, stages, items } = useTrip();
  const { ids, name } = usePeople();
  const [d, setD] = useState(initial);
  const [errors, setErrors] = useState<ExpenseErrors>({});
  const [receipts, setReceipts] = useState<LocalFile[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<ExpenseDraft>) => setD((x) => ({ ...x, ...patch }));
  const repay = d.kind === 'remboursement';
  const r = readExpense(d, ids, trip.usd_rate_micro, stages, existing);
  const total = r.shares.reduce((t, s) => t + s.cents, 0);
  const people = ids.map((id) => ({ value: id, label: name(id) }));

  // Éléments proposés : ceux qui ont un prix, les plus proches de la date.
  const near = items
    .filter((i) => i.type !== 'note' && (i.id === d.itemId || i.status !== 'idee'))
    .map((i) => ({ i, far: i.starts_at && d.day ? Math.abs(dayNumber(i.starts_at) - dayNumber(d.day)) : 999 }))
    .sort((a, b) => Number(b.i.id === d.itemId) - Number(a.i.id === d.itemId) || a.far - b.far)
    .slice(0, 8)
    .map((x) => x.i);
  const linked = items.find((i) => i.id === d.itemId);
  const [markPaid, setMarkPaid] = useState(true);

  async function save() {
    setErrors(r.errors);
    if (!r.values) return;
    setBusy(true);
    try {
      const id = existing?.id ?? newId();
      const settle = linked && linked.status !== 'paye' && markPaid && !repay;
      await store.saveAll([
        { table: 'tere_expenses', rows: [{ ...r.values, id, trip_id: trip.id }] },
        ...(settle ? [{ table: 'tere_items' as const, rows: [{ id: linked.id, status: 'paye' }] }] : []),
      ]);
      if (receipts.length) await attachFiles(store, receipts, { tripId: trip.id, ownerKind: 'expense', ownerId: id, kind: 'photo' });
      onDone();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SubScreen title={title} modal footer={<Button title="Enregistrer" onPress={save} loading={busy} />}>
      <View style={{ gap: spacing.sm }}>
        <TextField label="Montant" value={d.amount} onChangeText={(amount) => set({ amount })} keyboardType="decimal-pad" autoFocus={!existing && !d.amount} error={errors.amount} style={{ fontSize: 30, fontFamily: 'TereTitre-SemiBold', minHeight: 64 }} />
        <Segmented label="Monnaie" value={d.currency} onChange={(currency) => set({ currency })} options={CURRENCIES.map((x) => ({ value: x, label: x }))} />
        {d.currency === 'USD' ? <TauxDollar error={errors.rate} /> : null}
        {d.currency !== 'EUR' && total ? (
          <Text tone="muted" tabular>
            Soit {eur(total)}
          </Text>
        ) : null}
      </View>

      {repay ? null : (
        <>
          <TextField label="C’était quoi ?" value={d.title} onChangeText={(v) => set({ title: v })} placeholder={CATEGORY_LABEL[d.category]} />
          <Chips label="Catégorie" value={d.category} onChange={(category) => category && set({ category })} options={ORDER.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} />
        </>
      )}
      <Section title={repay ? 'Qui rembourse ?' : 'Payé par'}>
        <Segmented label="Payé par" value={d.paidBy} onChange={(paidBy) => set(repay ? { paidBy, solo: ids.find((i) => i !== paidBy) ?? paidBy } : { paidBy })} options={people} />
      </Section>

      {repay || ids.length < 2 ? null : (
        <Section title="Partagé comment ?">
          <Chips label="Répartition" wrap value={d.mode} onChange={(mode) => mode && set({ mode })} options={MODES} />
          {d.mode === 'parts'
            ? ids.map((id) => (
                <View key={id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text>{name(id)}</Text>
                  <Stepper label={`Parts de ${name(id)}`} value={d.parts[id] ?? 0} max={20} format={(n) => plural(n, 'part')} onChange={(n) => set({ parts: { ...d.parts, [id]: n } })} />
                </View>
              ))
            : null}
          {d.mode === 'montants' ? ids.map((id) => <TextField key={id} label={`Pour ${name(id)}`} value={d.exact[id] ?? ''} keyboardType="decimal-pad" onChangeText={(v) => set({ exact: { ...d.exact, [id]: v } })} />) : null}
          {d.mode === 'seul' ? <Segmented label="Pour qui" value={d.solo} onChange={(solo) => set({ solo })} options={people} /> : null}
          {errors.split ? (
            <Text tone="danger" accessibilityLiveRegion="polite">
              {errors.split}
            </Text>
          ) : null}
          {r.shares.length ? (
            <Panel>
              {r.shares.map((s) => (
                <View key={s.user} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text>{name(s.user)}</Text>
                  <Text variant="label" tabular>
                    {eur(s.cents)}
                  </Text>
                </View>
              ))}
            </Panel>
          ) : null}
        </Section>
      )}

      <DateField label="Date" value={d.day} onChange={(day) => day && set({ day })} />
      {repay || near.length === 0 ? null : (
        <Section title="Lié à l’itinéraire ?">
          <Chips label="Élément lié" wrap allowNone value={d.itemId} onChange={(itemId) => set({ itemId })} options={near.map((i) => ({ value: i.id, label: i.title.length > 32 ? `${i.title.slice(0, 31)}…` : i.title }))} />
          {linked && linked.status !== 'paye' ? <SwitchRow title={`Marquer « ${linked.title} » comme payé`} subtitle="Coupe si c’est seulement un acompte" value={markPaid} onChange={setMarkPaid} last /> : null}
        </Section>
      )}
      <TextField label="Notes" value={d.notes} onChangeText={(notes) => set({ notes })} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
      {repay ? null : (
        <View style={{ gap: spacing.sm }}>
          {receipts.length ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {receipts.map((f) => (
                <Photo key={f.id} file={{ id: f.id, mime: f.mime, storage_path: '' } as TripFile} label="Reçu" style={{ width: 80, height: 104, borderRadius: radius.md }} />
              ))}
            </View>
          ) : null}
          <Button title="Photo du reçu" icon="camera" kind="secondary" small style={{ alignSelf: 'flex-start' }} onPress={() => pickImages('camera', SCAN).then((f) => setReceipts((x) => [...x, ...f])).catch(showError)} />
        </View>
      )}
      {footer}
    </SubScreen>
  );
}
