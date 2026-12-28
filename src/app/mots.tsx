import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Chips, LinkText } from '@/components/ui/Bits';
import { Couture } from '@/components/ui/Couture';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { SITUATIONS, SOURCES_REO } from '@/content/mots';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

export default function MotsScreen() {
  const c = useColors();
  const [cat, setCat] = useState(SITUATIONS[1].id);
  const [open, setOpen] = useState<string | null>(null);
  const s = SITUATIONS.find((x) => x.id === cat)!;
  return (
    <SubScreen title="Mots du voyage">
      <Chips label="Situation" value={cat} onChange={(v) => v && setCat(v)} options={SITUATIONS.map((x) => ({ value: x.id, label: x.titre }))} />
      <View>
        {s.phrases.map((p, n) => {
          const on = open === p.reo;
          return (
            <View key={p.reo}>
              <Pressable accessibilityRole="button" aria-expanded={on} onPress={() => setOpen(on ? null : p.reo)} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Text variant="subheading" style={{ color: c.primary }}>
                    {p.reo}
                  </Text>
                  <Text>{p.fr}</Text>
                </View>
                <Icon name={on ? 'chevron-up' : 'chevron-down'} color={c.textMuted} size={18} />
              </Pressable>
              {on ? (
                <View style={{ paddingBottom: spacing.md, gap: spacing.xs }}>
                  {p.note ? <Text>{p.note}</Text> : null}
                  {p.deduit ? <Text variant="caption" tone="muted">Phrase adaptée de la source, à confirmer sur place.</Text> : null}
                  {p.sources.map((x) => (
                    <View key={x.src + x.ref}>
                      <LinkText title={SOURCES_REO[x.src].titre} url={SOURCES_REO[x.src].url} />
                      <Text variant="caption" tone="muted">
                        {x.ref}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {n < s.phrases.length - 1 ? <Couture /> : null}
            </View>
          );
        })}
      </View>
    </SubScreen>
  );
}
