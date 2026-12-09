// GENERATED from src/shared/coingecko.ts by scripts/sync-shared.mjs. Do not edit here.
// CoinGecko onchain API client and the token / wallet report builders.
// Works with fetch in React Native and in Node, so the proxy and the app's fallback share it.

import { hoursSince, toNum, toTri } from './num'
import type {
  ChartPoint,
  DataSource,
  FlowSummary,
  HolderRow,
  PoolSummary,
  TokenReport,
  TokenSnapshot,
  WalletHolding,
  WalletReport,
} from './types'
import { computeVerdict, quickLevel } from './verdict'

export type CgMode = 'pro' | 'demo' | 'public'

export class CgError extends Error {
  readonly status: number
  readonly path: string
  constructor(status: number, path: string, message?: string) {
    super(message ?? `CoinGecko request failed (${status}) for ${path}`)
    this.status = status
    this.path = path
  }
}

export interface CgClient {
  mode: CgMode
  source: DataSource
  get<T = any>(path: string, query?: Record<string, string | number | boolean | undefined>): Promise<T>
}

const BASES: Record<CgMode, string> = {
  demo: 'https://api.coingecko.com/api/v3/onchain',
  pro: 'https://pro-api.coingecko.com/api/v3/onchain',
  public: 'https://api.geckoterminal.com/api/v2',
}

export function createCgClient(opts: {
  mode: CgMode
  apiKey?: string
  fetchImpl?: typeof fetch
  timeoutMs?: number
}): CgClient {
  const { mode, apiKey, timeoutMs = 9000 } = opts
  const doFetch = opts.fetchImpl ?? fetch
  const headers: Record<string, string> = { accept: 'application/json' }
  if (mode === 'pro' && apiKey) headers['x-cg-pro-api-key'] = apiKey
  if (mode === 'demo' && apiKey) headers['x-cg-demo-api-key'] = apiKey
  if (mode === 'public') headers.accept = 'application/json;version=20230203'
  const source: DataSource = mode === 'pro' ? 'coingecko-pro' : mode === 'demo' ? 'coingecko-demo' : 'coingecko-public'

  return {
    async get(path, query) {
      // Built by hand: React Native's URLSearchParams is incomplete.
      const qs = Object.entries(query ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
      const url = `${BASES[mode]}${path}${qs ? `?${qs}` : ''}`
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const res = await doFetch(url, { headers, signal: controller.signal })
        if (!res.ok) throw new CgError(res.status, path)
        return (await res.json()) as any
      } catch (error) {
        if (error instanceof CgError) throw error
        throw new CgError(0, path, error instanceof Error ? error.message : 'Network error')
      } finally {
        clearTimeout(timer)
      }
    },
    mode,
    source,
  }
}

const NET = 'solana'
const stripId = (id: string | undefined | null) => (id ? id.replace(/^solana_/, '') : null)

/** Turns a pool address into the address of the token it trades (the non-SOL, non-stable side when possible). */
export async function resolvePoolToToken(client: CgClient, pool: string): Promise<string | null> {
  const res = await client.get(`/networks/${NET}/pools/${pool}`)
  const rel = res?.data?.relationships
  const base = stripId(rel?.base_token?.data?.id)
  const quote = stripId(rel?.quote_token?.data?.id)
  const boring = new Set([
    'So11111111111111111111111111111111111111112',
    'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  ])
  if (base && !boring.has(base)) return base
  return quote && !boring.has(quote) ? quote : base
}

function summarizePools(included: any[] | undefined, token: string, now: number): PoolSummary[] {
  return (included ?? [])
    .filter((x) => x?.type === 'pool')
    .map((p) => {
      const a = p.attributes ?? {}
      const tx = a.transactions ?? {}
      const pc = a.price_change_percentage ?? {}
      const vol = a.volume_usd ?? {}
      const createdAt: string | null = a.pool_created_at ?? null
      return {
        address: a.address,
        ageHours: hoursSince(createdAt, now),
        buys1h: toNum(tx.h1?.buys),
        buys24h: toNum(tx.h24?.buys),
        createdAt,
        dex: p.relationships?.dex?.data?.id ?? null,
        liquidityUsd: toNum(a.reserve_in_usd),
        name: a.name ?? '',
        priceChange1h: toNum(pc.h1),
        priceChange24h: toNum(pc.h24),
        sells1h: toNum(tx.h1?.sells),
        sells24h: toNum(tx.h24?.sells),
        tokenIsBase: stripId(p.relationships?.base_token?.data?.id) === token,
        volume24hUsd: toNum(vol.h24),
      } satisfies PoolSummary
    })
    .sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))
}

