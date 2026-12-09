import Ionicons from '@expo/vector-icons/Ionicons'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'

import { CoinGeckoAttribution } from '@/features/scan/ui/attribution'
import { LevelBadge } from '@/features/scan/ui/level-badge'
import { TokenLogo } from '@/features/scan/ui/token-logo'
import { getAlertLog, removeFromWatchlist, useWatchlist, type WatchItem } from '@/features/watch/data-access/watch-store'
import { alertsAllowed, requestAlertPermission, runWatchCheck } from '@/features/watch/data-access/watch-task'
import { AlertRulesSheet } from '@/features/watch/ui/alert-rules-sheet'
import { formatPct, formatUsd } from '@/shared/num'

function timeAgo(ms: number) {
  const s = Math.round((Date.now() - ms) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return `${Math.round(s / 3600)} h ago`
  return `${Math.round(s / 86400)} d ago`
}

function targetsLabel(item: WatchItem) {
  const parts: string[] = []
  if (item.rules.priceAbove !== null) parts.push(`above ${formatUsd(item.rules.priceAbove, { compact: false })}`)
  if (item.rules.priceBelow !== null) parts.push(`below ${formatUsd(item.rules.priceBelow, { compact: false })}`)
  return parts.length ? `Price alerts: ${parts.join(' · ')}` : null
}

function WatchRow({ item, onOpen, onAlerts }: { item: WatchItem; onOpen: () => void; onAlerts: () => void }) {
  const level = item.last?.quickLevel ?? item.ref.level
  const price = item.last?.priceUsd ?? item.ref.priceUsd
  const liq = item.last?.liquidityUsd ?? item.ref.liquidityUsd
  const sinceAdded =
    item.ref.priceUsd && price ? ((price - item.ref.priceUsd) / item.ref.priceUsd) * 100 : null
  return (
    <Pressable
      accessibilityRole="button"
      className="gap-2 rounded-3xl bg-neutral-100 p-4 active:opacity-80 dark:bg-neutral-900"
      onPress={onOpen}
    >
      <View className="flex-row items-center gap-3">
        <TokenLogo symbol={item.symbol} uri={item.imageUrl} />
        <View className="flex-1">
          <Text className="text-base font-bold text-neutral-900 dark:text-white">{item.symbol}</Text>
          <Text className="text-sm text-neutral-500" numberOfLines={1}>
            {formatUsd(price, { compact: false })} · liquidity {formatUsd(liq)}
          </Text>
        </View>
        <LevelBadge level={level} />
        <Pressable accessibilityLabel={`Alerts for ${item.symbol}`} hitSlop={8} onPress={onAlerts}>
          <Ionicons color="#208AEF" name={targetsLabel(item) ? 'notifications' : 'notifications-outline'} size={22} />
        </Pressable>
        <Pressable accessibilityLabel={`Stop watching ${item.symbol}`} hitSlop={10} onPress={() => removeFromWatchlist(item.address)}>
          <Ionicons color="#9CA3AF" name="close-circle" size={22} />
        </Pressable>
      </View>
      <View className="flex-row flex-wrap gap-x-4 gap-y-1">
        <Text className="text-xs text-neutral-500">1h {formatPct(item.last?.priceChange1h ?? null)}</Text>
        <Text className="text-xs text-neutral-500">24h {formatPct(item.last?.priceChange24h ?? null)}</Text>
        <Text className="text-xs text-neutral-500">since added {formatPct(sinceAdded)}</Text>
        <Text className="text-xs text-neutral-400">{item.last ? `checked ${timeAgo(item.last.checkedAt)}` : 'not checked yet'}</Text>
      </View>
      {targetsLabel(item) ? <Text className="text-xs font-medium text-[#208AEF]">{targetsLabel(item)}</Text> : null}
      {item.lastAlert ? (
        <View className="flex-row items-center gap-1.5">
          <Ionicons color="#DC2626" name="notifications" size={14} />
          <Text className="flex-1 text-xs text-red-600" numberOfLines={1}>
            {item.lastAlert.title} · {timeAgo(item.lastAlert.at)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  )
}

export function WatchFeatureList() {
  const router = useRouter()
  const items = useWatchlist()
  const [checking, setChecking] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [notificationsOn, setNotificationsOn] = useState(true)

  const check = useCallback(async () => {
    if (!items.length) return
    setChecking(true)
    try {
      const { alerts, checked } = await runWatchCheck()
      setStatus(alerts.length ? `${alerts.length} alert${alerts.length === 1 ? '' : 's'} sent.` : `Checked ${checked} token${checked === 1 ? '' : 's'}: nothing alarming.`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Check failed.')
    } finally {
      setChecking(false)
    }
  }, [items.length])

  // Refresh when the tab opens, and re-read the notification permission (it can change in system settings).
  useFocusEffect(
    useCallback(() => {
      void check()
      void alertsAllowed().then(setNotificationsOn)
    }, [check]),
  )

  async function turnOnAlerts() {
    const granted = await requestAlertPermission()
    setNotificationsOn(granted)
    // Android stops asking after the permission was denied twice; the switch is then in system settings.
    if (!granted) void Linking.openSettings()
  }

  const log = getAlertLog().slice(0, 5)

  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="gap-3 px-4 pb-12 pt-2"
      refreshControl={<RefreshControl onRefresh={() => void check()} refreshing={checking} />}
    >
      {items.length === 0 ? (
        <View className="items-center gap-3 py-20">
          <Ionicons color="#9CA3AF" name="eye-off-outline" size={48} />
          <Text className="text-lg font-semibold text-neutral-800 dark:text-neutral-100">Nothing on your watchlist yet</Text>
          <Text className="px-6 text-center text-sm leading-5 text-neutral-500">
            Check a token and tap Watch. Second Look keeps checking it in the background and alerts you if its
            liquidity is pulled, its price drops fast or it starts to look dangerous.
          </Text>
          <Pressable className="rounded-2xl bg-[#208AEF] px-6 py-3" onPress={() => router.push('/')}>
            <Text className="font-bold text-white">Check a token</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View className="flex-row items-center justify-between">
            <Text className="flex-1 text-sm text-neutral-500">
              Checked about every 15 minutes in the background, even with the app closed.
            </Text>
            <Pressable
              accessibilityRole="button"
              className="flex-row items-center gap-1 rounded-full bg-neutral-100 px-3 py-1.5 dark:bg-neutral-900"
              disabled={checking}
              onPress={() => void check()}
            >
              {checking ? <ActivityIndicator size="small" /> : <Ionicons color="#208AEF" name="refresh" size={16} />}
              <Text className="text-sm font-semibold text-[#208AEF]">Check now</Text>
            </Pressable>
          </View>
          {status ? <Text className="text-xs text-neutral-500">{status}</Text> : null}
          {items.map((item) => (
            <WatchRow
              item={item}
              key={item.address}
              onAlerts={() => setEditing(item.address)}
              onOpen={() => router.push({ params: { address: item.address, kind: 'token' }, pathname: '/token/[address]' })}
            />
          ))}
          {notificationsOn ? null : (
            <Pressable
              accessibilityRole="button"
              className="flex-row items-center gap-2 rounded-2xl bg-amber-50 px-4 py-3 dark:bg-amber-950"
              onPress={() => void turnOnAlerts()}
            >
              <Ionicons color="#B45309" name="notifications-off-outline" size={18} />
              <Text className="flex-1 text-sm text-amber-800 dark:text-amber-200">
                Alerts are off. Tap to allow notifications so Second Look can warn you.
              </Text>
            </Pressable>
          )}
        </>
      )}

      {log.length ? (
        <View className="gap-2 pt-2">
          <Text className="text-xs font-bold uppercase tracking-wider text-neutral-500">Recent alerts</Text>
          {log.map((a) => (
            <View className="flex-row gap-2" key={`${a.address}-${a.at}-${a.kind}`}>
              <Ionicons color="#DC2626" name="notifications-outline" size={16} style={{ marginTop: 1 }} />
              <View className="flex-1">
                <Text className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">{a.title}</Text>
                <Text className="text-xs text-neutral-500">
                  {a.body} · {timeAgo(a.at)}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {items.length ? <CoinGeckoAttribution /> : null}
      <AlertRulesSheet item={items.find((i) => i.address === editing) ?? null} onClose={() => setEditing(null)} />
    </ScrollView>
  )
}
