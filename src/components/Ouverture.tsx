import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useColors } from '@/theme/ThemeProvider';

import { Motif } from './Motif';

/** Une seule fois par lancement. */
let jouee = false;

/**
 * Ouverture de l'app : le motif se déplie, puis le tissu s'écarte sur l'itinéraire déjà prêt dessous.
 * Moins d'une seconde, et on peut déjà toucher l'écran : rien n'attend la fin.
 */
export function Ouverture() {
  const c = useColors();
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [visible, setVisible] = useState(() => !jouee);
  const pli = useSharedValue(0);
  const rideau = useSharedValue(0);
  useEffect(() => {
    if (!visible) return;
    jouee = true;
    const fin = () => setVisible(false);
    pli.set(withTiming(1, { duration: reduced ? 1 : 420, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }));
    rideau.set(
      withDelay(
        reduced ? 60 : 470,
        withTiming(1, { duration: reduced ? 180 : 360, easing: Easing.bezier(0.5, 0, 0.3, 1) }, () => {
          scheduleOnRN(fin);
        }),
      ),
    );
    // iOS peut suspendre les animations au retour de Google : le rideau s'enlève quand même.
    const secours = setTimeout(fin, 1600);
    return () => clearTimeout(secours);
  }, [visible, reduced, pli, rideau]);

  const size = Math.min(width * 0.8, 340);
  const gauche = useAnimatedStyle(() => (reduced ? { opacity: 1 - rideau.value } : { transform: [{ translateX: (-width / 2) * rideau.value }, { rotate: `${-5 * rideau.value}deg` }] }));
  const droite = useAnimatedStyle(() => (reduced ? { opacity: 1 - rideau.value } : { transform: [{ translateX: (width / 2 + 2) * rideau.value }, { rotate: `${5 * rideau.value}deg` }] }));
  const deplie = useAnimatedStyle(() => ({ transform: [{ scaleX: 0.02 + 0.98 * pli.value }, { scaleY: 0.4 + 0.6 * pli.value }] }));
  if (!visible) return null;
  const pan = (cote: 'g' | 'd') => (
    <Animated.View style={[{ position: 'absolute', top: -40, bottom: -40, width: width / 2 + 1, overflow: 'hidden', backgroundColor: c.background, [cote === 'g' ? 'left' : 'right']: 0 }, cote === 'g' ? gauche : droite]}>
      <Animated.View style={[{ position: 'absolute', top: height / 2 + 40 - size / 2, [cote === 'g' ? 'right' : 'left']: -size / 2 + (cote === 'g' ? 1 : 1) }, deplie]}>
        <Motif id="tiare" fond={c.background} encre={c.accent} size={size} cousu />
      </Animated.View>
    </Animated.View>
  );
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      {pan('g')}
      {pan('d')}
    </View>
  );
}
