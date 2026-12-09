import type { IncomingMessage, ServerResponse } from 'node:http'

import { CgError, createCgClient, type CgClient, type CgMode } from './shared/coingecko'

export type Req = IncomingMessage
export type Res = ServerResponse

export function query(req: Req): Record<string, string> {
  const raw = req.url ?? '/'
  const q = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : ''
  const out: Record<string, string> = {}
  for (const part of q.split('&')) {
    if (!part) continue
    const [k, v = ''] = part.split('=')
    out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '))
  }
  return out
}

export function send(
  res: Res,
  status: number,
  body: unknown,
  cacheSeconds = 0,
  contentType = 'application/json; charset=utf-8',
) {
  res.statusCode = status
  res.setHeader('content-type', contentType)
  res.setHeader('access-control-allow-origin', '*')
  res.setHeader(
    'cache-control',
    status === 200 && cacheSeconds > 0
      ? `public, max-age=0, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 4}`
      : 'no-store',
  )
  res.end(JSON.stringify(body))
}

/** The CoinGecko client for this deployment: the Analyst key when set, otherwise the keyless public API. */
export function cgClient(): CgClient {
  const apiKey = process.env.CG_API_KEY?.trim()
  const plan = (process.env.CG_API_PLAN?.trim().toLowerCase() || 'pro') as CgMode
  const mode: CgMode = apiKey ? (plan === 'demo' ? 'demo' : 'pro') : 'public'
  return createCgClient({ apiKey, mode })
}

const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function isAddress(value: string | undefined): value is string {
  return !!value && SOLANA_ADDRESS.test(value)
}

export function guard(req: Req, res: Res): boolean {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.setHeader('access-control-allow-origin', '*')
    res.setHeader('access-control-allow-methods', 'GET, OPTIONS')
    res.end()
    return false
  }
  if (req.method !== 'GET') {
    send(res, 405, { error: 'Only GET is supported' })
    return false
  }
  return true
}

export function fail(res: Res, error: unknown) {
  if (error instanceof CgError) {
    const status = error.status === 404 ? 404 : error.status === 429 ? 429 : 502
    const message =
      status === 404
        ? 'CoinGecko has no data for that address on Solana.'
        : status === 429
          ? 'Too many requests right now. Try again in a minute.'
          : 'CoinGecko did not answer. Try again.'
    send(res, status, { error: message, upstreamStatus: error.status })
    return
  }
  send(res, 500, { error: 'Something went wrong.' })
}
