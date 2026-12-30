import { View } from 'react-native';

import { IconButton } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { shortDate } from '@/lib/dates';
import { localAt } from '@/lib/tz';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

export interface Ligne {
  id: string;
  name: string;
  text: string;
  at: string;
  owner: boolean;
  /** Corbeille proposée. */
  effacable: boolean;
}

/** Commentaires d'une journée, les mêmes chez les proches et chez les voyageurs. */
export function Commentaires({ lignes, onEffacer }: { lignes: Ligne[]; onEffacer: (id: string) => void }) {
  const c = useColors();
  if (!lignes.length) return null;
  return (
    <View style={{ gap: spacing.md }}>
      {lignes.map((l) => (
        <View key={l.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
          <View style={{ width: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: l.owner ? c.accent : c.primary }} />
          <View style={{ flex: 1 }}>
            <Text variant="caption" tone="muted">
              {l.name}, {shortDate(localAt('Europe/Paris', new Date(l.at)).slice(0, 10))}
            </Text>
            <Text selectable>{l.text}</Text>
          </View>
          {l.effacable ? <IconButton icon="trash" label={`Supprimer le commentaire de ${l.name}`} color={c.textMuted} onPress={() => onEffacer(l.id)} /> : null}
        </View>
      ))}
    </View>
  );
}
