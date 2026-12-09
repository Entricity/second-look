# Second Look

**Point your phone at any Solana token and get a plain-English safety check, before you buy.**

Second Look is a native Android app for Solana Mobile and the Seeker. Scan a QR code, share a link to it from any app,
select an address in any text, or paste one. In a couple of seconds you get a verdict (**Looks OK**, **Be careful** or
**High risk**), a 0–100 score, and the few facts that matter, in plain words. It runs on CoinGecko's onchain data.
Then you can watch the token with background alerts, or buy it through Jupiter with your own wallet approving every step.

Built for the Long Tail hackathon (Superteam × CoinGecko), Seeker Mobile track. The 2-minute demo video and the APK are on the [latest release](../../releases/latest).

<p>
  <img src="docs/screenshots/check.png" width="24%" alt="Home screen with trending tokens and their quick reads" />
  <img src="docs/screenshots/report.png" width="24%" alt="Full check of a token: verdict, score, chart and flags" />
  <img src="docs/screenshots/risky.png" width="24%" alt="A crashing token with almost no liquidity, flagged High risk" />
  <img src="docs/screenshots/watchlist.png" width="24%" alt="Watchlist with a price alert" />
</p>

## Why it's a phone app

Most bad buys happen on a phone, a few seconds after someone shares a link in a chat. Second Look lives where that happens:

| | |
| --- | --- |
| **Share sheet** | Share a post, a DexScreener, pump.fun, Birdeye, Solscan or Jupiter link to Second Look. It finds the token in the text. |
| **Text selection** | Select an address anywhere and tap **Second Look** in the menu (Android `PROCESS_TEXT`). |
| **Camera** | Scan a token QR or a Solana Pay QR (`spl-token=`). |
| **Background alerts** | Watched tokens are re-checked about every 15 minutes with the app closed. You get a notification if liquidity is pulled, the price drops fast, the token turns high risk, or it crosses your price target. Tapping the alert opens the token. |
| **Your wallet** | Mobile Wallet Adapter: connect, Sign in with Solana, and sign the buy transaction in your wallet app (Seed Vault on Seeker). |
| **Haptics** | A success, warning or error tap that matches the verdict. |

## What it checks

Every check reads CoinGecko onchain data for the token and its pools, then scores what usually goes wrong with new tokens:

