import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Sources } from '@/components/preparatifs/Sources';
import { Tissu } from '@/components/Tissu';
import { Chips, Section, Tag } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Couture } from '@/components/ui/Couture';
import { TabScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ASTUCES, ASTUCES_LE, ESSENTIEL, type Astuce } from '@/content/astuces';
import { ile } from '@/content/iles';
import { useTrip } from '@/data/TripProvider';
import { astucesDuVoyage, lieu } from '@/domain/astuces';
import { plural } from '@/lib/dates';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

export default function AstucesScreen() {
  const { stages } = useTrip();
  const [theme, setTheme] = useState<string | null>(null);
  const [tout, setTout] = useState(false);
  const { themes, ailleurs } = astucesDuVoyage(stages.map((s) => s.island), theme, tout);
  return (
    <TabScreen title="Astuces">
      <Chips label="Thème" allowNone value={theme} onChange={setTheme} options={ASTUCES.map((t) => ({ value: t.id, label: t.titre }))} />
      {theme ? null : <Essentiel />}
      {themes.map((t) => (
        <Section key={t.id} title={t.titre}>
          <View>
            {t.astuces.map((x, n) => (
              <Ligne key={x.titre} astuce={x} last={n === t.astuces.length - 1} />
            ))}
          </View>
        </Section>
      ))}
      {ailleurs ? <Button title={tout ? 'Seulement nos îles' : `Voir aussi les autres îles (${plural(ailleurs, 'astuce')})`} kind="secondary" small onPress={() => setTout(!tout)} /> : null}
      <Text variant="caption" tone="muted">
        Ces usages viennent d’habitants, de voyageurs et de services officiels. Ils changent d’une île et d’une famille à l’autre : dans le doute, regarde faire et demande. Touche une astuce pour voir ses sources.
      </Text>
    </TabScreen>
  );
}

function Essentiel() {
  const t = ile('moorea');
  return (
    <Tissu island="moorea" motif={150}>
      <Text variant="heading" accessibilityRole="header" style={{ color: t.encre, marginBottom: spacing.xs }}>
        Avant d’atterrir
      </Text>
      {ESSENTIEL.map((x) => (
        <Text key={x} style={{ color: t.encre, marginTop: spacing.xs }}>
          {x}
        </Text>
      ))}
    </Tissu>
  );
}

function Ligne({ astuce, last }: { astuce: Astuce; last: boolean }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${astuce.titre}. ${astuce.texte}`} accessibilityHint="Affiche les sources" aria-expanded={open} onPress={() => setOpen(!open)} style={({ pressed }) => ({ gap: spacing.xs, paddingVertical: spacing.md, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Text variant="subheading" style={{ flex: 1 }}>
            {astuce.titre}
          </Text>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} color={c.textMuted} size={20} />
        </View>
        {astuce.ou ? <Tag text={lieu(astuce.ou)} /> : null}
        <Text>{astuce.texte}</Text>
      </Pressable>
      {open ? (
        <View style={{ paddingBottom: spacing.sm }}>
          <Sources list={astuce.sources} checkedOn={ASTUCES_LE} />
        </View>
      ) : null}
      {last ? null : <Couture />}
    </View>
  );
}
