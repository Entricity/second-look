import type { ViewStyle } from 'react-native'

/** The tab bar look, shared by the root tabs and screens that hide and restore it. */
export function tabBarStyleFor({ backgroundColor, isDark }: { backgroundColor: string; isDark: boolean }): ViewStyle {
  return { backgroundColor, borderTopColor: isDark ? '#1F2937' : '#E5E7EB' }
}
