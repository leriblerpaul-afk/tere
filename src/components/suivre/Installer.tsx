import { useState } from 'react';
import { View } from 'react-native';

import { Panel } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useInstallation } from '@/lib/installer';
import { Storage } from '@/lib/kv';
import { spacing } from '@/theme/themes';

const VU = 'suivre.installer';

/** Mettre le voyage sur l'écran d'accueil : en un bouton sur Android, en deux gestes sur iPhone. */
export function Installer() {
  const { mode, installer } = useInstallation();
  const [cache, setCache] = useState(() => !!Storage.getItemSync(VU));
  if (mode === 'faite' || cache) return null;
  const fermer = () => {
    Storage.setItemSync(VU, '1');
    setCache(true);
  };
  return (
    <Panel>
      <Text variant="subheading" accessibilityRole="header">
        Garde le voyage sur ton téléphone
      </Text>
      <Text>
        {mode === 'bouton'
          ? 'Installe-le comme une app : une icône, et leurs nouvelles en un geste.'
          : mode === 'iphone'
            ? 'Dans Safari, touche Partager, puis « Sur l’écran d’accueil ». Une icône apparaît, comme une app. Ton prénom et tes commentaires y restent.'
            : 'Dans le menu du navigateur, choisis « Ajouter à l’écran d’accueil ». Une icône apparaît, comme une app.'}
      </Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
        {mode === 'bouton' ? <Button title="Installer" icon="download" small onPress={installer} /> : null}
        <Button title={mode === 'bouton' ? 'Plus tard' : 'J’ai compris'} kind="ghost" small onPress={fermer} />
      </View>
    </Panel>
  );
}
