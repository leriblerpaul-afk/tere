import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { EMOJIS_PROPOSES } from '@/content/emojis';
import { lireEmoji } from '@/domain/categories';
import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

/** Des emojis à toucher, et un champ pour n'importe quel autre avec le clavier du téléphone. */
export function ChoixEmoji({ value, onChange }: { value: string | null; onChange: (e: string) => void }) {
  const c = useColors();
  const [texte, setTexte] = useState('');
  return (
    <View style={{ gap: spacing.md }}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Emoji" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
        {[...new Set([...(value ? [value] : []), ...EMOJIS_PROPOSES])].map((e) => (
          <Pressable
            key={e}
            accessibilityRole="radio"
            aria-checked={e === value}
            accessibilityLabel={e}
            onPress={() => {
              tick();
              onChange(e);
            }}
            style={{ width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: e === value ? c.primary : 'transparent', backgroundColor: e === value ? c.surfaceAlt : 'transparent' }}>
            <Text maxFontSizeMultiplier={1} style={{ fontSize: 26, lineHeight: 34 }}>
              {e}
            </Text>
          </Pressable>
        ))}
      </View>
      <TextField
        label="Un autre emoji"
        placeholder="Tape-le avec ton clavier"
        value={texte}
        onChangeText={(t) => {
          const e = lireEmoji(t);
          setTexte(e ?? '');
          if (e) onChange(e);
        }}
        autoCorrect={false}
      />
    </View>
  );
}
