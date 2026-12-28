import { useState } from 'react';
import { View } from 'react-native';

import { QuiPaie } from '@/components/budget/QuiPaie';
import { DraftPhotos } from '@/components/PhotoStrip';
import { Chips, Section } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { DateField, TimeField } from '@/components/ui/DateField';
import { SubScreen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ILES } from '@/content/iles';
import type { LocalFile } from '@/data/files';
import type { Item, ItemType } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { readDraft, type Draft, type FormErrors } from '@/domain/form';
import { MODE_LABEL, STATUS_LABEL, STATUSES, TYPE_FIELDS, TYPE_LABEL, TYPES, type Mode } from '@/domain/items';
import { CURRENCIES } from '@/lib/money';
import { ZONES } from '@/lib/tz';
import { spacing } from '@/theme/themes';

const TITLE_HINT: Record<ItemType, string> = { hebergement: 'Pension, hôtel, location…', transport: 'Vol, ferry, navette…', activite: 'Randonnée, plongée, marché…', repas: 'Restaurant, roulotte…', note: 'À ne pas oublier' };
const toOptions = <T extends string>(o: Record<T, string>) => (Object.keys(o) as T[]).map((value) => ({ value, label: o[value] }));

/**
 * Formulaire d'un élément. En mode idée : île, description, lien et photos d'abord, pas de date.
 * Sinon : titre, date et prix, le reste derrière « Plus de détails ».
 */
