import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { ColorValue } from 'react-native';

import { SyncBadge } from '@/components/SyncBadge';
import { IconName } from '@/components/ui';
import { useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';

const icon =
  (name: IconName) =>
  ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={color as string} size={size} />;

export default function TabsLayout() {
  const C = useColors();
  const { settings } = useStore();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.muted,
        headerStyle: { backgroundColor: C.card },
        headerTitleStyle: { fontWeight: '700' },
        sceneStyle: { backgroundColor: C.bg },
        headerRight: () => <SyncBadge />,
      }}>
      <Tabs.Screen name="index" options={{ title: 'Calendar', headerTitle: settings.businessName, tabBarIcon: icon('calendar') }} />
      <Tabs.Screen name="bills" options={{ title: 'Bills', tabBarIcon: icon('receipt') }} />
      <Tabs.Screen name="money" options={{ title: 'Money', tabBarIcon: icon('wallet') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
