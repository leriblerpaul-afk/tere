import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/Icon';
import { useData } from '@/data/DataProvider';
import { likeId } from '@/domain/ideas';
import { tick } from '@/lib/haptics';
import { usePeople } from '@/providers/AuthProvider';
import { useColors } from '@/theme/ThemeProvider';

/** Un cœur par personne. Deux cœurs : l'idée remonte. */
export function CoeurButton({ itemId, hearts, title }: { itemId: string; hearts: string[]; title: string }) {
  const c = useColors();
  const { store } = useData();
  const { me, partnerId, name } = usePeople();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const mine = hearts.includes(me);
  const theirs = !!partnerId && hearts.includes(partnerId);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: mine }}
      accessibilityLabel={`Coup de cœur pour ${title}${theirs ? `, ${name(partnerId)} aime déjà` : ''}`}
      onPress={() => {
        tick();
        scale.set(withSequence(withTiming(1.25, { duration: 110 }), withTiming(1, { duration: 160 })));
        store.save('tere_likes', [{ id: likeId(itemId, me), item_id: itemId, user_id: me, deleted_at: mine ? new Date().toISOString() : null }]);
      }}
      style={{ minWidth: 48, height: 48, borderRadius: 24, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }}>
      <Animated.View style={[{ flexDirection: 'row' }, style]}>
        <Icon name={mine ? 'heart' : 'heart-outline'} color={c.accent} size={26} />
        {theirs ? (
          <View style={{ marginLeft: -9 }}>
            <Icon name="heart" color={c.primary} size={26} />
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}
