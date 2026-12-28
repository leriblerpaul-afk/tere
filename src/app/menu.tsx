import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import type { IconName } from '@/components/Icon';
import { Row } from '@/components/ui/Bits';
import { SubScreen } from '@/components/ui/Screen';

const ENTRIES: { href: string; icon: IconName; title: string; subtitle: string }[] = [
  { href: '/reglages', icon: 'settings', title: 'Réglages', subtitle: 'Dates, thème, sauvegarde, garde-fous' },
];

export default function MenuScreen() {
  return (
    <SubScreen title="Tere" modal>
      <View>
        {ENTRIES.map((e, i) => (
          <Row key={e.href} icon={e.icon} title={e.title} subtitle={e.subtitle} last={i === ENTRIES.length - 1} onPress={() => router.replace(e.href as Href)} />
        ))}
      </View>
    </SubScreen>
  );
}
