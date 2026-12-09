import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'

import { useWalletReport } from '@/features/scan/data-access/use-scan-queries'
import { CoinGeckoAttribution } from '@/features/scan/ui/attribution'
import { TokenRow } from '@/features/scan/ui/token-row'
import { formatUsd } from '@/shared/num'
import type { WalletHolding } from '@/shared/types'

function holdingSubtitle(h: WalletHolding) {
  const bal = h.balance !== null ? `${h.balance >= 1000 ? h.balance.toLocaleString('en-US', { maximumFractionDigits: 0 }) : h.balance.toPrecision(4)} ${h.symbol}` : h.symbol
  return `${bal} · ${h.quickReason}`
}

/** Every token in the wallet with a quick read, plus the wallet's PnL. Uses CoinGecko's Analyst wallet endpoints via the proxy. */
export function WalletFeatureCheckup({ address }: { address: string }) {
  const router = useRouter()
  const report = useWalletReport(address)
  const open = (a: string) => router.push({ params: { address: a, kind: 'token' }, pathname: '/token/[address]' })

  return (
    <View className="gap-3 rounded-3xl bg-neutral-100 p-4 dark:bg-neutral-900">
      <View className="flex-row items-center gap-2">
        <Ionicons color="#208AEF" name="medkit-outline" size={22} />
        <Text className="flex-1 text-xl font-bold text-neutral-900 dark:text-white">Wallet checkup</Text>
        {report.isFetching ? <ActivityIndicator size="small" /> : null}
      </View>

      {report.isError ? (
        <Text className="text-sm text-neutral-500">{report.error.message}</Text>
      ) : report.data ? (
        <>
          <View className="flex-row gap-3">
            <View className="flex-1 rounded-2xl bg-white p-3 dark:bg-black">
              <Text className="text-xs text-neutral-500">Value on Solana</Text>
              <Text className="text-lg font-bold text-neutral-900 dark:text-white">{formatUsd(report.data.totalValueUsd)}</Text>
            </View>
            {report.data.pnl ? (
              <View className="flex-1 rounded-2xl bg-white p-3 dark:bg-black">
                <Text className="text-xs text-neutral-500">Profit / loss</Text>
                <Text
                  className="text-lg font-bold"
                  style={{ color: (report.data.pnl.realizedUsd ?? 0) + (report.data.pnl.unrealizedUsd ?? 0) >= 0 ? '#16A34A' : '#DC2626' }}
                >
                  {formatUsd((report.data.pnl.realizedUsd ?? 0) + (report.data.pnl.unrealizedUsd ?? 0))}
                </Text>
              </View>
            ) : null}
          </View>

          {report.data.suspicious.length ? (
            <View className="gap-1 rounded-2xl bg-red-50 p-3 dark:bg-red-950">
              <View className="flex-row items-center gap-1.5">
                <Ionicons color="#DC2626" name="alert-circle" size={18} />
                <Text className="text-sm font-bold text-red-700 dark:text-red-300">
                  {report.data.suspicious.length} token{report.data.suspicious.length === 1 ? '' : 's'} with no real market
                </Text>
              </View>
              <Text className="text-xs leading-4 text-red-700 dark:text-red-300">
                Often unsolicited scam airdrops. Don’t visit links in their names and don’t try to “claim” anything.
              </Text>
              {report.data.suspicious.slice(0, 6).map((h) => (
                <TokenRow
                  imageUrl={null}
                  key={h.address}
                  level={h.quickLevel}
                  onPress={() => open(h.address)}
                  subtitle={holdingSubtitle(h)}
                  symbol={h.symbol}
                  title={h.name}
                />
              ))}
            </View>
          ) : null}

          {report.data.holdings.slice(0, 15).map((h) => (
            <TokenRow
              imageUrl={null}
              key={`${h.address}-${h.tokenType}`}
              level={h.quickLevel}
              onPress={() => (h.tokenType === 'native' ? undefined : open(h.address))}
              right={<Text className="text-sm font-semibold text-neutral-900 dark:text-white">{formatUsd(h.valueUsd)}</Text>}
              subtitle={holdingSubtitle(h)}
              symbol={h.symbol}
              title={h.name}
            />
          ))}
          {report.data.holdings.length === 0 && report.data.suspicious.length === 0 ? (
            <Text className="text-sm text-neutral-500">No tokens found in this wallet on Solana.</Text>
          ) : null}
          <CoinGeckoAttribution source={report.data.dataSource} updatedAt={report.data.fetchedAt} />
        </>
      ) : (
        <Text className="text-sm text-neutral-500">Reading your holdings…</Text>
      )}
      <Pressable className="self-start" onPress={() => void report.refetch()}>
        <Text className="text-sm font-semibold text-[#208AEF]">Refresh</Text>
      </Pressable>
    </View>
  )
}
