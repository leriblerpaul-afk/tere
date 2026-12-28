import { View } from 'react-native';

import { LinkText, Panel } from '@/components/ui/Bits';
import { Text } from '@/components/ui/Text';
import { VERIFIE_LE } from '@/content/sources';
import { useTrip } from '@/data/TripProvider';
import { bagLimits, REPERE_BAGAGE } from '@/domain/tasks';
import { longDate } from '@/lib/dates';

/** Poids à ne pas dépasser : celui du transport le plus strict du voyage. */
export function Poids() {
  const { items } = useTrip();
  const { limits, unknown, strictest } = bagLimits(items);
  const none = limits.length === 0;
  const soute = none ? REPERE_BAGAGE : strictest.soute;
  const cabine = none ? REPERE_BAGAGE : strictest.cabine;
  const shown = none ? [REPERE_BAGAGE] : limits;
  const sources = [...new Map(shown.flatMap((l) => l.sources).map((s) => [s.url, s])).values()];
  return (
    <Panel>
      <Text variant="heading">{[soute ? `${soute.soute} kg en soute` : null, cabine ? `${cabine.cabine} kg en cabine` : null].filter(Boolean).join(', ')}</Text>
      <Text>{none ? 'C’est la règle d’Air Tahiti, la compagnie entre les îles. Ajoute vos trajets à l’itinéraire pour avoir la bonne limite.' : `Par personne, d’après vos transports les plus stricts.`}</Text>
      {limits.length > 1 || limits.some((l) => l.note) ? (
        <View>
          {limits.map((l) => (
            <Text key={l.carrier} variant="caption" tone="muted">
              {l.carrier} : {[l.soute !== null ? `${l.soute} kg en soute` : null, l.cabine !== null ? `${l.cabine} kg en cabine` : null].filter(Boolean).join(', ')}. {l.note ?? ''}
            </Text>
          ))}
        </View>
      ) : null}
      {unknown.length ? <Text tone="danger">Limite à vérifier : {unknown.map((i) => i.title).join(', ')}.</Text> : null}
      {sources.length ? (
        <View>
          <Text variant="caption" tone="muted">
            Vérifié le {longDate(VERIFIE_LE, true)}
          </Text>
          {sources.map((s) => (
            <LinkText key={s.url} title={s.titre} url={s.url} />
          ))}
        </View>
      ) : null}
    </Panel>
  );
}
