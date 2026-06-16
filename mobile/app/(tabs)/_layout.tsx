import { Tabs, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/store/auth.store';

export default function TabLayout() {
  const { user } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!user) router.replace('/login');
  }, [user]);

  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: '#1e40af',
      tabBarInactiveTintColor: '#94a3b8',
      tabBarStyle: { backgroundColor: 'white', borderTopColor: '#e2e8f0' },
      headerStyle: { backgroundColor: '#1e40af' },
      headerTintColor: 'white',
    }}>
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="home" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="picking"
        options={{
          title: 'Order Picking',
          tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="package-variant" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="deliveries"
        options={{
          title: 'Deliveries',
          tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="truck-delivery" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="account" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
