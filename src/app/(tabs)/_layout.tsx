import { Tabs } from 'expo-router/js-tabs';

import { RappelsSync } from '@/components/preparatifs/Rappels';
import { TabBar } from '@/components/TabBar';
import { useColors } from '@/theme/ThemeProvider';

export default function TabsLayout() {
  const c = useColors();
  return (
    <>
      <RappelsSync />
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.background } }}>
      <Tabs.Screen name="itineraire" />
      <Tabs.Screen name="idees" />
      <Tabs.Screen name="budget" />
      <Tabs.Screen name="preparatifs" />
    </Tabs>
    </>
  );
}
