import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Text, View } from 'react-native'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

const REASONS: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }[] = [
  { icon: 'medkit-outline', text: 'A checkup of every token you hold, with scam airdrops flagged.' },
  { icon: 'swap-horizontal-outline', text: 'Buy a token you just checked, with your wallet approving each step.' },
  { icon: 'ribbon-outline', text: 'Your .skr domain and Seeker Genesis Token badge, if you have them.' },
]

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  return (
    <ShellUiPage>
      {account ? (
        <WalletFeatureConnected account={account} wallet={wallet} />
      ) : (
        <View className="gap-5">
          <WalletUiConnectButton connect={connect} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
          <View className="gap-4 rounded-3xl bg-neutral-100 p-5 dark:bg-neutral-900">
            <Text className="text-base font-bold text-neutral-900 dark:text-white">Connecting adds</Text>
            {REASONS.map((r) => (
              <View className="flex-row items-start gap-3" key={r.icon}>
                <Ionicons color="#208AEF" name={r.icon} size={22} />
                <Text className="flex-1 text-sm leading-5 text-neutral-700 dark:text-neutral-200">{r.text}</Text>
              </View>
            ))}
            <Text className="text-xs leading-4 text-neutral-500">
              Checking tokens works without a wallet. Second Look never holds your keys: your wallet app signs everything.
            </Text>
          </View>
        </View>
      )}
    </ShellUiPage>
  )
}
