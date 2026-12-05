import { Tabs } from 'expo-router';
import { ClipboardList, CreditCard, Home, Menu, Package } from 'lucide-react-native';

import { useCan } from '@/features/auth/store';
import { colors, fonts } from '@/theme';

// Bottom tabs replace SidebarNav (PLAN.md §2); secondary items live under "More".
// Tabs the role cannot use are hidden with href:null (Doc 2 §8.1, P-03 slice 3b).
// "more" is always visible: it holds self-service (pin, devices, activity) that
// every role needs, and manager-only items inside it are gated by RequireCapability.
export default function TabsLayout() {
  const canDashboard = useCan('dashboard.ops');
  const canOrders = useCan('orders.view');
  const canPos = useCan('pos.sell');
  const canInventory = useCan('inventory.view');
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.gray500,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Dashboard', href: canDashboard ? undefined : null, tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', href: canOrders ? undefined : null, tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} /> }} />
      <Tabs.Screen name="pos" options={{ title: 'POS', href: canPos ? undefined : null, tabBarIcon: ({ color, size }) => <CreditCard color={color} size={size} /> }} />
      <Tabs.Screen name="inventory" options={{ title: 'Inventory', href: canInventory ? undefined : null, tabBarIcon: ({ color, size }) => <Package color={color} size={size} /> }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: ({ color, size }) => <Menu color={color} size={size} /> }} />
    </Tabs>
  );
}