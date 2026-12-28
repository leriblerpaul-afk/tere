import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { noterEtape } from '@/lib/demarrage';
import { useColors } from '@/theme/ThemeProvider';

/** Démarrage en cours. L'étape est notée : si elle bloque, public/index.html l'affiche avec un bouton pour relancer. */
export function Attente({ etape }: { etape: 'base locale' | 'espace' | 'compte' | 'voyage' }) {
  const c = useColors();
  useEffect(() => noterEtape(etape), [etape]);
  return (
    <View accessibilityLabel="Chargement" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background }}>
      <ActivityIndicator color={c.primary} size="large" />
    </View>
  );
}
