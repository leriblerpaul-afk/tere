import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { CopierPourClaude } from '@/components/ExportClaude';
import type { IconName } from '@/components/Icon';
import { Row } from '@/components/ui/Bits';
import { SubScreen } from '@/components/ui/Screen';

const ENTRIES: { href: string; icon: IconName; title: string; subtitle: string }[] = [
  { href: '/documents', icon: 'file', title: 'Documents', subtitle: 'Billets, vouchers, assurance' },
  { href: '/pret', icon: 'check', title: 'Prêt pour le départ', subtitle: 'Tout garder sur ce téléphone' },
  { href: '/souvenirs', icon: 'photo', title: 'Souvenirs', subtitle: 'Vos photos et vos mots, jour par jour' },
  { href: '/proches', icon: 'share', title: 'Nos proches', subtitle: 'Un lien pour suivre le voyage, aimer et commenter' },
  { href: '/reves', icon: 'heart', title: 'Nos rêves', subtitle: 'Ce que vous voulez vivre là-bas, à cocher' },
  { href: '/livre', icon: 'note', title: 'Le livre du voyage', subtitle: 'Vos souvenirs en PDF, à garder ou à imprimer' },
  { href: '/chiffres', icon: 'route', title: 'Le voyage en chiffres', subtitle: 'Îles, kilomètres, heures en mer' },
  { href: '/mots', icon: 'speech', title: 'Mots du voyage', subtitle: 'Saluer, remercier, au marché' },
  { href: '/infos', icon: 'info', title: 'Infos pratiques', subtitle: 'Urgences, argent, santé, savoir-vivre' },
  { href: '/reglages', icon: 'settings', title: 'Réglages', subtitle: 'Dates, thème, sauvegarde, garde-fous' },
];

export default function MenuScreen() {
  return (
    <SubScreen title="Tere" modal>
      <View>
        <Row icon="download" title="Importer depuis Claude" subtitle="Coller un voyage, des idées ou des tâches" onPress={() => router.replace('/importer')} />
        <Row icon="heart" title="Importer mes favoris Google Maps" subtitle="En coups de cœur, sans clé ni compte" onPress={() => router.replace('/favoris')} />
        <CopierPourClaude />
        {ENTRIES.map((e, i) => (
          <Row key={e.href} icon={e.icon} title={e.title} subtitle={e.subtitle} last={i === ENTRIES.length - 1} onPress={() => router.replace(e.href as Href)} />
        ))}
      </View>
    </SubScreen>
  );
}