function flowFromPools(pools: PoolSummary[]): FlowSummary | null {
  if (!pools.length) return null
  const sum = (pick: (p: PoolSummary) => number | null) => pools.reduce((s, p) => s + (pick(p) ?? 0), 0)
  return {
    buyUsd1h: null,
    buyUsd24h: null,
    buys1h: sum((p) => p.buys1h),
    buys24h: sum((p) => p.buys24h),
    sellUsd1h: null,
    sellUsd24h: null,
    sells1h: sum((p) => p.sells1h),
    sells24h: sum((p) => p.sells24h),
    source: 'pool-counts',
  }
}

/** The trades endpoint returns at most this many of the latest trades from the past 24 hours. */
const TRADES_PER_PAGE = 300

/**
 * Buy and sell totals by dollar value from individual trades (Analyst plan). A busy token fills the page within
 * minutes, so a window only uses the trades if they reach back across all of it; otherwise that window takes the
 * pools' complete buy and sell counts (`counts`) instead of showing a partial total as if it were the whole window.
 */
function flowFromTrades(
  trades: any[] | undefined,
  token: string,
  now: number,
  counts: FlowSummary | null,
): FlowSummary | null {
  if (!trades?.length) return null
  let oldestHours = 0
  const flow: FlowSummary = {
    buyUsd1h: 0,
    buyUsd24h: 0,
    buys1h: 0,
    buys24h: 0,
    sellUsd1h: 0,
    sellUsd24h: 0,
    sells1h: 0,
    sells24h: 0,
    source: 'trades',
  }
  for (const t of trades) {
    const a = t?.attributes ?? {}
    const age = hoursSince(a.block_timestamp, now)
    // How far back the page reaches counts every trade on it, including ones left out of the totals.
    if (age !== null) oldestHours = Math.max(oldestHours, age)
    if (a.is_anomalous || age === null || age > 24) continue
    const usd = toNum(a.volume_in_usd) ?? 0
    // "kind" is relative to the pool's base token, so work out the direction for our token.
    const isBuy = a.to_token_address === token ? true : a.from_token_address === token ? false : a.kind === 'buy'
    if (isBuy) {
      flow.buys24h += 1
      flow.buyUsd24h = (flow.buyUsd24h ?? 0) + usd
      if (age <= 1) {
        flow.buys1h += 1
        flow.buyUsd1h = (flow.buyUsd1h ?? 0) + usd
      }
    } else {
      flow.sells24h += 1
      flow.sellUsd24h = (flow.sellUsd24h ?? 0) + usd
      if (age <= 1) {
        flow.sells1h += 1
        flow.sellUsd1h = (flow.sellUsd1h ?? 0) + usd
      }
    }
  }
  // A full page means older trades were left out.
  const covers = (hours: number) => trades.length < TRADES_PER_PAGE || oldestHours >= hours
  if (covers(24)) return flow
  if (!counts) return null
  if (!covers(1)) return counts
  return { ...flow, buyUsd24h: null, buys24h: counts.buys24h, sellUsd24h: null, sells24h: counts.sells24h }
}

function holdersFrom(res: any): HolderRow[] | null {
  const list = res?.data?.attributes?.holders
  if (!Array.isArray(list)) return null
  return list.map((h: any, i: number) => ({
    address: h.address,
    label: h.label ?? null,
    percent: toNum(h.percentage),
    rank: toNum(h.rank) ?? i + 1,
    valueUsd: toNum(h.value),
  }))
}

function chartFrom(res: any): ChartPoint[] | null {
  const list = res?.data?.attributes?.ohlcv_list
  if (!Array.isArray(list) || list.length < 2) return null
  return list
    .map((row: any[]) => ({ c: toNum(row[4]) ?? 0, t: toNum(row[0]) ?? 0 }))
    .filter((p: ChartPoint) => p.t > 0 && p.c > 0)
    .sort((a: ChartPoint, b: ChartPoint) => a.t - b.t)
}

export interface TokenReportOptions {
  /** Ask for Analyst-plan sections (top holders, trades). Ignored on the public API. */
  premium?: boolean
  /** Skip the price chart (saves a request). */
  skipChart?: boolean
  now?: number
}

