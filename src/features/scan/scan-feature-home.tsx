import Ionicons from '@expo/vector-icons/Ionicons'
import * as Clipboard from 'expo-clipboard'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native'

import { useTrending } from '@/features/scan/data-access/use-scan-queries'
import { useRecentChecks } from '@/features/scan/data-access/recent-store'
import { CoinGeckoAttribution } from '@/features/scan/ui/attribution'
import { TokenRow } from '@/features/scan/ui/token-row'
import { extractAddress } from '@/shared/extract'
import { formatAge, formatPct, formatUsd } from '@/shared/num'

const EXAMPLES = [
  { address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', label: 'BONK' },
  { address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', label: 'JUP' },
  { address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', label: 'USDC' },
]

function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View className="flex-row items-center justify-between pt-2">
      <Text className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">{children}</Text>
      {right}
    </View>
  )
}

export function ScanFeatureHome() {
  const router = useRouter()
  const params = useLocalSearchParams<{ shared?: string }>()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const trending = useTrending()
  const recent = useRecentChecks()

  // Text shared to the app that had no address in it lands here.
  const [shownShare, setShownShare] = useState<string | undefined>(undefined)
  if (params.shared && params.shared !== shownShare) {
    setShownShare(params.shared)
    setText(params.shared)
    setError("We couldn't find a Solana token address or link in what was shared.")
  }

  function open(input: string) {
    const hit = extractAddress(input)
    if (!hit) {
      setError("That doesn't look like a Solana token address or a token link.")
      return
    }
    setError(null)
    setText('')
    router.push({ params: { address: hit.address, kind: hit.kind, source: hit.source }, pathname: '/token/[address]' })
  }

  async function paste() {
    const value = await Clipboard.getStringAsync()
    if (!value) {
      setError('Your clipboard is empty.')
      return
    }
    setText(value)
    open(value)
  }

  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="gap-4 px-4 pb-10 pt-2"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl onRefresh={() => void trending.refetch()} refreshing={trending.isRefetching} />}
    >
      <View className="gap-1 pt-2">
        <Text className="text-3xl font-extrabold text-neutral-900 dark:text-white">Check before you buy.</Text>
        <Text className="text-base leading-6 text-neutral-600 dark:text-neutral-300">
          Scan, share or paste any Solana token. Get a plain-English safety read from CoinGecko’s onchain data in seconds.
        </Text>
      </View>

      <View className="flex-row items-center gap-2 rounded-2xl bg-neutral-100 px-3 dark:bg-neutral-900">
        <Ionicons color="#9CA3AF" name="search" size={20} />
        <TextInput
          accessibilityLabel="Token address or link"
          autoCapitalize="none"
          autoCorrect={false}
          className="flex-1 py-3.5 text-base text-neutral-900 dark:text-white"
          onChangeText={(v) => {
            setText(v)
            setError(null)
          }}
          onSubmitEditing={() => open(text)}
          placeholder="Token address or DexScreener / pump.fun link"
          placeholderTextColor="#9CA3AF"
          returnKeyType="search"
          value={text}
        />
        {text ? (
          <Pressable accessibilityLabel="Check" onPress={() => open(text)}>
            <Ionicons color="#208AEF" name="arrow-forward-circle" size={30} />
          </Pressable>
        ) : null}
      </View>

      <View className="flex-row gap-3">
        <Pressable
          accessibilityRole="button"
          className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl bg-[#208AEF] py-4 active:opacity-80"
          onPress={() => router.push('/scan')}
        >
          <Ionicons color="#fff" name="qr-code-outline" size={22} />
          <Text className="text-base font-bold text-white">Scan QR</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl bg-neutral-900 py-4 active:opacity-80 dark:bg-neutral-100"
          onPress={() => void paste()}
        >
          <Ionicons color="#888" name="clipboard-outline" size={22} />
          <Text className="text-base font-bold text-white dark:text-black">Paste</Text>
        </Pressable>
      </View>

      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}

      <View className="flex-row items-start gap-2 rounded-2xl bg-blue-50 p-3 dark:bg-blue-950">
        <Ionicons color="#208AEF" name="flash-outline" size={18} style={{ marginTop: 1 }} />
        <Text className="flex-1 text-sm leading-5 text-neutral-700 dark:text-neutral-200">
          Faster: select a token address in any app and tap <Text className="font-bold">Second Look</Text>, or share a
          post or link to it.
        </Text>
      </View>

      <View className="flex-row flex-wrap gap-2">
        <Text className="self-center text-sm text-neutral-500">Try:</Text>
        {EXAMPLES.map((e) => (
          <Pressable
            className="rounded-full bg-neutral-100 px-3 py-1.5 dark:bg-neutral-900"
            key={e.address}
            onPress={() => router.push({ params: { address: e.address, kind: 'token' }, pathname: '/token/[address]' })}
          >
            <Text className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">{e.label}</Text>
          </Pressable>
        ))}
      </View>

      {recent.length ? (
        <View>
          <SectionTitle>Recent checks</SectionTitle>
          {recent.slice(0, 5).map((r) => (
            <TokenRow
              imageUrl={r.imageUrl}
              key={r.address}
              level={r.level}
              onPress={() => router.push({ params: { address: r.address, kind: 'token' }, pathname: '/token/[address]' })}
              subtitle={r.name}
              symbol={r.symbol}
              title={r.symbol}
            />
          ))}
        </View>
      ) : null}

      <View>
        <SectionTitle right={trending.isFetching ? <ActivityIndicator size="small" /> : undefined}>
          Trending on Solana, last hour
        </SectionTitle>
        {trending.isError ? (
          <Text className="py-3 text-sm text-neutral-500">Couldn’t load trending tokens. Pull down to retry.</Text>
        ) : null}
        {(trending.data ?? []).slice(0, 12).map((t) => (
          <TokenRow
            imageUrl={t.imageUrl}
            key={t.address}
            level={t.quickLevel}
            onPress={() => router.push({ params: { address: t.address, kind: 'token' }, pathname: '/token/[address]' })}
            subtitle={`${formatUsd(t.priceUsd, { compact: false })} · ${formatPct(t.priceChange1h)} 1h · ${t.quickReason}${
              t.ageHours !== null && t.ageHours < 72 ? ` · ${formatAge(t.ageHours)} old` : ''
            }`}
            symbol={t.symbol}
            title={t.symbol}
          />
        ))}
        {trending.data?.length ? (
          <Text className="pt-1 text-xs text-neutral-400">Quick reads from pool data. Tap a token for the full check.</Text>
        ) : null}
      </View>

      <CoinGeckoAttribution />
    </ScrollView>
  )
}
