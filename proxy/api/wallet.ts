// GET /api/wallet?address=<owner>
// Every token a Solana wallet holds, with a quick read on each and the wallet's PnL (Analyst plan endpoints).

import { cgClient, fail, guard, isAddress, query, send, type Req, type Res } from '../lib/http'
import { fetchWalletReport } from '../lib/shared/coingecko'

export default async function handler(req: Req, res: Res) {
  if (!guard(req, res)) return
  const { address } = query(req)
  if (!isAddress(address)) return send(res, 400, { error: 'Pass a Solana wallet address as ?address=' })
  const client = cgClient()
  if (client.mode === 'public') {
    return send(res, 503, { error: 'Wallet checkups need the CoinGecko Analyst plan, which this server is not set up with.' })
  }
  try {
    const report = await fetchWalletReport(client, address)
    send(res, 200, report, 30)
  } catch (error) {
    fail(res, error)
  }
}
