import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Motif } from '@/components/Motif';
import { Text } from '@/components/ui/Text';
import { EMOJI_THEME } from '@/content/emojis';
import { ile } from '@/content/iles';
import { THEMES_TACHES } from '@/domain/exchange';
import { progress, type AnyTask, type FamilleTaches } from '@/domain/tasks';
import { radius, spacing } from '@/theme/themes';

/** Un pan de tissu par famille de tâches : on le touche, sa liste s'ouvre dessous, rangée par thème. */
export function Famille({ f, tasks, lignes }: { f: FamilleTaches; tasks: AnyTask[]; lignes: (t: AnyTask[]) => ReactNode }) {
  const [on, setOn] = useState(false);
  const { fond, encre, motif } = ile(f.tissu);
  const p = progress(tasks);
  const fini = p.done === p.total;
  const themes = f.themes.map((k) => ({ k, list: tasks.filter((t) => t.theme === k) })).filter((x) => x.list.length);
  return (
    <View style={{ gap: spacing.md }}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={on}
        accessibilityLabel={`${f.titre}, ${p.done} sur ${p.total}`}
        onPress={() => setOn(!on)}
        style={({ pressed }) => ({ backgroundColor: fond, borderRadius: radius.lg, overflow: 'hidden', padding: spacing.lg, gap: spacing.md, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ position: 'absolute', right: -46, top: -34, opacity: 0.22 }} aria-hidden importantForAccessibility="no-hide-descendants">
          <Motif id={motif} fond={fond} encre={encre} size={170} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 38, lineHeight: 48 }}>
            {f.emoji}
          </Text>
          <View style={{ flex: 1 }}>
            <Text variant="heading" style={{ color: encre }}>
              {f.titre}
            </Text>
            <Text style={{ color: encre }}>{fini ? 'Tout est fait !' : f.sous}</Text>
          </View>
          <Icon name={on ? 'chevron-up' : 'chevron-down'} color={encre} size={22} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View style={{ flex: 1, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: encre, backgroundColor: fond, overflow: 'hidden' }}>
            <View style={{ width: `${(100 * p.done) / Math.max(1, p.total)}%`, height: '100%', backgroundColor: encre }} />
          </View>
          <Text variant="label" tabular style={{ color: encre }}>
            {p.done} / {p.total}
          </Text>
        </View>
      </Pressable>
      {on
        ? themes.map(({ k, list }) => (
            <View key={k} style={{ gap: spacing.xs }}>
              {themes.length > 1 ? (
                <Text variant="subheading" accessibilityRole="header">
                  {EMOJI_THEME[k]} {THEMES_TACHES[k]}
                </Text>
              ) : null}
              {lignes(list)}
            </View>
          ))
        : null}
    </View>
  );
}
