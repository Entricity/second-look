// GENERATED from src/shared/extract.ts by scripts/sync-shared.mjs. Do not edit here.
// Pull a Solana address out of whatever the user scanned, shared or pasted.

const BASE58 = /[1-9A-HJ-NP-Za-km-z]{32,44}/g
const BASE58_EXACT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function isSolanaAddress(value: string): boolean {
  return BASE58_EXACT.test(value)
}

export interface ExtractedAddress {
  address: string
  /** 'token' when the source says it's a token mint, 'pool' for a pool or pair, 'unknown' for a bare address. */
  kind: 'token' | 'pool' | 'unknown'
  source: string
}

interface UrlRule {
  host: RegExp
  kind: 'token' | 'pool'
  path: RegExp
  source: string
}

// Order matters: the first rule whose host and path both match wins.
const URL_RULES: UrlRule[] = [
  { host: /(^|\.)dexscreener\.com$/, kind: 'pool', path: /^\/solana\/([1-9A-HJ-NP-Za-km-z]{32,44})/, source: 'DexScreener' },
  { host: /(^|\.)geckoterminal\.com$/, kind: 'pool', path: /^\/solana\/pools\/([1-9A-HJ-NP-Za-km-z]{32,44})/, source: 'GeckoTerminal' },
  { host: /(^|\.)birdeye\.so$/, kind: 'token', path: /^\/(?:solana\/)?token\/([1-9A-HJ-NP-Za-km-z]{32,44})/, source: 'Birdeye' },
  { host: /(^|\.)pump\.fun$/, kind: 'token', path: /^\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})/, source: 'pump.fun' },
  { host: /(^|\.)solscan\.io$/, kind: 'token', path: /^\/token\/([1-9A-HJ-NP-Za-km-z]{32,44})/, source: 'Solscan' },
  { host: /(^|\.)explorer\.solana\.com$/, kind: 'token', path: /^\/address\/([1-9A-HJ-NP-Za-km-z]{32,44})/, source: 'Solana Explorer' },
  { host: /(^|\.)jup\.ag$/, kind: 'token', path: /([1-9A-HJ-NP-Za-km-z]{32,44})/, source: 'Jupiter' },
  { host: /(^|\.)raydium\.io$/, kind: 'token', path: /([1-9A-HJ-NP-Za-km-z]{32,44})/, source: 'Raydium' },
]

const WSOL = 'So11111111111111111111111111111111111111112'

// React Native's URL class is incomplete, so links are split with a regex instead.
function parseUrl(raw: string): { host: string; pathname: string; search: string } | null {
  const m = raw.match(/^[a-z][a-z0-9+.-]*:\/\/(?:[^@/?#]*@)?([^/?#:]+)(?::\d+)?([^?#]*)(\?[^#]*)?/i)
  if (!m) return null
  return { host: m[1].toLowerCase(), pathname: m[2] || '/', search: m[3] ?? '' }
}

function fromUrl(raw: string): ExtractedAddress | null {
  const url = parseUrl(raw)
  if (!url) return null
  const host = url.host
  for (const rule of URL_RULES) {
    if (!rule.host.test(host)) continue
    const target = rule.source === 'Jupiter' || rule.source === 'Raydium' ? `${url.pathname}${url.search}` : url.pathname
    // Jupiter and Raydium links name two tokens (sell-buy); prefer the one that isn't wrapped SOL.
    const all = [...target.matchAll(BASE58)].map((m) => m[0]).filter((a) => a !== WSOL)
    const first = rule.source === 'Jupiter' || rule.source === 'Raydium' ? all[all.length - 1] : target.match(rule.path)?.[1]
    if (first) return { address: first, kind: rule.kind, source: rule.source }
  }
  return null
}

function fromSolanaPay(raw: string): ExtractedAddress | null {
  if (!raw.toLowerCase().startsWith('solana:')) return null
  const mint = raw.match(/[?&]spl-token=([1-9A-HJ-NP-Za-km-z]{32,44})/)?.[1]
  if (mint && isSolanaAddress(mint)) return { address: mint, kind: 'token', source: 'Solana Pay' }
  return null
}

/**
 * Finds the most likely token or pool address in free text: a link from a DEX or explorer,
 * a Solana Pay URI, or a bare base58 address. Returns null when nothing looks like an address.
 */
export function extractAddress(text: string | null | undefined): ExtractedAddress | null {
  if (!text) return null
  const trimmed = text.trim()
  if (!trimmed) return null

  const pay = fromSolanaPay(trimmed)
  if (pay) return pay

  // Look at every URL in the text (shared posts often wrap the link in other words).
  const urls = trimmed.match(/https?:\/\/[^\s<>"')]+/gi) ?? []
  for (const u of urls) {
    const hit = fromUrl(u)
    if (hit) return hit
  }
  if (/^[a-z]+:\/\//i.test(trimmed)) {
    const hit = fromUrl(trimmed)
    if (hit) return hit
  }

  const bare = [...trimmed.matchAll(BASE58)].map((m) => m[0]).filter((a) => a !== WSOL)
  if (bare.length > 0) return { address: bare[0], kind: 'unknown', source: 'shared text' }
  if (trimmed.includes(WSOL)) return { address: WSOL, kind: 'token', source: 'shared text' }
  return null
}
