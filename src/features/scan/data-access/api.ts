// Where the app gets its data. The Second Look proxy (holds the CoinGecko Analyst key) comes first.
// If the proxy can't be reached, the core checks fall back to CoinGecko's keyless public API,
// so the app never ships a key and still works offline from the server.

import {
  CgError,
  createCgClient,
  fetchSnapshots,
  fetchTokenReport,
  fetchTrending,
  type TrendingItem,
} from '@/shared/coingecko'
import type { TokenReport, TokenSnapshot, WalletReport } from '@/shared/types'
import { fetchWalletReportPublic, httpRpc } from '@/shared/wallet-public'

export const PROXY_URL = (process.env.EXPO_PUBLIC_PROXY_URL ?? '').replace(/\/$/, '')

const publicClient = createCgClient({ mode: 'public', timeoutMs: 10_000 })
// Wallet holdings live on mainnet whatever cluster the app targets.
const publicRpc = httpRpc('https://api.mainnet-beta.solana.com')

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function getJson<T>(path: string, timeoutMs = 12_000): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${PROXY_URL}${path}`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new ApiError(res.status, body?.error ?? `Request failed (${res.status})`)
    return body as T
  } finally {
    clearTimeout(timer)
  }
}

/** True for answers the fallback can't fix (bad address, unknown token): show them instead of retrying elsewhere. */
function isFinal(error: unknown) {
  return error instanceof ApiError && (error.status === 400 || error.status === 404)
}

function friendly(error: unknown): Error {
  if (error instanceof ApiError) return error
  if (error instanceof CgError) {
    if (error.status === 404) return new ApiError(404, 'CoinGecko has no data for that address on Solana.')
    if (error.status === 429)
      return new ApiError(429, 'CoinGecko is rate-limiting free requests. Try again in a minute.')
    return new ApiError(error.status || 503, 'Could not reach CoinGecko. Check your connection and try again.')
  }
  return error instanceof Error ? error : new Error(String(error))
}

export type DataPath = 'proxy' | 'direct'

export async function getTokenReport(
  address: string,
  kind: 'token' | 'pool' | 'unknown' = 'unknown',
): Promise<TokenReport & { via: DataPath }> {
  if (PROXY_URL) {
    try {
      const report = await getJson<TokenReport>(`/api/token?address=${address}&kind=${kind}`)
      return { ...report, via: 'proxy' }
    } catch (error) {
      if (isFinal(error)) throw error
    }
  }
  try {
    const report = await fetchTokenReport(publicClient, { address, kind }, { premium: false })
    return { ...report, via: 'direct' }
  } catch (error) {
    throw friendly(error)
  }
}

export async function getTrending(): Promise<TrendingItem[]> {
  if (PROXY_URL) {
    try {
      return (await getJson<{ items: TrendingItem[] }>('/api/trending')).items
    } catch {
      // fall through to the public API
    }
  }
  try {
    return await fetchTrending(publicClient)
  } catch (error) {
    throw friendly(error)
  }
}

export async function getSnapshots(addresses: string[]): Promise<TokenSnapshot[]> {
  if (!addresses.length) return []
  if (PROXY_URL) {
    try {
      return (await getJson<{ snapshots: TokenSnapshot[] }>(`/api/watch?addresses=${addresses.slice(0, 30).join(',')}`))
        .snapshots
    } catch {
      // fall through
    }
  }
  try {
    return await fetchSnapshots(publicClient, addresses)
  } catch (error) {
    throw friendly(error)
  }
}

/** Wallet checkups use the Analyst wallet endpoints through the proxy; without it, balances from a public RPC plus keyless prices. */
export async function getWalletReport(owner: string): Promise<WalletReport> {
  if (PROXY_URL) {
    try {
      return await getJson<WalletReport>(`/api/wallet?address=${owner}`, 15_000)
    } catch (error) {
      if (isFinal(error)) throw error
      // fall through to the keyless checkup
    }
  }
  try {
    return await fetchWalletReportPublic(publicClient, publicRpc, owner)
  } catch (error) {
    throw friendly(error)
  }
}
