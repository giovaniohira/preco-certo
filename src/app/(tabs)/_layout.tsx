import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';

import { c } from '@/theme';

type Name = keyof typeof Ionicons.glyphMap;
// filled icon when the tab is active, outline otherwise
const icon = (on: Name, off: Name) =>
  function TabIcon({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
    return <Ionicons name={focused ? on : off} color={color as string} size={size} />;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: c.bg },
        headerShadowVisible: false,
        headerTitleStyle: { color: c.text, fontWeight: '700' },
        sceneStyle: { backgroundColor: c.bg },
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.faint,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line },
        // own Text: the default 10px label gets its descenders clipped on web
        tabBarLabel: ({ color, children }) => <Text style={{ color: color as string, fontSize: 11, lineHeight: 14, fontWeight: '600' }}>{children}</Text>,
      }}>
      <Tabs.Screen name="index" options={{ title: 'Gastos', tabBarIcon: icon('pie-chart', 'pie-chart-outline') }} />
      <Tabs.Screen name="scan" options={{ title: 'Escanear', tabBarIcon: icon('qr-code', 'qr-code-outline') }} />
      <Tabs.Screen name="alerts" options={{ title: 'Alertas', tabBarIcon: icon('trending-up', 'trending-up-outline') }} />
      <Tabs.Screen name="stores" options={{ title: 'Mercados', tabBarIcon: icon('storefront', 'storefront-outline') }} />
    </Tabs>
  );
}
