import { memo } from 'react';
import type { ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { ile } from '@/content/iles';
import { motifPaths, type MotifId } from '@/design/motifs';

interface MotifProps {
  id: MotifId;
  fond: string;
  encre: string;
  size: number;
  /** Points de couture autour de la découpe. */
  cousu?: boolean;
  /** Tissu de fond (sinon transparent, à poser sur la bonne couleur). */
  tissu?: boolean;
  style?: ViewStyle;
}

/** Découpe tīfaifai en deux couleurs. */
export const Motif = memo(function Motif({ id, fond, encre, size, cousu, tissu, style }: MotifProps) {
  const p = motifPaths(id);
  return (
    <Svg width={size} height={size} viewBox="-112 -112 224 224" accessible={false} style={[tissu ? { backgroundColor: fond } : null, style]}>
      {cousu ? (
        <G strokeLinejoin="round" fill="none">
          <Path d={p.forme} stroke={encre} strokeWidth={9} strokeDasharray="3.4 3" opacity={0.6} />
          <Path d={p.forme} stroke={fond} strokeWidth={7.4} />
        </G>
      ) : null}
      <Path d={p.forme} fill={encre} />
      <Path d={p.coupes} fill={fond} />
    </Svg>
  );
});

/** Carré de tissu aux couleurs d'une île : l'illustration quand il n'y a pas de photo. */
export function MotifIle({ island, size, style }: { island: string; size: number; style?: ViewStyle }) {
  const i = ile(island);
  return <Motif id={i.motif} fond={i.fond} encre={i.encre} size={size} tissu style={style} />;
}
