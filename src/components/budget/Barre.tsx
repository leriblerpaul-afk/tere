import { View } from 'react-native';

import type { BudgetLine } from '@/domain/budget';
import { useColors } from '@/theme/ThemeProvider';

/** Une seule teinte, trois forces : payé, engagé, prévu. Le trait marque le budget visé. */
export function Barre({ line, max, target, height = 14 }: { line: BudgetLine; max: number; target?: number | null; height?: number }) {
  const c = useColors();
  const pct = (n: number) => `${max > 0 ? Math.min(100, (n / max) * 100) : 0}%` as const;
  const seg = (n: number, opacity: number) => (n > 0 ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: pct(n), minWidth: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: c.primary, opacity }} /> : null);
  return (
    <View style={{ height: height + 6, justifyContent: 'center' }} aria-hidden importantForAccessibility="no-hide-descendants">
      <View style={{ height, backgroundColor: c.surfaceAlt, borderRadius: 4, overflow: 'hidden' }}>
        {seg(line.prevu, 0.28)}
        {seg(line.engage, 0.42)}
        {seg(line.paye, 1)}
      </View>
      {target ? <View style={{ position: 'absolute', left: pct(target), marginLeft: -3, width: 3, top: 0, bottom: 0, backgroundColor: c.text }} /> : null}
    </View>
  );
}

/** Repère d'une force de teinte, à côté de son libellé. */
export function Repere({ force }: { force: 'paye' | 'engage' | 'prevu' }) {
  const c = useColors();
  return <View style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: c.primary, opacity: { paye: 1, engage: 0.58, prevu: 0.28 }[force] }} />;
}
