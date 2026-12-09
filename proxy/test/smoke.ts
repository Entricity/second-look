// Calls the live CoinGecko API through the shared code and prints a short summary for a few tokens.
import { createCgClient, fetchSnapshots, fetchTokenReport, fetchTrending } from '../lib/shared/coingecko'
import { extractAddress } from '../lib/shared/extract'

const client = createCgClient({ mode: 'public' })
const samples: [string, string][] = [
  ['BONK', 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'],
  ['USDC', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'],
  ['JitoSOL', 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn'],
]

async function main() {
  const links = [
    'https://dexscreener.com/solana/8sLbNZoA1cfnvMJLPfp98ZLAnFSYCFApfJKMbiXNLwxj',
    'look at this https://pump.fun/coin/28dSsi9AKypLiq7mP9cAiysYr1wn7mN2nmU9HCXHpump lol',
    'https://jup.ag/swap/SOL-JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    'solana:9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin?amount=1&spl-token=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  ]
  for (const l of links) console.log('extract:', JSON.stringify(extractAddress(l)))

  const trending = await fetchTrending(client)
  console.log(`\ntrending: ${trending.length} tokens`)
  for (const t of trending.slice(0, 6)) console.log(`  ${t.quickLevel.padEnd(6)} ${t.symbol.padEnd(10)} ${t.quickReason}`)

  const pick = trending.find((t) => (t.ageHours ?? 999) < 48)
  if (pick) samples.push([`fresh ${pick.symbol}`, pick.address])

  for (const [label, address] of samples) {
    const r = await fetchTokenReport(client, { address, kind: 'token' })
    console.log(`\n== ${label}: ${r.verdict.level.toUpperCase()} (${r.verdict.score}) ${r.verdict.label} | ${r.verdict.headline}`)
    console.log(`   price ${r.priceUsd} liq ${r.liquidityUsd?.toFixed(0)} holders ${r.holdersCount} top10 ${r.top10Percent} dev ${r.devHoldingPercent} mint ${r.mintAuthority} freeze ${r.freezeAuthority} age(h) ${r.oldestPoolAgeHours?.toFixed(0)} chart ${r.chart?.length ?? 0} missing ${r.missing.join(',')}`)
    for (const f of r.verdict.flags) console.log(`   - [${f.severity}] ${f.title}: ${f.detail}`)
  }

  const snaps = await fetchSnapshots(client, samples.map((s) => s[1]))
  console.log('\nsnapshots:', snaps.map((s) => `${s.symbol}:${s.quickLevel}`).join(' '))
}

main().catch((e) => {
  console.error('SMOKE FAILED', e)
  process.exit(1)
})
