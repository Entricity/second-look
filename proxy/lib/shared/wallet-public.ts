// GENERATED from src/shared/wallet-public.ts by scripts/sync-shared.mjs. Do not edit here.
// Wallet checkup without a CoinGecko key: balances from a public Solana RPC, prices and liquidity from
// CoinGecko's keyless GeckoTerminal API. No profit/loss (that needs the Analyst wallet endpoints).

import type { CgClient } from './coingecko'
import type { WalletHolding, WalletReport } from './types'
import { quickLevel } from './verdict'

const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb']
const WSOL = 'So11111111111111111111111111111111111111112'
const MULTI_MAX = 30
const MAX_MINTS = 59 // two price calls at most, plus wrapped SOL

export type RpcCall = (method: string, params: unknown[]) => Promise<any>

export function httpRpc(url: string, timeoutMs = 10_000, fetchImpl: typeof fetch = fetch): RpcCall {
  return async (method, params) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetchImpl(url, {
        body: JSON.stringify({ id: 1, jsonrpc: '2.0', method, params }),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
        signal: controller.signal,
      })
      if (res.status === 429) throw new Error('The public Solana network endpoint is busy. Try again in a minute.')
      if (!res.ok)
        throw new Error(`Could not read this wallet from the Solana network (error ${res.status}). Try again.`)
      const body = (await res.json()) as any
      if (body?.error) throw new Error(body.error.message ?? 'Solana RPC error')
      return body.result
    } finally {
      clearTimeout(timer)
    }
  }
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

export async function fetchWalletReportPublic(
  client: CgClient,
  rpc: RpcCall,
  owner: string,
  now = Date.now(),
): Promise<WalletReport> {
  const [lamports, ...accountLists] = await Promise.all([
    rpc('getBalance', [owner, { commitment: 'confirmed' }]).then((r) => Number(r?.value ?? 0)),
    ...TOKEN_PROGRAMS.map((programId) =>
      rpc('getTokenAccountsByOwner', [owner, { programId }, { commitment: 'confirmed', encoding: 'jsonParsed' }]).then(
        (r) => (r?.value ?? []) as any[],
      ),
    ),
  ])

  // Sum balances per mint; skip empty accounts.
  const byMint = new Map<string, number>()
  for (const acc of accountLists.flat()) {
    const info = acc?.account?.data?.parsed?.info
    const amount = num(info?.tokenAmount?.uiAmountString ?? info?.tokenAmount?.uiAmount)
    if (!info?.mint || !amount) continue
    byMint.set(info.mint, (byMint.get(info.mint) ?? 0) + amount)
  }
  const mints = [...byMint.keys()].filter((m) => m !== WSOL).slice(0, MAX_MINTS)
  const missing: string[] = ['pnl']
  if (byMint.size > MAX_MINTS) missing.push('holdings-truncated')

  const ask = [WSOL, ...mints]
  const tokens = new Map<string, any>()
  for (let i = 0; i < ask.length; i += MULTI_MAX) {
    try {
      const res = await client.get(`/networks/solana/tokens/multi/${ask.slice(i, i + MULTI_MAX).join(',')}`)
      for (const t of res?.data ?? []) if (t?.attributes?.address) tokens.set(t.attributes.address, t.attributes)
    } catch {
      missing.push('prices')
    }
  }

  const holdings: WalletHolding[] = []
  const sol = lamports / 1e9
  const solPrice = num(tokens.get(WSOL)?.price_usd)
  if (sol > 0 || byMint.has(WSOL)) {
    const bal = sol + (byMint.get(WSOL) ?? 0)
    holdings.push({
      address: WSOL,
      balance: bal,
      change24h: null,
      coingeckoId: 'solana',
      liquidityUsd: null,
      name: 'Solana',
      priceUsd: solPrice,
      quickLevel: 'green',
      quickReason: 'Native SOL',
      symbol: 'SOL',
      tokenType: 'native',
      valueUsd: solPrice !== null ? bal * solPrice : null,
    })
  }
  for (const mint of mints) {
    const t = tokens.get(mint)
    const balance = byMint.get(mint) ?? null
    const priceUsd = num(t?.price_usd)
    const liquidityUsd = num(t?.total_reserve_in_usd)
    const q = quickLevel({ hasPrice: priceUsd !== null, liquidityUsd })
    holdings.push({
      address: mint,
      balance,
      change24h: null,
      coingeckoId: t?.coingecko_coin_id ?? null,
      liquidityUsd,
      name: t?.name ?? 'Unknown token',
      priceUsd,
      quickLevel: q.level,
      quickReason: q.reason,
      symbol: t?.symbol ?? `${mint.slice(0, 4)}…`,
      tokenType: 'spl',
      valueUsd: priceUsd !== null && balance !== null ? priceUsd * balance : null,
    })
  }
  holdings.sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1))

  const kept = holdings.filter((h) => h.quickLevel !== 'red' || h.tokenType === 'native')
  const total = kept.reduce((s, h) => s + (h.valueUsd ?? 0), 0)
  return {
    address: owner,
    dataSource: client.source,
    fetchedAt: new Date(now).toISOString(),
    holdings: kept,
    missing,
    pnl: null,
    suspicious: holdings.filter((h) => h.quickLevel === 'red' && h.tokenType !== 'native'),
    totalValueUsd: kept.length ? total : 0,
  }
}
