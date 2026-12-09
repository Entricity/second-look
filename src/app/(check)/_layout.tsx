import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

export default function CheckLayout() {
  const { foregroundColor, navigationHeaderOptions, tintColor } = useTheme()

  return (
    <Stack screenOptions={{ gestureEnabled: true, ...navigationHeaderOptions }}>
      <Stack.Screen
        name="index"
        options={{
          headerTitle: () => (
            <ShellUiHeaderTitle foregroundColor={foregroundColor} icon="shield-checkmark" tintColor={tintColor} title="Second Look" />
          ),
          title: 'Check',
        }}
      />
      <Stack.Screen name="token/[address]" options={{ title: 'Token check' }} />
      <Stack.Screen name="scan" options={{ animation: 'fade', headerShown: false, presentation: 'fullScreenModal' }} />
    </Stack>
  )
}
