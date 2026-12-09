import Ionicons from '@expo/vector-icons/Ionicons'
import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'

import { LevelBadge } from '@/features/scan/ui/level-badge'
import { TokenLogo } from '@/features/scan/ui/token-logo'
import type { Level } from '@/shared/types'

export function TokenRow({
  imageUrl,
  level,
  onPress,
  right,
  subtitle,
  symbol,
  title,
}: {
  imageUrl: string | null
  level: Level
  onPress: () => void
  right?: ReactNode
  subtitle?: string
  symbol: string
  title: string
}) {
  return (
    <Pressable
      accessibilityLabel={`${title}. ${subtitle ?? ''}`}
      accessibilityRole="button"
      className="flex-row items-center gap-3 py-2.5 active:opacity-70"
      onPress={onPress}
    >
      <TokenLogo symbol={symbol} uri={imageUrl} />
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-neutral-900 dark:text-white" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text className="text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? <LevelBadge level={level} />}
      <Ionicons color="#9CA3AF" name="chevron-forward" size={18} />
    </Pressable>
  )
}
