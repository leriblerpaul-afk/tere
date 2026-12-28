import { View } from 'react-native';

import { LinkText } from '@/components/ui/Bits';
import { Text } from '@/components/ui/Text';
import type { Source } from '@/data/tables';
import { longDate } from '@/lib/dates';

/** D'où vient l'information, et quand elle a été relue. */
export function Sources({ list, checkedOn }: { list: Source[] | null | undefined; checkedOn?: string | null }) {
  if (!list?.length) return null;
  return (
    <View>
      {checkedOn ? (
        <Text variant="caption" tone="muted">
          Vérifié le {longDate(checkedOn, true)}
        </Text>
      ) : null}
      {list.map((s) => (
        <LinkText key={s.url} title={s.titre} url={s.url} />
      ))}
    </View>
  );
}