export function ItemForm({ title, initial, existing, idea, submit, onSave }: { title: string; initial: Draft; existing?: Item | null; idea?: boolean; submit: string; onSave: (values: Partial<Item>, photos: LocalFile[]) => Promise<void> }) {
  const { stages } = useTrip();
  const [d, setD] = useState(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [photos, setPhotos] = useState<LocalFile[]>([]);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const lodging = d.type === 'hebergement';
  const transport = d.type === 'transport';
  const note = d.type === 'note';
  const onTrip = [...new Set(stages.map((s) => s.island))];
  const islands = [...ILES].sort((a, b) => Number(onTrip.includes(b.id)) - Number(onTrip.includes(a.id)));

  async function save() {
    const r = readDraft(d, stages, existing);
    setErrors(r.errors);
    if (!r.values) return;
    setBusy(true);
    try {
      await onSave(r.values, photos);
    } finally {
      setBusy(false);
    }
  }

  const link = <TextField label="Lien" value={d.url} onChangeText={(url) => set({ url })} error={errors.url} placeholder="Site web, article, carte…" keyboardType="url" autoCapitalize="none" autoCorrect={false} />;
  const place = <TextField label="Lieu" value={d.place} onChangeText={(v) => set({ place: v })} placeholder="Village, plage, adresse…" />;
  const notes = <TextField label={idea ? 'Description' : 'Notes'} value={d.notes} onChangeText={(v) => set({ notes: v })} multiline style={{ minHeight: 104, textAlignVertical: 'top' }} />;
  const pics = existing ? null : (
    <Section title="Photos">
      <DraftPhotos files={photos} onChange={setPhotos} />
    </Section>
  );
  const price = (
    <View style={{ gap: spacing.sm }}>
      <TextField label="Prix" value={d.price} onChangeText={(v) => set({ price: v })} error={errors.price} keyboardType="decimal-pad" placeholder="Facultatif" />
      <Segmented label="Monnaie" value={d.currency} onChange={(currency) => set({ currency })} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
    </View>
  );
  const basis = <Segmented label="Ce prix est" value={d.basis} onChange={(b) => set({ basis: b })} options={[{ value: 'total', label: 'Pour deux' }, { value: 'par_personne', label: 'Chacun' }, { value: 'par_nuit', label: 'Par nuit' }]} />;
  const payer = d.price ? <QuiPaie value={d.paiement} onChange={(paiement) => set({ paiement })} /> : null;

  return (
    <SubScreen title={title} modal footer={<Button title={submit} onPress={save} loading={busy} />}>
      <View style={{ gap: spacing.lg }}>
        <Chips label="Type" value={d.type} onChange={(t) => t && set({ type: t, basis: t === 'hebergement' && d.basis === 'total' && !d.price ? 'par_nuit' : d.basis })} options={TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))} />
        <TextField label="Titre" value={d.title} onChangeText={(v) => set({ title: v })} error={errors.title} placeholder={TITLE_HINT[d.type]} autoFocus={!existing} />
      </View>

      {idea ? (
        <>
          <Section title="Sur quelle île ?">
            <Chips label="Île" allowNone value={d.island} onChange={(island) => set({ island })} options={islands.map((i) => ({ value: i.id, label: i.nom }))} />
          </Section>
          {notes}
          {link}
          {pics}
          {place}
          {note ? null : (
            <View style={{ gap: spacing.sm }}>
              {price}
              {d.price ? basis : null}
              {payer}
            </View>
          )}
        </>
      ) : (
        <>
          <View style={{ gap: spacing.lg }}>
            <DateField label={lodging ? 'Arrivée' : transport ? 'Départ' : 'Date'} value={d.day} onChange={(day) => set({ day })} clearable />
            {lodging ? (
              <DateField label="Départ" value={d.endDay} onChange={(endDay) => set({ endDay })} min={d.day ?? undefined} />
            ) : (
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <TimeField label={transport ? 'Heure de départ' : 'Début'} value={d.start} onChange={(start) => set({ start })} clearable placeholder="Dans la journée" />
                <TimeField label={transport ? 'Heure d’arrivée' : 'Fin'} value={d.end} onChange={(end) => set({ end })} clearable placeholder="Facultatif" />
              </View>
            )}
            {errors.end ? (
              <FieldError text={errors.end} />
            ) : null}
            {note ? null : price}
            {note || !d.price ? null : basis}
            {note ? null : payer}
          </View>
          {transport ? <Chips label="Moyen de transport" value={d.mode as Mode} onChange={(mode) => mode && set({ mode })} options={toOptions(MODE_LABEL)} /> : null}
          {more ? (
            <View style={{ gap: spacing.lg }}>
              {note ? null : <Section title="Statut"><Chips label="Statut" wrap value={d.status} onChange={(s) => s && set({ status: s })} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} /></Section>}
              {TYPE_FIELDS[d.type].map((f) => (
                <TextField key={f.key} label={f.label} placeholder={f.placeholder} multiline={f.multiline} value={d.extra[f.key] ?? ''} onChangeText={(v) => set({ extra: { ...d.extra, [f.key]: v } })} />
              ))}
              {transport ? (
                <>
                  <DateField label="Jour d’arrivée, s’il est différent" value={d.endDay} onChange={(endDay) => set({ endDay })} clearable />
                  <Section title="Heure de départ donnée à">
                    <Chips label="Fuseau de départ" value={d.tz} onChange={(tz) => tz && set({ tz })} options={ZONES.map((z) => ({ value: z.id, label: z.label }))} />
                  </Section>
                  <Section title="Heure d’arrivée donnée à">
                    <Chips label="Fuseau d’arrivée" value={d.endTz} onChange={(endTz) => endTz && set({ endTz })} options={ZONES.map((z) => ({ value: z.id, label: z.label }))} />
                  </Section>
                </>
              ) : (
                place
              )}
              <TextField label="Téléphone" value={d.phone} onChangeText={(v) => set({ phone: v })} keyboardType="phone-pad" />
              {link}
              {note ? null : (
                <>
                  <DateField label="Annulation gratuite jusqu’au" value={d.cancelBefore} onChange={(v) => set({ cancelBefore: v })} clearable />
                  <TextField label="Référence de réservation" value={d.bookingRef} onChangeText={(v) => set({ bookingRef: v })} autoCapitalize="characters" />
                </>
              )}
              {notes}
              {pics}
            </View>
          ) : (
            <Button title="Plus de détails" kind="secondary" icon="chevron-down" onPress={() => setMore(true)} />
          )}
        </>
      )}
    </SubScreen>
  );
}

function FieldError({ text }: { text: string }) {
  return (
    <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
      {text}
    </Text>
  );
}
