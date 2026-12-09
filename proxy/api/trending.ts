// GET /api/trending
// Trending Solana tokens right now, each with a quick read.

import { cgClient, fail, guard, send, type Req, type Res } from '../lib/http'
import { fetchTrending } from '../lib/shared/coingecko'

export default async function handler(req: Req, res: Res) {
  if (!guard(req, res)) return
  try {
    const items = await fetchTrending(cgClient())
    send(res, 200, { items }, 60)
  } catch (error) {
    fail(res, error)
  }
}