/**
 * Loads everything Second Look shows for one token and scores it.
 * `address` can be a token mint or a pool address; pools are resolved to their token.
 */
export async function fetchTokenReport(
  client: CgClient,
  input: { address: string; kind?: 'token' | 'pool' | 'unknown' },
  opts: TokenReportOptions = {},
): Promise<TokenReport> {
  const now = opts.now ?? Date.now()
  const premium = (opts.premium ?? true) && client.mode !== 'public'
  let address = input.address

  if (input.kind === 'pool') {
    address = (await resolvePoolToToken(client, address)) ?? address
  }

  const tokenPath = (a: string) => `/networks/${NET}/tokens/${a}`
  let tokenRes: any
  try {
    tokenRes = await client.get(tokenPath(address), { include: 'top_pools' })
  } catch (error) {
    // A DexScreener link or a bare address might be a pool. Try that before giving up.
    if (error instanceof CgError && error.status === 404 && input.kind !== 'token') {
      const resolved = await resolvePoolToToken(client, address).catch(() => null)
      if (!resolved) throw error
      address = resolved
      tokenRes = await client.get(tokenPath(address), { include: 'top_pools' })
    } else {
      throw error
    }
  }

  const missing: string[] = []
  const getInfo = async () => {
    try {
      return await client.get(`${tokenPath(address)}/info`)
    } catch (error) {
      // One retry: the free tier rate-limits bursts, and the verdict depends on these fields.
      if (error instanceof CgError && (error.status === 429 || error.status === 0)) {
        await new Promise((r) => setTimeout(r, 1200))
        return client.get(`${tokenPath(address)}/info`)
      }
      throw error
    }
  }
  const [infoR, holdersR, tradesR] = await Promise.allSettled([
    getInfo(),
    premium ? client.get(`${tokenPath(address)}/top_holders`, { holders: 10 }) : Promise.reject(new Error('skip')),
    premium
      ? client.get(`${tokenPath(address)}/trades`, { per_page: TRADES_PER_PAGE, trading_period: '1d' })
      : Promise.reject(new Error('skip')),
  ])
  const info = infoR.status === 'fulfilled' ? infoR.value?.data?.attributes ?? {} : {}
  if (infoR.status === 'rejected') missing.push('info')
  if (holdersR.status === 'rejected') missing.push('top_holders')
  if (tradesR.status === 'rejected') missing.push('trades')

  const t = tokenRes?.data?.attributes ?? {}
  const pools = summarizePools(tokenRes?.included, address, now)

  let chart: ChartPoint[] | null = null
  if (!opts.skipChart && pools[0]) {
    // Hourly candles for the last 48 hours; 5-minute candles for tokens younger than a day,
    // which would otherwise get only a handful of points.
    const knownAges = pools.map((p) => p.ageHours).filter((h): h is number => h !== null)
    const young = knownAges.length > 0 && Math.max(...knownAges) < 24
    try {
      const ohlcv = await client.get(
        `/networks/${NET}/pools/${pools[0].address}/ohlcv/${young ? 'minute' : 'hour'}`,
        young
          ? { aggregate: 5, currency: 'usd', limit: 288, token: address }
          : { aggregate: 1, currency: 'usd', limit: 48, token: address },
      )
      chart = chartFrom(ohlcv)
    } catch {
      missing.push('chart')
    }
  }

  const poolFlow = flowFromPools(pools)
  const tradesFlow = tradesR.status === 'fulfilled' ? flowFromTrades(tradesR.value?.data, address, now, poolFlow) : null
  const flow = tradesFlow ?? poolFlow
  const top = pools[0]
  const ages = pools.map((p) => p.ageHours).filter((h): h is number => h !== null)
  const dist = info.holders?.distribution_percentage ?? {}
  const lp = info.launchpad_details ?? t.launchpad_details ?? null
  const priceUsd = toNum(t.price_usd)

  const base = {
    address,
    categories: Array.isArray(info.categories) ? info.categories : [],
    chart,
    coingeckoId: t.coingecko_coin_id ?? info.coingecko_coin_id ?? null,
    decimals: toNum(t.decimals ?? info.decimals),
    devHoldingPercent: toNum(info.developer_holding_percentage),
    fdvUsd: toNum(t.fdv_usd),
    flow,
    freezeAuthority: toTri(info.freeze_authority),
    gtScore: toNum(info.gt_score),
    gtVerified: info.gt_verified === true,
    hasMarket: priceUsd !== null && pools.length > 0,
    holdersCount: toNum(info.holders?.count),
    infoMissing: infoR.status === 'rejected',
    honeypot: toTri(info.is_honeypot),
    imageUrl: info.image_url ?? info.image?.large ?? t.image_url ?? null,
    launchpad: lp
      ? { completed: lp.completed === true, graduationPercent: toNum(lp.graduation_percentage) }
      : null,
    links: {
      telegram: info.telegram_handle ? `https://t.me/${info.telegram_handle}` : null,
      twitter: info.twitter_handle ? `https://x.com/${info.twitter_handle}` : null,
      website: Array.isArray(info.websites) && info.websites[0] ? info.websites[0] : null,
    },
    liquidityUsd: toNum(t.total_reserve_in_usd),
    marketCapUsd: toNum(t.market_cap_usd),
    mintAuthority: toTri(info.mint_authority),
    name: t.name ?? info.name ?? 'Unknown token',
    network: 'solana' as const,
    oldestPoolAgeHours: ages.length ? Math.max(...ages) : null,
    pools,
    priceChange1h: top?.priceChange1h ?? null,
    priceChange24h: top?.priceChange24h ?? null,
    priceUsd,
    symbol: t.symbol ?? info.symbol ?? '???',
    top10Percent: toNum(dist.top_10),
    topHolders: holdersR.status === 'fulfilled' ? holdersFrom(holdersR.value) : null,
    volume24hUsd: toNum(t.volume_usd?.h24),
  }

  const { hasMarket, infoMissing, ...rest } = base
  return {
    ...rest,
    dataSource: client.source,
    fetchedAt: new Date(now).toISOString(),
    missing,
    verdict: computeVerdict(base),
  }
}

