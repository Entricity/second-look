import { Linking, Text, View } from 'react-native'

import type { DataSource } from '@/shared/types'

const API_URL = 'https://www.coingecko.com/en/api?utm_source=secondlook&utm_medium=referral'
const GT_URL = 'https://www.geckoterminal.com?utm_source=secondlook&utm_medium=referral'

/**
 * Attribution line required by CoinGecko's attribution guide, shown under every block of CoinGecko data.
 * `source` is known for single reports; lists that may come from either API name both.
 */
export function CoinGeckoAttribution({ source, updatedAt }: { source?: DataSource; updatedAt?: string }) {
  const time = updatedAt ? new Date(updatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : null
  const link = 'font-semibold text-green-700 underline dark:text-green-400'
  const open = (url: string) => () => void Linking.openURL(url)
  return (
    <View className="items-center py-2">
      <Text className="text-center text-xs text-neutral-500 dark:text-neutral-400">
        {source === 'coingecko-public' ? (
          <>
            On-chain data provided by{' '}
            <Text accessibilityRole="link" className={link} onPress={open(GT_URL)}>
              GeckoTerminal
            </Text>
          </>
        ) : source ? (
          <>
            Data powered by{' '}
            <Text accessibilityRole="link" className={link} onPress={open(API_URL)}>
              CoinGecko API
            </Text>
          </>
        ) : (
          <>
            Data powered by{' '}
            <Text accessibilityRole="link" className={link} onPress={open(API_URL)}>
              CoinGecko API
            </Text>{' '}
            and{' '}
            <Text accessibilityRole="link" className={link} onPress={open(GT_URL)}>
              GeckoTerminal
            </Text>
          </>
        )}
        {time ? ` · updated ${time}` : ''}
      </Text>
      <Text className="pt-1 text-center text-[10px] text-neutral-400 dark:text-neutral-500">
        Information, not financial advice. Always do your own research.
      </Text>
    </View>
  )
}
