import { ScrollView, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { LinkText } from '@/components/ui/Bits';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { SRC } from '@/content/sources';
import { ciel, normale, phrase, previsible } from '@/domain/meteo';
import { dayOf, daysBetween, shortDate, weekday } from '@/lib/dates';
import { METEO_CREDIT, useMeteo } from '@/lib/meteo';
import { localAt } from '@/lib/tz';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

/** Météo d'une étape : la prévision si elle existe, sinon ce qui est habituel, dit comme tel. */
export function MeteoEtape({ island, from, to, now }: { island: string; from: string; to: string; now: Date }) {
  const c = useColors();
  const today = dayOf(localAt(ile(island).tz, now));
  const r = useMeteo(island, previsible(from, to, today));
  const jours = r?.jours.filter((j) => j.day >= from && j.day <= to && j.day >= today) ?? [];
  const n = normale(island, from, to);
  const reste = to >= today && jours.length <= daysBetween(from < today ? today : from, to);
  if (!jours.length && !(n && reste)) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      {jours.length ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.lg, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}>
            {jours.map((j) => (
              <View key={j.day} accessible role="img" aria-label={`${weekday(j.day)} ${shortDate(j.day)} : ${phrase(j)}`} style={{ minWidth: 78, alignItems: 'center', gap: 2, padding: spacing.sm, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
                <Text variant="caption">{weekday(j.day).slice(0, 3)}. {Number(j.day.slice(8))}</Text>
                <Icon name={ciel(j.code).icon} color={c.primary} size={26} />
                <Text variant="label" tabular>
                  {j.max}°
                </Text>
                <Text variant="caption" tone="muted" tabular>
                  {j.pluie === null ? `${j.min}°` : `pluie ${j.pluie} %`}
                </Text>
              </View>
            ))}
          </ScrollView>
          <LinkText title={`${METEO_CREDIT.titre}, le ${shortDate(dayOf(localAt('Europe/Paris', new Date(r!.at))))}`} url={METEO_CREDIT.url} />
        </>
      ) : null}
      {n && reste ? (
        <View style={{ borderRadius: radius.md, backgroundColor: c.surfaceAlt, padding: spacing.md }}>
          <Text variant="label">{n.titre}</Text>
          <Text>{n.texte}</Text>
          <Text variant="caption" tone="muted">
            Moyennes relevées à {n.station}, pas une prévision. {jours.length ? '' : 'La vraie météo arrive ici deux semaines avant.'}
          </Text>
          <LinkText title={SRC.climat.titre} url={SRC.climat.url} />
        </View>
      ) : null}
    </View>
  );
}

/** Le temps du jour, en quelques mots, dans le bandeau. */
export function MeteoDuJour({ island, day, ink }: { island: string; day: string; ink: string }) {
  const j = useMeteo(island, true)?.jours.find((x) => x.day === day);
  if (!j) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name={ciel(j.code).icon} color={ink} size={19} />
      <Text variant="caption" style={{ color: ink }}>
        {phrase(j)}
      </Text>
    </View>
  );
}