/** Price and liquidity for up to 30 tokens in one request, for the watchlist and background checks. */
export async function fetchSnapshots(client: CgClient, addresses: string[], now = Date.now()): Promise<TokenSnapshot[]> {
  const unique = [...new Set(addresses)].slice(0, 30)
  if (!unique.length) return []
  const res = await client.get(`/networks/${NET}/tokens/multi/${unique.join(',')}`, { include: 'top_pools' })
  const poolsById = new Map<string, any>()
  for (const inc of res?.included ?? []) if (inc?.type === 'pool') poolsById.set(inc.id, inc)
  return (res?.data ?? []).map((d: any) => {
    const a = d.attributes ?? {}
    const topPoolId = d.relationships?.top_pools?.data?.[0]?.id
    const pool = topPoolId ? poolsById.get(topPoolId)?.attributes : null
    const priceUsd = toNum(a.price_usd)
    const liquidityUsd = toNum(a.total_reserve_in_usd)
    const ch1 = toNum(pool?.price_change_percentage?.h1)
    const ch24 = toNum(pool?.price_change_percentage?.h24)
    const q = quickLevel({
      ageHours: hoursSince(pool?.pool_created_at, now),
      hasPrice: priceUsd !== null,
      liquidityUsd,
      priceChange1h: ch1,
      priceChange24h: ch24,
    })
    return {
      address: a.address,
      fetchedAt: new Date(now).toISOString(),
      imageUrl: a.image_url && a.image_url !== 'missing.png' ? a.image_url : null,
      liquidityUsd,
      name: a.name ?? '',
      priceChange1h: ch1,
      priceChange24h: ch24,
      priceUsd,
      quickLevel: q.level,
      symbol: a.symbol ?? '',
      volume24hUsd: toNum(a.volume_usd?.h24),
    } satisfies TokenSnapshot
  })
}

export interface TrendingItem extends TokenSnapshot {
  poolAddress: string
  poolName: string
  ageHours: number | null
  quickReason: string
}

