// GET /api/token?address=<mint or pool>&kind=token|pool|unknown
// The full Second Look report for one Solana token: market data, safety fields, holders, flow and the verdict.

import { cgClient, fail, guard, isAddress, query, send, type Req, type Res } from '../lib/http'
import { fetchTokenReport } from '../lib/shared/coingecko'

export default async function handler(req: Req, res: Res) {
  if (!guard(req, res)) return
  const { address, kind } = query(req)
  if (!isAddress(address)) return send(res, 400, { error: 'Pass a Solana token or pool address as ?address=' })
  const k = kind === 'token' || kind === 'pool' ? kind : 'unknown'
  try {
    const report = await fetchTokenReport(cgClient(), { address, kind: k })
    send(res, 200, report, 30)
  } catch (error) {
    fail(res, error)
  }
}
