import '../global.css'
// Defines the background watch task. It has to load at startup, before Android asks to run it.
import '@/features/watch/data-access/watch-task'

import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import { getFocusedRouteNameFromRoute } from 'expo-router/react-navigation'

import { AppEffects } from '@/features/core/app-effects'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { tabBarStyleFor } from '@/features/shell/data-access/tab-bar-style'
import { useTheme } from '@/features/shell/data-access/use-theme'

export default function Layout() {
  return (
    <AppProviders>
      <AppEffects />
      <AppTabs />
    </AppProviders>
  )
}

function AppTabs() {
  const { backgroundColor, isDark, mutedColor, tintColor } = useTheme()

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        sceneStyle: { backgroundColor },
        tabBarActiveTintColor: tintColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        // The QR scanner is full screen: no tab bar while it is the focused screen.
        tabBarStyle:
          getFocusedRouteNameFromRoute(route) === 'scan' ? { display: 'none' } : tabBarStyleFor({ backgroundColor, isDark }),
      })}
    >
      <Tabs.Screen
        name="(check)"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'shield-checkmark' : 'shield-checkmark-outline'} size={size} />
          ),
          title: 'Check',
        }}
      />
      <Tabs.Screen
        name="watchlist"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'eye' : 'eye-outline'} size={size} />
          ),
          title: 'Watchlist',
        }}
      />
      <Tabs.Screen
        name="(wallet)"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'wallet' : 'wallet-outline'} size={size} />
          ),
          title: 'Wallet',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'settings' : 'settings-outline'} size={size} />
          ),
          title: 'Settings',
        }}
      />
    </Tabs>
  )
}
