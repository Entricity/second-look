// GET /api/watch?addresses=a,b,c  (up to 30)
// Price, liquidity and a quick read for every token on a watchlist, in one CoinGecko call.

import { cgClient, fail, guard, isAddress, query, send, type Req, type Res } from '../lib/http'
import { fetchSnapshots } from '../lib/shared/coingecko'

export default async function handler(req: Req, res: Res) {
  if (!guard(req, res)) return
  const list = (query(req).addresses ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(isAddress)
  if (!list.length) return send(res, 400, { error: 'Pass up to 30 token addresses as ?addresses=a,b,c' })
  try {
    const snapshots = await fetchSnapshots(cgClient(), list.slice(0, 30))
    send(res, 200, { snapshots }, 20)
  } catch (error) {
    fail(res, error)
  }
}
