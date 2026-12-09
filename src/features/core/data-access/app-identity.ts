import type { AppIdentity } from '@wallet-ui/react-native-kit'
import * as Linking from 'expo-linking'

// What a wallet shows when Second Look asks to connect or to sign in. With an https proxy, the wallet can verify the
// app through the proxy's /.well-known/assetlinks.json and show its icon, and Sign in with Solana names the same domain.
const PROXY_URL = (process.env.EXPO_PUBLIC_PROXY_URL ?? '').replace(/\/$/, '')
const WEB_URL = PROXY_URL.startsWith('https://') ? PROXY_URL : null

// Without an https address there is nothing a wallet could verify, so the identity is just the name (a wallet then
// shows the request as "not verifiable" rather than "verification failed").
export const APP_IDENTITY: AppIdentity = WEB_URL ? { name: 'Second Look', uri: WEB_URL, icon: 'icon.png' } : { name: 'Second Look' }

export const APP_DOMAIN = WEB_URL ? WEB_URL.replace(/^https:\/\//, '').split('/')[0] : 'second-look'
export const APP_URI = WEB_URL ? `${WEB_URL}/` : Linking.createURL('/')
