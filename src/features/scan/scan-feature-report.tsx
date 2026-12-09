import Ionicons from '@expo/vector-icons/Ionicons'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { Stack } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, Share, Text, View } from 'react-native'

import { BuySheet } from '@/features/buy/buy-sheet'
import { useTokenReport } from '@/features/scan/data-access/use-scan-queries'
import { CoinGeckoAttribution } from '@/features/scan/ui/attribution'
import { FlagList } from '@/features/scan/ui/flag-list'
import { HoldersCard } from '@/features/scan/ui/holders-card'
import { PriceChart } from '@/features/scan/ui/price-chart'
import { StatGrid } from '@/features/scan/ui/stat-grid'
import { TokenLogo } from '@/features/scan/ui/token-logo'
import { VerdictHero } from '@/features/scan/ui/verdict-hero'
import { addToWatchlist, removeFromWatchlist, useIsWatching } from '@/features/watch/data-access/watch-store'
import { registerWatchTask, requestAlertPermission } from '@/features/watch/data-access/watch-task'
import { formatUsd, shortAddress } from '@/shared/num'
import type { FlowSummary, TokenReport } from '@/shared/types'

function ActionButton({
  icon,
  label,
  onPress,
  primary,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name']
  label: string
  onPress: () => void
  primary?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className={`flex-1 items-center gap-1 rounded-2xl py-3 active:opacity-80 ${primary ? 'bg-[#208AEF]' : 'bg-neutral-100 dark:bg-neutral-900'}`}
      onPress={onPress}
    >
      <Ionicons color={primary ? '#fff' : '#208AEF'} name={icon} size={22} />
      <Text className={`text-sm font-semibold ${primary ? 'text-white' : 'text-neutral-800 dark:text-neutral-100'}`}>{label}</Text>
    </Pressable>
  )
}

function FlowCard({ flow }: { flow: FlowSummary }) {
  const rows: [string, number, number, number | null, number | null][] = [
    ['Last hour', flow.buys1h, flow.sells1h, flow.buyUsd1h, flow.sellUsd1h],
    ['Last 24 hours', flow.buys24h, flow.sells24h, flow.buyUsd24h, flow.sellUsd24h],
  ]
  // A row shows dollar values only when individual trades cover its whole window; otherwise it shows trade counts.
  const usesUsd = rows.map(([, , , buyUsd, sellUsd]) => flow.source === 'trades' && buyUsd !== null && sellUsd !== null)
  const unit = usesUsd.every(Boolean) ? ' (by trade value)' : usesUsd.some(Boolean) ? '' : ' (by trade count)'
  return (
    <View className="gap-3 rounded-3xl bg-neutral-100 p-4 dark:bg-neutral-900">
      <Text className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
        Buyers vs sellers{unit}
      </Text>
      {rows.map(([label, buys, sells, buyUsd, sellUsd], i) => {
        const useUsd = usesUsd[i]
        const b = useUsd ? (buyUsd as number) : buys
        const s = useUsd ? (sellUsd as number) : sells
        const total = b + s
        const buyPct = total > 0 ? (b / total) * 100 : 50
        return (
          <View className="gap-1" key={label}>
            <View className="flex-row justify-between">
              <Text className="text-sm text-neutral-600 dark:text-neutral-300">
                {label}
                {unit ? '' : useUsd ? ' · by value' : ' · by count'}
              </Text>
              <Text className="text-sm text-neutral-600 dark:text-neutral-300">
                <Text style={{ color: '#16A34A', fontWeight: '700' }}>{useUsd ? formatUsd(b) : `${buys} buys`}</Text>
                {'  ·  '}
                <Text style={{ color: '#DC2626', fontWeight: '700' }}>{useUsd ? formatUsd(s) : `${sells} sells`}</Text>
              </Text>
            </View>
            <View className="h-2 flex-row overflow-hidden rounded-full">
              <View style={{ backgroundColor: '#22C55E', width: `${buyPct}%` }} />
              <View style={{ backgroundColor: '#EF4444', flex: 1 }} />
            </View>
          </View>
        )
      })}
    </View>
  )
}

function LinksRow({ report }: { report: TokenReport }) {
  const links: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; url: string }[] = [
    ...(report.links.website ? [{ icon: 'globe-outline' as const, label: 'Website', url: report.links.website }] : []),
    ...(report.links.twitter ? [{ icon: 'logo-twitter' as const, label: 'X', url: report.links.twitter }] : []),
    ...(report.links.telegram ? [{ icon: 'paper-plane-outline' as const, label: 'Telegram', url: report.links.telegram }] : []),
    { icon: 'search-outline', label: 'Solscan', url: `https://solscan.io/token/${report.address}` },
    {
      icon: 'bar-chart-outline',
      label: 'GeckoTerminal',
      url: `https://www.geckoterminal.com/solana/tokens/${report.address}?utm_source=secondlook&utm_medium=referral`,
    },
  ]
  return (
    <View className="flex-row flex-wrap gap-2">
      {links.map((l) => (
        <Pressable
          accessibilityRole="link"
          className="flex-row items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-2 dark:bg-neutral-900"
          key={l.label}
          onPress={() => void Linking.openURL(l.url)}
        >
          <Ionicons color="#6B7280" name={l.icon} size={15} />
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-200">{l.label}</Text>
        </Pressable>
      ))}
      {!report.gtVerified && (report.links.website || report.links.twitter) ? (
        <Text className="w-full text-[11px] text-neutral-400">Links come from the token’s own metadata and aren’t verified.</Text>
      ) : null}
    </View>
  )
}

