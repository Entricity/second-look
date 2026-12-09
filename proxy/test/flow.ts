// Offline check of the buyers-vs-sellers numbers: a fake CoinGecko client serves made-up trades, so no key is needed.
// The trades endpoint returns at most 300 of the latest trades; a window may only show dollar totals when those trades
// reach back across all of it, otherwise it must use the pools' complete trade counts.
// Run: npm --prefix proxy run test:flow
import { fetchTokenReport, type CgClient } from '../lib/shared/coingecko'

const TOKEN = 'TokenAddress1111111111111111111111111111111'
const SOL = 'So11111111111111111111111111111111111111112'
const NOW = Date.parse('2026-12-09T08:00:00Z')

function trades(count: number, spanHours: number) {
  return Array.from({ length: count }, (_, i) => ({
    attributes: {
      block_timestamp: new Date(NOW - (i / Math.max(1, count - 1)) * spanHours * 3_600_000).toISOString(),
      // Alternate buys (SOL -> token) and sells (token -> SOL) of $10 each.
      from_token_address: i % 2 ? TOKEN : SOL,
      to_token_address: i % 2 ? SOL : TOKEN,
      volume_in_usd: '10',
    },
  }))
}

function fakeClient(tradeList: unknown[]): CgClient {
  const pool = {
    attributes: {
      address: 'Pool1111111111111111111111111111111111111111',
      name: 'TKN / SOL',
      pool_created_at: '2024-01-01T00:00:00Z',
      price_change_percentage: { h1: '0', h24: '0' },
      reserve_in_usd: '1000000',
      transactions: { h1: { buys: 700, sells: 650 }, h24: { buys: 15000, sells: 14000 } },
      volume_usd: { h24: '500000' },
    },
    relationships: { base_token: { data: { id: `solana_${TOKEN}` } }, dex: { data: { id: 'raydium' } } },
    type: 'pool',
  }
  return {
    get: async (path: string): Promise<any> => {
      if (path.endsWith('/trades')) return { data: tradeList }
      if (path.endsWith('/top_holders')) return { data: { attributes: { holders: [] } } }
      if (path.endsWith('/info')) return { data: { attributes: {} } }
      if (path.includes('/ohlcv/')) return { data: { attributes: { ohlcv_list: [] } } }
      return { data: { attributes: { price_usd: '1', symbol: 'TKN', name: 'Token' } }, included: [pool] }
    },
    mode: 'pro',
    source: 'coingecko-pro',
  }
}

let failed = 0
function check(name: string, ok: boolean, detail: string) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`)
  if (!ok) failed++
}

async function main() {
  const quiet = (await fetchTokenReport(fakeClient(trades(120, 20)), { address: TOKEN, kind: 'token' }, { now: NOW }))
    .flow
  check(
    'quiet token, 120 trades over 20 h: both windows by value',
    quiet?.source === 'trades' && quiet.buyUsd1h !== null && quiet.buyUsd24h === 600 && quiet.buys24h === 60,
    JSON.stringify(quiet),
  )

  const busy = (await fetchTokenReport(fakeClient(trades(300, 3)), { address: TOKEN, kind: 'token' }, { now: NOW }))
    .flow
  check(
    'busy token, 300 trades over 3 h: last hour by value, 24 h by pool counts',
    busy?.source === 'trades' &&
      busy.buyUsd1h !== null &&
      busy.buyUsd24h === null &&
      busy.buys24h === 15000 &&
      busy.sells24h === 14000,
    JSON.stringify(busy),
  )

  const hot = (await fetchTokenReport(fakeClient(trades(300, 0.33)), { address: TOKEN, kind: 'token' }, { now: NOW }))
    .flow
  check(
    'very busy token, 300 trades over 20 min: both windows by pool counts',
    hot?.source === 'pool-counts' && hot.buys1h === 700 && hot.sells1h === 650 && hot.buyUsd1h === null,
    JSON.stringify(hot),
  )

  if (failed) {
    console.log(`${failed} check(s) failed`)
    process.exit(1)
  }
  console.log('all flow checks passed')
}

void main()
