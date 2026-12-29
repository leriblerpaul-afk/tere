import { View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

export function SansLien() {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.background, justifyContent: 'center', padding: spacing.lg }}>
      <EmptyState title="Ce lien ne marche plus" message="Demande aux voyageurs de te renvoyer le lien pour suivre leur voyage." motif="hibiscus" />
    </View>
  );
}
