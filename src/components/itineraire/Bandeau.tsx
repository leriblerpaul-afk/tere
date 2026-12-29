import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { CIELS, ETOILES, MONTAGNES, MONTAGNES_LOIN, momentDuJour, positionAstre } from '@/design/ciel';
import { minutesOf } from '@/lib/dates';
import { localAt, TAHITI } from '@/lib/tz';
import { spacing } from '@/theme/themes';

import { Pirogue } from './Pirogue';

/**
 * Bandeau d'accueil : le ciel suit l'heure réelle de l'île, en aplats superposés.
 * `children` se pose sur le ciel, `lagoon` sur l'eau.
 */
export function Bandeau({ now, tz = TAHITI, children, lagoon, right, approche }: { now: Date; tz?: string; /** Avant le départ, de 0 (loin) à 1 : l'île grandit et la pirogue avance vers elle. */ approche?: number; children: (ink: string) => ReactNode; lagoon: (ink: string) => ReactNode; right?: (ink: string) => ReactNode }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const minutes = minutesOf(localAt(tz, now).slice(11));
  const s = CIELS[momentDuJour(minutes)];
  const astre = positionAstre(minutes);
  const w = Math.max(320, width);
  const sceneH = 96;
  const k = Math.max(1, w / 360);
  // L'astre reste à droite du texte et ne sort jamais du ciel.
  const x = w * (0.62 + 0.3 * astre.x);
  const y = sceneH - 14 - astre.y * 62;
  // Vue de loin, l'île est petite à l'horizon ; elle grandit autour d'un point à droite du texte.
  const taille = approche === undefined ? 1 : 0.34 + 0.66 * approche;
  const ancre = w * 0.74;
  return (
    <View style={{ backgroundColor: s.ciel }}>
      <View style={{ paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.lg, width: '100%', maxWidth: 720, alignSelf: 'center', zIndex: 2 }}>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: 2 }}>{children(s.texte)}</View>
          {right?.(s.texte)}
        </View>
      </View>
      <View style={{ height: sceneH, marginTop: -8 }} aria-hidden importantForAccessibility="no-hide-descendants">
        <Svg width={w} height={sceneH} style={{ overflow: 'visible' }}>
          {s.etoiles ? ETOILES.filter(([a, b]) => a > 235 || b > 40).map(([a, b, r]) => <Circle key={`${a}`} cx={(a / 360) * w} cy={b - 30} r={r * 0.8} fill={s.astre} opacity={0.9} />) : null}
          <Circle cx={x} cy={y} r={34} fill={s.halo} />
          <Circle cx={x} cy={y} r={20} fill={s.astre} />
          <G transform={`translate(${ancre * (1 - taille)} ${sceneH - 150 * k * taille}) scale(${k * taille})`}>
            <Path d={MONTAGNES_LOIN} fill={s.montagneLoin} />
            <Path d={MONTAGNES} fill={s.montagne} />
          </G>
        </Svg>
        {approche === undefined ? null : <Pirogue x={w * (0.05 + 0.4 * approche)} coque={s.etoiles ? '#F3E7C8' : '#3B1D14'} oiseaux={approche > 0.9} />}
      </View>
      <View style={{ backgroundColor: s.lagon }}>
        <Svg width={w} height={10} accessible={false}>
          <Rect width={w} height={10} fill={s.lagon} />
          <Line x1={0} y1={7} x2={w} y2={7} stroke={s.recif} strokeWidth={2.4} strokeDasharray="13 8" />
        </Svg>
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.xs, width: '100%', maxWidth: 720, alignSelf: 'center' }}>{lagoon('#FBF6EC')}</View>
      </View>
    </View>
  );
}
