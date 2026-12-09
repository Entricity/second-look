import { Linking, Pressable, Text, View } from 'react-native'

import { formatUsd, shortAddress } from '@/shared/num'
import type { HolderRow } from '@/shared/types'

export function HoldersCard({ holders }: { holders: HolderRow[] }) {
  const max = Math.max(...holders.map((h) => h.percent ?? 0), 1)
  return (
    <View className="gap-2 rounded-3xl bg-neutral-100 p-4 dark:bg-neutral-900">
      <Text className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
        Top holders
      </Text>
      {holders.slice(0, 10).map((h) => (
        <Pressable
          accessibilityHint="Opens the wallet on Solscan"
          accessibilityLabel={`Holder ${h.rank}, ${h.percent?.toFixed(2) ?? '?'} percent`}
          className="gap-1"
          key={h.address}
          onPress={() => void Linking.openURL(`https://solscan.io/account/${h.address}`)}
        >
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-neutral-700 dark:text-neutral-200">
              {h.rank}. {h.label && !/^Wallet \d+$/.test(h.label) ? h.label : shortAddress(h.address)}
            </Text>
            <Text className="text-sm font-semibold text-neutral-900 dark:text-white">
              {h.percent === null ? '—' : `${h.percent.toFixed(2)}%`}
              {h.valueUsd !== null ? <Text className="font-normal text-neutral-500"> · {formatUsd(h.valueUsd)}</Text> : null}
            </Text>
          </View>
          <View className="h-1.5 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
            <View
              className="h-1.5 rounded-full"
              style={{ backgroundColor: '#8B5CF6', width: `${Math.max(2, ((h.percent ?? 0) / max) * 100)}%` }}
            />
          </View>
        </Pressable>
      ))}
    </View>
  )
}
