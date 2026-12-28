import { View } from 'react-native';

import { Chips } from '@/components/ui/Bits';
import { Text } from '@/components/ui/Text';
import { useData } from '@/data/DataProvider';
import type { Item } from '@/data/tables';
import { avecPaiement, CHACUN, DEUX, paiementOf, type Paiement } from '@/domain/partage';
import { usePeople } from '@/providers/AuthProvider';
import { spacing } from '@/theme/themes';

/** Qui paie, et pour qui. Rien d'autre à saisir : l'équilibre se calcule avec ça. */
export function QuiPaie({ value, onChange, titre }: { value: Paiement; onChange: (p: Paiement) => void; titre?: string }) {
  const { ids, name } = usePeople();
  if (ids.length < 2) return null;
  const people = ids.map((id) => ({ value: id, label: name(id) }));
  const seul = value.payeur && value.payeur !== CHACUN;
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="label">{titre ?? 'Qui paie ?'}</Text>
      <Chips label={titre ?? 'Qui paie ?'} wrap allowNone value={value.payeur} onChange={(payeur) => onChange({ ...value, payeur })} options={[...people, { value: CHACUN, label: 'Chacun sa part' }]} />
      {seul ? (
        <>
          <Text variant="label">Pour qui ?</Text>
          <Chips label="Pour qui ?" wrap value={value.pour} onChange={(pour) => pour && onChange({ ...value, pour })} options={[{ value: DEUX, label: 'Pour nous deux' }, ...people.map((p) => ({ ...p, label: `Pour ${p.label}` }))]} />
        </>
      ) : null}
    </View>
  );
}

/** Le même choix, enregistré tout de suite sur un élément existant. */
export function QuiPaieElement({ item, titre }: { item: Item; titre?: string }) {
  const { store } = useData();
  return <QuiPaie titre={titre} value={paiementOf(item)} onChange={(p) => void store.save('tere_items', [{ id: item.id, details: avecPaiement(item.details, p) }])} />;
}
