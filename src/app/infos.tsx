import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Sources } from '@/components/preparatifs/Sources';
import { Chips, openUrl, Section, Tag } from '@/components/ui/Bits';
import { Couture } from '@/components/ui/Couture';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ile, ILES } from '@/content/iles';
import { RUBRIQUES, URGENCES } from '@/content/infos';
import { SRC, VERIFIE_LE } from '@/content/sources';
import { useTrip } from '@/data/TripProvider';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

export default function InfosScreen() {
  const c = useColors();
  const { stages } = useTrip();
  const islands = [...new Set(stages.map((s) => s.island))];
  const [island, setIsland] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // Une île choisie : seulement ce qui lui est propre. Sinon, tout, avec le lieu écrit dessus.
  const wanted = (ou?: string) => !island || ou === island || ou === ile(island).archipel;
  const place = (ou: string) => ILES.find((x) => x.id === ou)?.nom ?? ou;
  const list = RUBRIQUES.map((r) => ({ ...r, infos: r.infos.filter((x) => wanted(x.ou)) })).filter((r) => r.infos.length);

  return (
    <SubScreen title="Infos pratiques">
      <Section title="Urgences">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {URGENCES.map((u) => (
            <Pressable key={u.num} accessibilityRole="button" accessibilityLabel={`Appeler le ${u.num}, ${u.titre}. ${u.detail}`} onPress={() => openUrl(`tel:${u.num}`)} style={{ flexGrow: 1, flexBasis: '46%', minHeight: 84, borderRadius: radius.lg, backgroundColor: c.surfaceAlt, padding: spacing.md }}>
              <Text variant="title" tabular style={{ color: c.accent }}>
                {u.num}
              </Text>
              <Text variant="label">{u.titre}</Text>
              <Text variant="caption" tone="muted">
                {u.detail}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text variant="caption" tone="muted">
          Le 112 fonctionne aussi. Dans les petites îles, l’hébergement sait qui appeler en premier.
        </Text>
        <Sources list={[SRC.urgences]} checkedOn={VERIFIE_LE} />
      </Section>
      {islands.length ? <Chips label="Île" allowNone value={island} onChange={setIsland} options={islands.map((x) => ({ value: x, label: ile(x).nom }))} /> : null}
      {island && list.length === 0 ? <Text tone="muted">Rien de particulier pour {ile(island).nom}. Les conseils généraux s’appliquent : touche à nouveau l’île pour les revoir.</Text> : null}
      {list.map((r) => (
        <Section key={r.id} title={r.titre}>
          <View>
            {r.infos.map((x, n) => {
              const key = `${r.id}${x.titre}`;
              const on = open === key;
              return (
                <View key={key}>
                  <Pressable accessibilityRole="button" aria-expanded={on} onPress={() => setOpen(on ? null : key)} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm }}>
                    <Text variant="label" style={{ flex: 1 }}>
                      {x.titre}
                    </Text>
                    {x.ou ? (
                      <View>
                        <Tag text={place(x.ou)} />
                      </View>
                    ) : null}
                    <Icon name={on ? 'chevron-up' : 'chevron-down'} color={c.textMuted} size={20} />
                  </Pressable>
                  {on ? (
                    <View style={{ paddingBottom: spacing.md, gap: spacing.xs }}>
                      <Text selectable>{x.texte}</Text>
                      {x.sources.length ? (
                        <Sources list={x.sources} checkedOn={VERIFIE_LE} />
                      ) : (
                        <Text variant="caption" tone="muted">
                          {x.origine ?? 'Conseil général, sans source officielle : à vérifier sur place.'}
                        </Text>
                      )}
                    </View>
                  ) : null}
                  {n < r.infos.length - 1 ? <Couture /> : null}
                </View>
              );
            })}
          </View>
        </Section>
      ))}
    </SubScreen>
  );
}
