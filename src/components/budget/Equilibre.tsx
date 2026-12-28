import { router } from 'expo-router';
import { View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Panel } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useComptes } from '@/data/useComptes';
import { debt, eur } from '@/lib/money';
import { useAuth, usePeople } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

/** Qui doit combien à qui, avec les vrais prénoms. */
export function Equilibre() {
  const c = useColors();
  const { toutes, reglees } = useComptes();
  const avenir = toutes.reduce((t, e) => t + e.eur_cents, 0) - reglees.reduce((t, e) => t + e.eur_cents, 0);
  const { profile, partner } = useAuth();
  const { me, partnerId, name } = usePeople();
  const d = debt(toutes, me, partnerId);
  if (!partnerId) return null;
  return (
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View style={{ flexDirection: 'row' }}>
          <Avatar name={profile?.display_name} url={profile?.avatar_url} size={44} />
          <View style={{ marginLeft: -12 }}>
            <Avatar name={partner?.display_name} url={partner?.avatar_url} size={44} color={c.primary} />
          </View>
        </View>
        <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
          <Text variant="heading">{!toutes.length ? 'Rien à partager pour l’instant' : d ? `${name(d.from)} doit ${eur(d.cents)} à ${name(d.to)}` : 'Vous êtes à l’équilibre'}</Text>
          {avenir ? <Text tone="muted">En comptant {eur(avenir)} encore à payer.</Text> : null}
        </View>
      </View>
      {d ? <Button title="C’est remboursé" icon="swap" kind="secondary" small style={{ alignSelf: 'flex-start', backgroundColor: c.surface }} onPress={() => router.push({ pathname: '/depense/nouvelle', params: { remboursement: '1' } })} /> : null}
    </Panel>
  );
}
