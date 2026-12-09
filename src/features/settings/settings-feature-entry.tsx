import Constants from 'expo-constants'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Link } from 'expo-router'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import packageJson from '../../../package.json'

export function SettingsFeatureEntry() {
  const { tintColor } = useTheme()
  const appName = Constants.expoConfig?.name ?? 'Second Look'
  const appVersion = packageJson.version

  return (
    <ShellUiPage contentClassName="flex-1 justify-between gap-0">
      <View className="gap-6">
        <Link asChild href="/settings/cluster">
          <Pressable accessibilityRole="button">
            <Card className="gap-2 p-5">
              <View className="flex-row items-center gap-2">
                <Ionicons color={tintColor} name="server-outline" size={22} />
                <Card.Title className="flex-1 text-xl font-bold">Network</Card.Title>
                <Ionicons color={tintColor} name="chevron-forward" size={18} />
              </View>
              <Card.Description className="leading-relaxed">Mainnet for real checks and buys; devnet for testing the wallet.</Card.Description>
            </Card>
          </Pressable>
        </Link>
        <Link asChild href="/settings/wallet-actions">
          <Pressable accessibilityRole="button">
            <Card className="gap-2 p-5">
              <View className="flex-row items-center gap-2">
                <Ionicons color={tintColor} name="construct-outline" size={22} />
                <Card.Title className="flex-1 text-xl font-bold">Wallet tools</Card.Title>
                <Ionicons color={tintColor} name="chevron-forward" size={18} />
              </View>
              <Card.Description className="leading-relaxed">Sign in with Solana, sign a message, send a test transaction.</Card.Description>
            </Card>
          </Pressable>
        </Link>
        <ShellUiThemeSwitcher />
        <Card className="gap-2 p-5">
          <Card.Title className="text-xl font-bold">About the checks</Card.Title>
          <Card.Description className="leading-relaxed">
            Second Look reads public onchain data from CoinGecko and GeckoTerminal: liquidity, holders, mint and freeze
            authority, pool age, trading flow. It flags what usually goes wrong with new tokens. It can’t see everything,
            and a good score isn’t a promise. Information only, not financial advice.
          </Card.Description>
        </Card>
      </View>
      <Text className="w-full py-3 text-center text-muted">{`${appName} v${appVersion}`}</Text>
    </ShellUiPage>
  )
}