export function ScanFeatureReport({ address, kind, source }: { address: string; kind: 'token' | 'pool' | 'unknown'; source?: string }) {
  const query = useTokenReport(address, kind)
  const report = query.data
  const watching = useIsWatching(report?.address ?? address)
  const [buyOpen, setBuyOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const buzzed = useRef(false)

  // A haptic tap that matches the verdict: success, warning or error.
  useEffect(() => {
    if (!report || buzzed.current) return
    buzzed.current = true
    const type =
      report.verdict.level === 'green'
        ? Haptics.NotificationFeedbackType.Success
        : report.verdict.level === 'yellow'
          ? Haptics.NotificationFeedbackType.Warning
          : Haptics.NotificationFeedbackType.Error
    void Haptics.notificationAsync(type)
  }, [report])

  async function toggleWatch() {
    if (!report) return
    if (watching) {
      removeFromWatchlist(report.address)
      return
    }
    addToWatchlist({
      address: report.address,
      imageUrl: report.imageUrl,
      level: report.verdict.level,
      liquidityUsd: report.liquidityUsd,
      name: report.name,
      priceUsd: report.priceUsd,
      symbol: report.symbol,
    })
    await requestAlertPermission().catch(() => false)
    await registerWatchTask().catch(() => false)
  }

  async function share() {
    if (!report) return
    await Share.share({
      message: `Second Look on ${report.symbol}: ${report.verdict.label} (${report.verdict.score}/100). ${report.verdict.headline}\nhttps://www.geckoterminal.com/solana/tokens/${report.address}`,
    })
  }

  return (
    <>
      <Stack.Screen options={{ title: report ? report.symbol : 'Checking…' }} />
      <ScrollView
        className="flex-1 bg-white dark:bg-black"
        contentContainerClassName="gap-4 px-4 pb-12 pt-2"
        refreshControl={<RefreshControl onRefresh={() => void query.refetch()} refreshing={query.isRefetching} />}
      >
        {query.isPending ? (
          <View className="items-center gap-3 py-24">
            <ActivityIndicator size="large" />
            <Text className="text-base text-neutral-500">Taking a second look…</Text>
            <Text className="text-xs text-neutral-400">{shortAddress(address, 6)}</Text>
          </View>
        ) : query.isError && !report ? (
          <View className="items-center gap-3 py-20">
            <Ionicons color="#DC2626" name="cloud-offline-outline" size={44} />
            <Text className="px-6 text-center text-base text-neutral-700 dark:text-neutral-200">{query.error.message}</Text>
            <Pressable className="rounded-2xl bg-[#208AEF] px-6 py-3" onPress={() => void query.refetch()}>
              <Text className="font-bold text-white">Try again</Text>
            </Pressable>
          </View>
        ) : report ? (
          <>
            <View className="flex-row items-center gap-3">
              <TokenLogo size={52} symbol={report.symbol} uri={report.imageUrl} />
              <View className="flex-1">
                <Text className="text-2xl font-extrabold text-neutral-900 dark:text-white" numberOfLines={1}>
                  {report.name}
                </Text>
                <Pressable
                  accessibilityHint="Copies the token address"
                  className="flex-row items-center gap-1"
                  onPress={() => {
                    void Clipboard.setStringAsync(report.address)
                    setCopied(true)
                    setTimeout(() => setCopied(false), 1500)
                  }}
                >
                  <Text className="text-sm text-neutral-500">
                    {report.symbol} · {shortAddress(report.address, 5)}
                  </Text>
                  <Ionicons color="#9CA3AF" name={copied ? 'checkmark' : 'copy-outline'} size={14} />
                </Pressable>
              </View>
            </View>
            {source ? <Text className="-mt-2 text-xs text-neutral-400">From {source}</Text> : null}
            {query.isError ? (
              <View className="flex-row items-center gap-2 rounded-2xl bg-amber-50 px-3 py-2 dark:bg-amber-950">
                <Ionicons color="#D97706" name="time-outline" size={16} />
                <Text className="flex-1 text-xs text-amber-800 dark:text-amber-200">
                  Couldn’t refresh ({query.error.message.replace(/\.$/, '').toLowerCase()}). Showing the check from{' '}
                  {new Date(report.fetchedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.
                </Text>
              </View>
            ) : null}

            <VerdictHero verdict={report.verdict} />

            <View className="flex-row gap-3">
              <ActionButton icon={watching ? 'eye' : 'eye-outline'} label={watching ? 'Watching' : 'Watch'} onPress={() => void toggleWatch()} />
              <ActionButton icon="swap-horizontal" label="Buy" onPress={() => setBuyOpen(true)} primary />
              <ActionButton icon="share-social-outline" label="Share" onPress={() => void share()} />
            </View>

            {report.chart ? <PriceChart points={report.chart} /> : null}
            <FlagList flags={report.verdict.flags} />
            <StatGrid report={report} />
            {report.flow ? <FlowCard flow={report.flow} /> : null}
            {report.topHolders?.length ? <HoldersCard holders={report.topHolders} /> : null}
            <LinksRow report={report} />
            <CoinGeckoAttribution source={report.dataSource} updatedAt={report.fetchedAt} />
            <BuySheet onClose={() => setBuyOpen(false)} report={report} visible={buyOpen} />
          </>
        ) : null}
      </ScrollView>
    </>
  )
}
