import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Row } from '@/components/ui/Bits';
import { Text } from '@/components/ui/Text';
import type { Alert } from '@/domain/guards';
import { plural } from '@/lib/dates';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

/** Garde-fous : une ligne discrète, qui s'ouvre pour dire quoi vérifier. */
export function Alertes({ alerts, open: start = false }: { alerts: Alert[]; open?: boolean }) {
  const c = useColors();
  const [open, setOpen] = useState(start);
  if (alerts.length === 0) return null;
  return (
    <View style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.lg, paddingHorizontal: spacing.lg }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Icon name="warning" color={c.text} size={22} />
        <Text variant="label" style={{ flex: 1 }}>
          {plural(alerts.length, 'point')} à vérifier
        </Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={c.textMuted} size={20} />
      </Pressable>
      {open
        ? alerts.map((a, i) => (
            <Row
              key={a.id}
              title={a.text}
              last={i === alerts.length - 1}
              onPress={a.itemId ? () => router.push({ pathname: '/element/[id]', params: { id: a.itemId! } }) : a.stageId ? () => router.push({ pathname: '/etape/[id]', params: { id: a.stageId! } }) : undefined}
            />
          ))
        : null}
    </View>
  );
}
