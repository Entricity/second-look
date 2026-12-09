// GENERATED from src/shared/types.ts by scripts/sync-shared.mjs. Do not edit here.
// Shared between the app and the proxy (proxy/lib/shared is a copy: run `npm run sync-shared`).
// Keep this folder free of React Native imports.

export type Severity = 'danger' | 'caution' | 'good' | 'info'
export type Level = 'green' | 'yellow' | 'red' | 'unknown'
export type TriState = 'yes' | 'no' | 'unknown'
export type DataSource = 'coingecko-pro' | 'coingecko-demo' | 'coingecko-public'

export interface Flag {
  id: string
  severity: Severity
  /** Short title shown on the flag row, e.g. "Creator can freeze your tokens". */
  title: string
  /** One or two plain-English sentences. */
  detail: string
  /** Lower-case fragment used to build the headline, e.g. "the creator can still freeze your tokens". */
  short: string
  /** Points taken off the 100-point score. 0 for good and info flags. */
  weight: number
  /** A critical flag forces a red verdict on its own. */
  critical?: boolean
}

export interface Verdict {
  level: Level
  score: number
  label: string
  headline: string
  flags: Flag[]
}

export interface PoolSummary {
  address: string
  name: string
  dex: string | null
  liquidityUsd: number | null
  createdAt: string | null
  ageHours: number | null
  volume24hUsd: number | null
  buys1h: number | null
  sells1h: number | null
  buys24h: number | null
  sells24h: number | null
  priceChange1h: number | null
  priceChange24h: number | null
  /** True when the scanned token is the pool's base token. */
  tokenIsBase: boolean
}

export interface HolderRow {
  rank: number
  address: string
  label: string | null
  percent: number | null
  valueUsd: number | null
}

export interface FlowSummary {
  /** Where the numbers come from: individual trades (Analyst plan) or pool trade counts (any plan). */
  source: 'trades' | 'pool-counts'
  buys1h: number
  sells1h: number
  buyUsd1h: number | null
  sellUsd1h: number | null
  buys24h: number
  sells24h: number
  buyUsd24h: number | null
  sellUsd24h: number | null
}

export interface ChartPoint {
  /** Unix seconds. */
  t: number
  /** Close price in USD. */
  c: number
}

export interface TokenReport {
  network: 'solana'
  address: string
  name: string
  symbol: string
  imageUrl: string | null
  coingeckoId: string | null
  decimals: number | null
  priceUsd: number | null
  priceChange1h: number | null
  priceChange24h: number | null
  marketCapUsd: number | null
  fdvUsd: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  holdersCount: number | null
  top10Percent: number | null
  devHoldingPercent: number | null
  mintAuthority: TriState
  freezeAuthority: TriState
  honeypot: TriState
  gtScore: number | null
  gtVerified: boolean
  categories: string[]
  launchpad: { completed: boolean; graduationPercent: number | null } | null
  links: { website: string | null; twitter: string | null; telegram: string | null }
  /** Age of the oldest pool we saw, in hours. */
  oldestPoolAgeHours: number | null
  pools: PoolSummary[]
  topHolders: HolderRow[] | null
  flow: FlowSummary | null
  chart: ChartPoint[] | null
  verdict: Verdict
  dataSource: DataSource
  fetchedAt: string
  /** Sections we could not load, e.g. ["top_holders"] on the free tier. */
  missing: string[]
}

/** Compact numbers for the watchlist and background checks. */
export interface TokenSnapshot {
  address: string
  symbol: string
  name: string
  imageUrl: string | null
  priceUsd: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  priceChange1h: number | null
  priceChange24h: number | null
  quickLevel: Level
  fetchedAt: string
}

export interface WalletHolding {
  address: string
  symbol: string
  name: string
  balance: number | null
  priceUsd: number | null
  valueUsd: number | null
  liquidityUsd: number | null
  change24h: number | null
  coingeckoId: string | null
  tokenType: 'native' | 'spl' | 'other'
  /** Quick read from price and liquidity alone; open the token for the full check. */
  quickLevel: Level
  quickReason: string
}

export interface WalletReport {
  address: string
  totalValueUsd: number | null
  holdings: WalletHolding[]
  suspicious: WalletHolding[]
  pnl: {
    realizedUsd: number | null
    unrealizedUsd: number | null
    tokens: { address: string; symbol: string; realizedUsd: number | null; unrealizedUsd: number | null }[]
  } | null
  dataSource: DataSource
  fetchedAt: string
  missing: string[]
}
