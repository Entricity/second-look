// GET /api/health: which CoinGecko tier this deployment uses (never the key itself).

import { cgClient, guard, send, type Req, type Res } from '../lib/http'

export default function handler(req: Req, res: Res) {
  if (!guard(req, res)) return
  const client = cgClient()
  send(res, 200, { ok: true, source: client.source, time: new Date().toISOString() })
}
