// The watchlist lives on the phone (MMKV). Each item keeps the numbers it had when you started watching,
// and the background check compares fresh CoinGecko data against them.
import { useEffect, useState } from 'react'
import { createMMKV } from 'react-native-mmkv'

import { formatPct, formatUsd } from '@/shared/num'
import type { Level, TokenSnapshot } from '@/shared/types'

export interface WatchAlertRules {
  /** Alert when liquidity falls this many percent below the reference. */
  liquidityDropPct: number
  /** Alert when the price falls this many percent between checks. */
  priceDropPct: number
  priceAbove: number | null
  priceBelow: number | null
}

export interface WatchItem {
  address: string
  symbol: string
  name: string
  imageUrl: string | null
  addedAt: number
  /** Reference values: set when added, and reset after each liquidity alert. */
  ref: { priceUsd: number | null; liquidityUsd: number | null; level: Level }
  last: (Pick<TokenSnapshot, 'priceUsd' | 'liquidityUsd' | 'priceChange1h' | 'priceChange24h' | 'quickLevel'> & { checkedAt: number }) | null
  rules: WatchAlertRules
  /** The price targets that already fired, so each fires once until the price crosses back. */
  fired?: { above: number | null; below: number | null }
  lastAlert: { at: number; title: string } | null
}

export interface WatchAlert {
  address: string
  symbol: string
  title: string
  body: string
  kind: 'liquidity' | 'price-drop' | 'risk' | 'price-above' | 'price-below'
}

export const DEFAULT_RULES: WatchAlertRules = { liquidityDropPct: 30, priceAbove: null, priceBelow: null, priceDropPct: 25 }

const storage = createMMKV({ id: 'second-look-watch' })
const KEY = 'watchlist-v1'
const LOG_KEY = 'watch-log-v1'
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

export function getWatchlist(): WatchItem[] {
  try {
    return JSON.parse(storage.getString(KEY) ?? '[]') as WatchItem[]
  } catch {
    return []
  }
}

function save(items: WatchItem[]) {
  storage.set(KEY, JSON.stringify(items))
  notify()
}

export function isWatching(address: string) {
  return getWatchlist().some((w) => w.address === address)
}

export function addToWatchlist(token: {
  address: string
  symbol: string
  name: string
  imageUrl: string | null
  priceUsd: number | null
  liquidityUsd: number | null
  level: Level
}) {
  const items = getWatchlist().filter((w) => w.address !== token.address)
  items.unshift({
    addedAt: Date.now(),
    address: token.address,
    imageUrl: token.imageUrl,
    last: null,
    lastAlert: null,
    name: token.name,
    ref: { level: token.level, liquidityUsd: token.liquidityUsd, priceUsd: token.priceUsd },
    rules: { ...DEFAULT_RULES },
    symbol: token.symbol,
  })
  save(items.slice(0, 30))
}

export function removeFromWatchlist(address: string) {
  save(getWatchlist().filter((w) => w.address !== address))
}

export function updateRules(address: string, rules: Partial<WatchAlertRules>) {
  save(getWatchlist().map((w) => (w.address === address ? { ...w, rules: { ...w.rules, ...rules } } : w)))
}

const LEVEL_RANK: Record<Level, number> = { green: 0, red: 2, unknown: 1, yellow: 1 }

/** Compares fresh snapshots with the watchlist, saves them, and returns the alerts to send. */
export function applySnapshots(snapshots: TokenSnapshot[], now = Date.now()): WatchAlert[] {
  const bySymbol = new Map(snapshots.map((s) => [s.address, s]))
  const alerts: WatchAlert[] = []
  const items = getWatchlist().map((item) => {
    const snap = bySymbol.get(item.address)
    if (!snap) return item
    const next: WatchItem = {
      ...item,
      last: {
        checkedAt: now,
        liquidityUsd: snap.liquidityUsd,
        priceChange1h: snap.priceChange1h,
        priceChange24h: snap.priceChange24h,
        priceUsd: snap.priceUsd,
        quickLevel: snap.quickLevel,
      },
    }
    const push = (kind: WatchAlert['kind'], title: string, body: string) => {
      alerts.push({ address: item.address, body, kind, symbol: item.symbol, title })
      next.lastAlert = { at: now, title }
    }

    const refLiq = item.ref.liquidityUsd
    const liq = snap.liquidityUsd
    if (refLiq && liq !== null && refLiq > 0) {
      const drop = ((refLiq - liq) / refLiq) * 100
      if (drop >= item.rules.liquidityDropPct) {
        push(
          'liquidity',
          `${item.symbol}: liquidity pulled`,
          `Liquidity fell ${drop.toFixed(0)}%, from ${formatUsd(refLiq)} to ${formatUsd(liq)}. Selling may get hard.`,
        )
        next.ref = { ...next.ref, liquidityUsd: liq }
      }
    }

    const prevPrice = item.last?.priceUsd ?? item.ref.priceUsd
    const price = snap.priceUsd
    if (prevPrice && price !== null && prevPrice > 0) {
      const change = ((price - prevPrice) / prevPrice) * 100
      if (change <= -item.rules.priceDropPct) {
        push('price-drop', `${item.symbol} dropped ${Math.abs(change).toFixed(0)}%`, `Now ${formatUsd(price, { compact: false })} (${formatPct(change)} since the last check).`)
      }
    }
    // Price targets fire once when met (also right after you set one that is already met),
    // and re-arm when the price moves back across the line.
    const fired = { above: item.fired?.above ?? null, below: item.fired?.below ?? null }
    const above = item.rules.priceAbove
    if (price !== null && above !== null) {
      if (price >= above) {
        if (fired.above !== above) {
          push('price-above', `${item.symbol} hit your target`, `Price is ${formatUsd(price, { compact: false })}, at or above ${formatUsd(above, { compact: false })}.`)
          fired.above = above
        }
      } else fired.above = null
    }
    const below = item.rules.priceBelow
    if (price !== null && below !== null) {
      if (price <= below) {
        if (fired.below !== below) {
          push('price-below', `${item.symbol} fell below your alert`, `Price is ${formatUsd(price, { compact: false })}, at or below ${formatUsd(below, { compact: false })}.`)
          fired.below = below
        }
      } else fired.below = null
    }
    next.fired = fired

    const prevLevel = item.last?.quickLevel ?? item.ref.level
    if (LEVEL_RANK[snap.quickLevel] > LEVEL_RANK[prevLevel] && snap.quickLevel === 'red') {
      push('risk', `${item.symbol} now looks high risk`, 'Its liquidity or price just crossed a danger line. Open Second Look for the full check.')
    }
    return next
  })
  save(items)
  if (alerts.length) logAlerts(alerts, now)
  return alerts
}

export interface AlertLogEntry extends WatchAlert {
  at: number
}

function logAlerts(alerts: WatchAlert[], now: number) {
  const log = getAlertLog()
  storage.set(LOG_KEY, JSON.stringify([...alerts.map((a) => ({ ...a, at: now })), ...log].slice(0, 50)))
}

export function getAlertLog(): AlertLogEntry[] {
  try {
    return JSON.parse(storage.getString(LOG_KEY) ?? '[]') as AlertLogEntry[]
  } catch {
    return []
  }
}

export function useWatchlist(): WatchItem[] {
  const [items, setItems] = useState(getWatchlist)
  useEffect(() => {
    const update = () => setItems(getWatchlist())
    listeners.add(update)
    return () => {
      listeners.delete(update)
    }
  }, [])
  return items
}

export function useIsWatching(address: string): boolean {
  const list = useWatchlist()
  return list.some((w) => w.address === address)
}