- **Can it trap you?** Freeze authority still set, honeypot detection (can't sell), mint authority still set.
- **Can you get out?** Liquidity depth, pool age, volume compared with liquidity.
- **Who holds it?** Top-10 holder share, creator holdings, number of holders, still on a launchpad bonding curve.
- **What's happening now?** Fast price drops or pumps, sellers outnumbering buyers, CoinGecko's GT score and listing.

Critical problems (no market, honeypot, freeze authority, mint authority, liquidity under $5k) make a token **High risk**
on their own. Stablecoins, tokenized assets and long-established tokens aren't flagged for the authorities their issuers
are expected to keep. If some data can't be fetched, the verdict says so and never shows green.

It's information, not financial advice, and a good score isn't a promise.

## How it uses CoinGecko

CoinGecko is the whole data layer. The app talks to a small proxy ([`proxy/`](proxy)), so the API key never ships in the APK.

| Feature | CoinGecko endpoint |
| --- | --- |
| Token check | `/onchain/networks/solana/tokens/{address}?include=top_pools` |
| Safety facts (authorities, honeypot, holders, GT score, launchpad) | `/onchain/networks/solana/tokens/{address}/info` |
| Top holders (Analyst plan) | `/onchain/networks/solana/tokens/{address}/top_holders` |
| Buyers vs sellers by value (Analyst plan) | `/onchain/networks/solana/tokens/{address}/trades` |
| Price chart | `/onchain/networks/solana/pools/{pool}/ohlcv/{hour or minute}` |
| DexScreener and GeckoTerminal pool links | `/onchain/networks/solana/pools/{pool}` |
| Watchlist background check | `/onchain/networks/solana/tokens/multi/{addresses}` |
| Trending | `/onchain/networks/solana/trending_pools` |
| Wallet checkup (Analyst plan) | `/onchain/wallets/{owner}/balances` and `/onchain/wallets/{owner}/pnl` |

The proxy caches at the edge for 20–60 seconds, so many phones checking the same hot token cost one API call. If the
proxy can't be reached, the app falls back to CoinGecko's keyless public onchain API directly: it keeps working, without
the Analyst-only extras. CoinGecko attribution, linked to CoinGecko, sits under the data on every screen that shows it.

## How it uses Solana

- **Mobile Wallet Adapter** via `@wallet-ui/react-native-kit`: connect, disconnect, Sign in with Solana, sign a message.
- **Buy**: a quote from Jupiter's API, the swap transaction built for your address, then `signAndSendTransaction` in
  your wallet. The buy screen repeats the verdict, and high-risk tokens need an "I understand" tick. The app checks your
  SOL balance first and never holds keys.
- **Seeker**: shows your `.skr` domain, and a "Seeker verified" badge when the wallet holds a Seeker Genesis Token.
- Mainnet by default (real data), with devnet in Settings for wallet testing.

## Try it

1. Download the APK from the latest [release](../../releases) and install it (allow installs from your browser).
2. To try the wallet features on an emulator, install Solana Mobile's Fake Wallet:
   `npx solana-mobile@latest device install fakewallet`.

## Build from source

Requirements: Node 20+, JDK 17, Android SDK (platform 36, NDK 27).

```bash
npm install
npx expo prebuild -p android
npx expo run:android          # debug build on a device or emulator
```

The app reads `EXPO_PUBLIC_PROXY_URL` at build time. Without it, the app uses the keyless public API directly.

Run the proxy locally (keyless unless you add a key):

```bash
npm --prefix proxy install
npm run proxy                  # http://localhost:8787 (the emulator reaches it at 10.0.2.2:8787)
```

Release builds are signed with your own key, read from the environment and never from the repo:
`SECOND_LOOK_KEYSTORE`, `SECOND_LOOK_KEYSTORE_PASSWORD`, `SECOND_LOOK_KEY_ALIAS` (see
[`plugins/with-release-signing.js`](plugins/with-release-signing.js)).

On Windows, keep the project in a short path such as `C:\sl`. The config plugin
[`plugins/with-short-native-paths.js`](plugins/with-short-native-paths.js) keeps CMake's object paths under the
260-character limit that otherwise breaks React Native's C++ build.

### Deploy the proxy (Vercel)

1. Import this repository in Vercel and set the **Root Directory** to `proxy`.
2. Add the environment variable `CG_API_KEY`, plus `CG_API_PLAN=demo` if it's a free demo key (the default is `pro`).
3. Build the app with `EXPO_PUBLIC_PROXY_URL=https://<your-project>.vercel.app`.

The proxy also serves `/.well-known/assetlinks.json` and `/icon.png`. With an https proxy URL, the app uses it as its
Mobile Wallet Adapter identity, so wallets show the Second Look icon and can verify that requests really come from
this app. If you sign the APK with your own key, set `APP_CERT_SHA256` to your certificate's SHA-256 fingerprint.

## Project layout

```
src/shared/           verdict engine, CoinGecko client, link extractor (shared with the proxy)
src/features/scan/    check screens, camera, report UI
src/features/watch/   watchlist, alert rules, background task, notifications
src/features/buy/     Jupiter quote and swap, signed in the wallet
src/app/              screens and navigation (Expo Router)
modules/share-intake/ native Android module for the share sheet and text selection
proxy/                Vercel functions that hold the CoinGecko key
plugins/              Expo config plugins (Windows path fix, release signing)
scripts/              sync-shared.mjs copies src/shared into the proxy; make-icons.ps1 draws the icons
```

## Privacy

No accounts and no analytics. Your watchlist and recent checks stay on the phone. The proxy sees the token addresses you
check and, if you use the wallet checkup, your public wallet address.

## License

Apache-2.0, like the [Solana Mobile template](https://github.com/solana-mobile/templates) it started from.
