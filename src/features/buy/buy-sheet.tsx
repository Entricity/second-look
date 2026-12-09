import Ionicons from '@expo/vector-icons/Ionicons'
import { getBase58Decoder } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { useState } from 'react'
import { ActivityIndicator, Linking, Modal, Pressable, Text, TextInput, View } from 'react-native'

import { buildSwapTransaction, getBuyQuote, LAMPORTS_PER_SOL, routeLabel } from '@/features/buy/data-access/jupiter'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { LEVEL_COLORS } from '@/features/scan/ui/level'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { addToWatchlist } from '@/features/watch/data-access/watch-store'
import { formatError } from '@/features/wallet/util/format-error'
import { formatPct } from '@/shared/num'
import type { TokenReport } from '@/shared/types'

const AMOUNTS = [0.05, 0.1, 0.25, 0.5]

type Step = { kind: 'idle' } | { kind: 'signing' } | { kind: 'done'; signature: string } | { kind: 'error'; message: string }

export function BuySheet({ onClose, report, visible }: { onClose: () => void; report: TokenReport; visible: boolean }) {
  const { isDark } = useTheme()
  const router = useRouter()
  const wallet = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const [amount, setAmount] = useState('0.1')
  const [acknowledged, setAcknowledged] = useState(false)
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const sol = Number.parseFloat(amount.replace(',', '.'))
  const validAmount = Number.isFinite(sol) && sol > 0 && sol <= 1000
  const onMainnet = cluster.id === 'solana:mainnet'
  const risky = report.verdict.level === 'red'
  const c = LEVEL_COLORS[report.verdict.level]

  const quote = useQuery({
    enabled: visible && validAmount && onMainnet,
    queryFn: () => getBuyQuote(report.address, sol),
    queryKey: ['jup-quote', report.address, sol],
    refetchInterval: 20_000,
    retry: 0,
  })

  const balance = useQuery({
    enabled: visible && !!wallet.account && onMainnet,
    queryFn: async () => Number((await client.rpc.getBalance(wallet.account!.address, { commitment: 'confirmed' }).send()).value),
    queryKey: ['sol-balance', wallet.account?.address, cluster.id],
  })
  const lamportsNeeded = Math.round((validAmount ? sol : 0) * LAMPORTS_PER_SOL) + 5_000_000
  const notEnough = balance.data !== undefined && balance.data < lamportsNeeded

  const outAmount = quote.data ? Number(quote.data.outAmount) : null
  const impact = quote.data ? Number(quote.data.priceImpactPct) * 100 : null

  async function buy() {
    if (!quote.data) return
    setStep({ kind: 'signing' })
    try {
      const account = wallet.account ?? (await wallet.connect())
      const tx = await buildSwapTransaction(quote.data, account.address)
      const { context } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
      const signature = getBase58Decoder().decode(await wallet.signAndSendTransaction(tx, context.slot))
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      addToWatchlist({
        address: report.address,
        imageUrl: report.imageUrl,
        level: report.verdict.level,
        liquidityUsd: report.liquidityUsd,
        name: report.name,
        priceUsd: report.priceUsd,
        symbol: report.symbol,
      })
      setStep({ kind: 'done', signature })
    } catch (error) {
      setStep({ kind: 'error', message: formatError(error) })
    }
  }

  const canBuy = onMainnet && validAmount && !!quote.data && !notEnough && (!risky || acknowledged) && step.kind !== 'signing'

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <Pressable accessibilityLabel="Close" className="flex-1 bg-black/50" onPress={onClose} />
      <View className="gap-4 rounded-t-3xl bg-white px-5 pb-8 pt-4 dark:bg-neutral-950">
        <View className="items-center">
          <View className="h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700" />
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="text-2xl font-bold text-neutral-900 dark:text-white">Buy {report.symbol}</Text>
          <Pressable accessibilityLabel="Close" onPress={onClose}>
            <Ionicons color="#9CA3AF" name="close" size={26} />
          </Pressable>
        </View>

        <View className="flex-row items-center gap-2 rounded-2xl p-3" style={{ backgroundColor: isDark ? c.bgDark : c.bgLight }}>
          <Ionicons color={c.fg} name={risky ? 'alert-circle' : report.verdict.level === 'yellow' ? 'warning' : 'shield-checkmark'} size={20} />
          <Text className="flex-1 text-sm text-neutral-800 dark:text-neutral-100">
            <Text style={{ color: c.fg, fontWeight: '700' }}>{report.verdict.label}. </Text>
            {report.verdict.headline}
          </Text>
        </View>

        {step.kind === 'done' ? (
          <View className="items-center gap-3 py-4">
            <Ionicons color="#16A34A" name="checkmark-circle" size={56} />
            <Text className="text-lg font-semibold text-neutral-900 dark:text-white">Sent to the network</Text>
            <Text className="text-center text-sm text-neutral-500">
              Second Look is now watching {report.symbol} and will alert you if its liquidity or price drops.
            </Text>
            <Button onPress={() => void Linking.openURL(`https://solscan.io/tx/${step.signature}`)} variant="outline">
              View on Solscan
            </Button>
          </View>
        ) : !onMainnet ? (
          <View className="gap-3">
            <Text className="text-base text-neutral-700 dark:text-neutral-200">
              Buying uses Jupiter on Solana mainnet. You’re on {cluster.label}.
            </Text>
            <Button
              onPress={() => {
                onClose()
                router.push('/settings/cluster')
              }}
            >
              Switch network
            </Button>
          </View>
        ) : (
          <>
            <View className="gap-2">
              <Text className="text-sm font-medium text-neutral-500">Spend (SOL)</Text>
              <TextInput
                accessibilityLabel="Amount of SOL to spend"
                className="rounded-2xl bg-neutral-100 px-4 py-3 text-2xl font-bold text-neutral-900 dark:bg-neutral-900 dark:text-white"
                inputMode="decimal"
                keyboardType="decimal-pad"
                onChangeText={setAmount}
                value={amount}
              />
              <View className="flex-row gap-2">
                {AMOUNTS.map((a) => (
                  <Pressable
                    className="flex-1 items-center rounded-xl bg-neutral-100 py-2 dark:bg-neutral-900"
                    key={a}
                    onPress={() => setAmount(String(a))}
                  >
                    <Text className="font-semibold text-neutral-800 dark:text-neutral-100">{a} SOL</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View className="gap-1 rounded-2xl bg-neutral-100 p-3 dark:bg-neutral-900">
              {quote.isFetching && !quote.data ? (
                <ActivityIndicator />
              ) : quote.isError ? (
                <Text className="text-sm text-red-600">No route found: {formatError(quote.error)}</Text>
              ) : quote.data ? (
                <>
                  <Row label="You get about" value={outAmount !== null ? `${formatTokenAmount(outAmount, report)} ${report.symbol}` : '—'} />
                  <Row label="Price impact" value={impact !== null ? formatPct(-Math.abs(impact), 2) : '—'} warn={impact !== null && impact > 3} />
                  <Row label="Route" value={routeLabel(quote.data)} />
                  <Row label="Max slippage" value={`${(quote.data.slippageBps / 100).toFixed(1)}%`} />
                </>
              ) : null}
            </View>

            {notEnough ? (
              <Text className="text-sm text-red-600">
                Your wallet has {((balance.data ?? 0) / LAMPORTS_PER_SOL).toFixed(4)} SOL. You need about{' '}
                {(lamportsNeeded / LAMPORTS_PER_SOL).toFixed(3)} SOL including fees.
              </Text>
            ) : null}

            {risky ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acknowledged }}
                className="flex-row items-center gap-2"
                onPress={() => setAcknowledged((v) => !v)}
              >
                <Ionicons color={acknowledged ? '#DC2626' : '#9CA3AF'} name={acknowledged ? 'checkbox' : 'square-outline'} size={22} />
                <Text className="flex-1 text-sm text-neutral-700 dark:text-neutral-200">
                  I understand this token is high risk and I could lose all of it.
                </Text>
              </Pressable>
            ) : null}

            {step.kind === 'error' ? <Text className="text-sm text-red-600">{step.message}</Text> : null}

            <Button isDisabled={!canBuy} onPress={() => void buy()} size="lg">
              {step.kind === 'signing' ? 'Waiting for your wallet…' : wallet.account ? 'Buy with wallet' : 'Connect wallet and buy'}
            </Button>
            <Text className="text-center text-[11px] text-neutral-400">
              Safety data from{' '}
              <Text
                accessibilityRole="link"
                className="underline"
                onPress={() => void Linking.openURL('https://www.coingecko.com/en/api?utm_source=secondlook&utm_medium=referral')}
              >
                CoinGecko
              </Text>
              . Swaps route through Jupiter. Your wallet shows the exact transaction before you approve it. Not financial
              advice.
            </Text>
          </>
        )}
      </View>
    </Modal>
  )
}

function Row({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <View className="flex-row justify-between">
      <Text className="text-sm text-neutral-500">{label}</Text>
      <Text className="max-w-[60%] text-right text-sm font-semibold text-neutral-900 dark:text-white" numberOfLines={1} style={warn ? { color: '#DC2626' } : undefined}>
        {value}
      </Text>
    </View>
  )
}

function formatTokenAmount(raw: number, report: TokenReport): string {
  const amount = raw / 10 ** (report.decimals ?? 0)
  if (amount >= 1000) return amount.toLocaleString('en-US', { maximumFractionDigits: 0 })
  return amount.toPrecision(4).replace(/\.?0+$/, '')
}
