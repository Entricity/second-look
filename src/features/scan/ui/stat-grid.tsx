import { Text, View } from 'react-native'

import { formatAge, formatCount, formatPct, formatUsd } from '@/shared/num'
import type { TokenReport } from '@/shared/types'

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <View className="w-1/2 p-1.5">
      <View className="gap-0.5 rounded-2xl bg-neutral-100 px-3 py-2.5 dark:bg-neutral-900">
        <Text className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{label}</Text>
        <Text
          className="text-lg font-bold text-neutral-900 dark:text-white"
          numberOfLines={1}
          style={tone ? { color: tone === 'up' ? '#16A34A' : '#DC2626' } : undefined}
        >
          {value}
        </Text>
      </View>
    </View>
  )
}

const tone = (n: number | null) => (n === null ? undefined : n >= 0 ? 'up' : 'down')

export function StatGrid({ report }: { report: TokenReport }) {
  return (
    <View className="-m-1.5 flex-row flex-wrap">
      <Stat label="Price" value={formatUsd(report.priceUsd, { compact: false })} />
      <Stat label="Last hour / 24h" tone={tone(report.priceChange1h)} value={`${formatPct(report.priceChange1h)} / ${formatPct(report.priceChange24h)}`} />
      <Stat label="Liquidity" value={formatUsd(report.liquidityUsd)} />
      <Stat label="24h volume" value={formatUsd(report.volume24hUsd)} />
      <Stat label="Market cap" value={formatUsd(report.marketCapUsd ?? report.fdvUsd)} />
      <Stat label="Holders" value={formatCount(report.holdersCount)} />
      <Stat label="Top 10 wallets" value={report.top10Percent === null ? '—' : `${report.top10Percent.toFixed(1)}%`} />
      <Stat label="Oldest pool" value={formatAge(report.oldestPoolAgeHours)} />
    </View>
  )
}