/** Trending Solana pools, one row per token, with a quick read on each. */
export async function fetchTrending(client: CgClient, now = Date.now()): Promise<TrendingItem[]> {
  const res = await client.get(`/networks/${NET}/trending_pools`, { duration: '1h', include: 'base_token', page: 1 })
  const tokens = new Map<string, any>()
  for (const inc of res?.included ?? []) if (inc?.type === 'token') tokens.set(inc.id, inc.attributes)
  const seen = new Set<string>()
  const items: TrendingItem[] = []
  for (const p of res?.data ?? []) {
    const a = p.attributes ?? {}
    const tokenId = p.relationships?.base_token?.data?.id
    const address = stripId(tokenId)
    if (!address || seen.has(address)) continue
    seen.add(address)
    const tok = tokens.get(tokenId) ?? {}
    const liquidityUsd = toNum(a.reserve_in_usd)
    const ch1 = toNum(a.price_change_percentage?.h1)
    const ch24 = toNum(a.price_change_percentage?.h24)
    const ageHours = hoursSince(a.pool_created_at, now)
    const priceUsd = toNum(a.base_token_price_usd)
    const q = quickLevel({ ageHours, hasPrice: priceUsd !== null, liquidityUsd, priceChange1h: ch1, priceChange24h: ch24 })
    items.push({
      address,
      ageHours,
      fetchedAt: new Date(now).toISOString(),
      imageUrl: tok.image_url && tok.image_url !== 'missing.png' ? tok.image_url : null,
      liquidityUsd,
      name: tok.name ?? a.name ?? '',
      poolAddress: a.address,
      poolName: a.name ?? '',
      priceChange1h: ch1,
      priceChange24h: ch24,
      priceUsd,
      quickLevel: q.level,
      quickReason: q.reason,
      symbol: tok.symbol ?? String(a.name ?? '').split(' / ')[0],
      volume24hUsd: toNum(a.volume_usd?.h24),
    })
  }
  return items
}

/** Every token a wallet holds on Solana, with a quick read and the wallet's PnL. Needs the Analyst plan. */
export async function fetchWalletReport(client: CgClient, owner: string, now = Date.now()): Promise<WalletReport> {
  const missing: string[] = []
  const [balR, pnlR] = await Promise.allSettled([
    client.get(`/wallets/${owner}/balances`, { networks: NET, per_page: 100, sort: 'value_usd_desc' }),
    client.get(`/wallets/${owner}/pnl`, { networks: NET, per_page: 50 }),
  ])
  if (balR.status === 'rejected') throw balR.reason
  const attrs = balR.value?.data?.attributes ?? {}
  const holdings: WalletHolding[] = (attrs.balances ?? []).map((b: any) => {
    const decimals = toNum(b.decimals) ?? 0
    const balance = toNum(b.balance) ?? (toNum(b.balance_raw) !== null ? (toNum(b.balance_raw) as number) / 10 ** decimals : null)
    const priceUsd = toNum(b.price_usd)
    const liquidityUsd = toNum(b.total_reserve_in_usd)
    const tokenType = b.token_type === 'native' ? 'native' : b.token_type === 'spl' ? 'spl' : 'other'
    const q =
      tokenType === 'native'
        ? { level: 'green' as const, reason: 'Native SOL' }
        : quickLevel({ hasPrice: priceUsd !== null, liquidityUsd, priceChange24h: toNum(b.h24_price_change_percentage) })
    return {
      address: b.address,
      balance,
      change24h: toNum(b.h24_price_change_percentage),
      coingeckoId: b.coingecko_coin_id ?? null,
      liquidityUsd,
      name: b.name ?? 'Unknown token',
      priceUsd,
      quickLevel: q.level,
      quickReason: q.reason,
      symbol: b.symbol ?? '???',
      tokenType,
      valueUsd: toNum(b.value_usd),
    } satisfies WalletHolding
  })

  let pnl: WalletReport['pnl'] = null
  if (pnlR.status === 'fulfilled') {
    const p = pnlR.value?.data?.attributes ?? {}
    pnl = {
      realizedUsd: toNum(p.total_realized_pnl_usd),
      tokens: (p.token_stats ?? []).map((s: any) => ({
        address: s.address,
        realizedUsd: toNum(s.realized_pnl_usd),
        symbol: s.symbol ?? '',
        unrealizedUsd: toNum(s.unrealized_pnl_usd),
      })),
      unrealizedUsd: toNum(p.total_unrealized_pnl_usd),
    }
  } else {
    missing.push('pnl')
  }

  return {
    address: owner,
    dataSource: client.source,
    fetchedAt: new Date(now).toISOString(),
    holdings: holdings.filter((h) => h.quickLevel !== 'red' || h.tokenType === 'native'),
    missing,
    pnl,
    suspicious: holdings.filter((h) => h.quickLevel === 'red' && h.tokenType !== 'native'),
    totalValueUsd: toNum(attrs.total_value_usd),
  }
}
