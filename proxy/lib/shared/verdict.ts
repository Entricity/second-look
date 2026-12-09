// GENERATED from src/shared/verdict.ts by scripts/sync-shared.mjs. Do not edit here.
// The safety read: turns CoinGecko onchain data into flags, a score and a plain-English headline.
// Pure functions only, so the app and the proxy give the same answer.

import { formatAge, formatPct, formatPctMagnitude, formatUsd } from './num'
import type { Flag, FlowSummary, Level, TokenReport, Verdict } from './types'

export type VerdictInput = Omit<TokenReport, 'verdict' | 'dataSource' | 'fetchedAt' | 'missing'> & {
  /** False when CoinGecko returned no market data at all for the address. */
  hasMarket: boolean
  /** True when the safety fields (authorities, holders, honeypot) failed to load. */
  infoMissing?: boolean
}

const STABLE_OR_ISSUED_IDS = new Set([
  'usd-coin',
  'tether',
  'paypal-usd',
  'first-digital-usd',
  'usds',
  'ethena-usde',
  'euro-coin',
  'global-dollar',
  'agora-dollar',
  'world-liberty-financial-usd',
])

function isIssuedAsset(input: VerdictInput): boolean {
  if (input.coingeckoId && STABLE_OR_ISSUED_IDS.has(input.coingeckoId)) return true
  const cats = input.categories.join(' ').toLowerCase()
  return /stablecoin|tokenized|real world|rwa|liquid staking|wrapped|bridged/.test(cats)
}

/** Big, long-lived tokens where an active mint authority is usually a feature, not a trap. */
function isEstablished(input: VerdictInput): boolean {
  if (input.gtVerified && (input.liquidityUsd ?? 0) >= 250_000) return true
  if (input.coingeckoId && (input.marketCapUsd ?? input.fdvUsd ?? 0) >= 25_000_000) return true
  return (input.holdersCount ?? 0) >= 50_000 && (input.liquidityUsd ?? 0) >= 1_000_000
}

function flowRatio(flow: FlowSummary | null): { ratio: number; label: string; meaningful: boolean } | null {
  if (!flow) return null
  if (flow.source === 'trades' && flow.buyUsd1h !== null && flow.sellUsd1h !== null) {
    const buy = flow.buyUsd1h
    const sell = flow.sellUsd1h
    if (buy + sell < 500) return { ratio: 0, label: 'volume', meaningful: false }
    return { ratio: buy > 0 ? sell / buy : sell > 0 ? 99 : 0, label: 'dollar volume', meaningful: true }
  }
  const buys = flow.buys1h
  const sells = flow.sells1h
  if (buys + sells < 20) return { ratio: 0, label: 'trades', meaningful: false }
  return { ratio: buys > 0 ? sells / buys : sells > 0 ? 99 : 0, label: 'trades', meaningful: true }
}

export function computeVerdict(input: VerdictInput): Verdict {
  const flags: Flag[] = []
  const add = (flag: Flag) => flags.push(flag)
  const established = isEstablished(input)
  const issued = isIssuedAsset(input)

  if (!input.hasMarket) {
    add({
      critical: true,
      detail:
        'CoinGecko has no trading pools for this address, so there is no price and probably no way to sell. Scam airdrops often look like this.',
      id: 'no-market',
      severity: 'danger',
      short: 'there is no market for it',
      title: 'No market found',
      weight: 60,
    })
  }

  // Honeypot
  if (input.honeypot === 'yes') {
    add({
      critical: true,
      detail: 'CoinGecko flags this token as a honeypot: buyers may not be able to sell.',
      id: 'honeypot',
      severity: 'danger',
      short: 'it is flagged as a honeypot',
      title: 'Flagged as a honeypot',
      weight: 60,
    })
  }

  // Freeze authority
  if (input.freezeAuthority === 'yes') {
    if (issued || established) {
      add({
        detail:
          'The issuer can freeze accounts. That is normal for stablecoins and tokenized assets, but it means you trust the issuer.',
        id: 'freeze-issuer',
        severity: 'info',
        short: 'the issuer can freeze accounts',
        title: 'Issuer can freeze accounts',
        weight: 0,
      })
    } else {
      add({
        critical: true,
        detail:
          "The freeze authority is still switched on. Whoever holds it can lock your tokens so you can't sell or move them.",
        id: 'freeze',
        severity: 'danger',
        short: 'the creator can still freeze your tokens',
        title: 'Creator can freeze your tokens',
        weight: 35,
      })
    }
  } else if (input.freezeAuthority === 'no') {
    add({
      detail: 'Nobody can freeze holders’ tokens.',
      id: 'no-freeze',
      severity: 'good',
      short: 'no freeze authority',
      title: 'Freeze authority revoked',
      weight: 0,
    })
  }

  // Mint authority
  if (input.mintAuthority === 'yes') {
    if (issued || established) {
      add({
        detail:
          'New tokens can still be minted. That is normal for stablecoins, staking tokens and wrapped assets, where the issuer controls supply.',
        id: 'mint-issuer',
        severity: 'info',
        short: 'the issuer controls supply',
        title: 'Issuer controls supply',
        weight: 0,
      })
    } else {
      add({
        critical: true,
        detail: 'The mint authority is still switched on, so new tokens can be printed at any time, diluting everyone who holds it.',
        id: 'mint',
        severity: 'danger',
        short: 'the creator can still print more',
        title: 'Creator can print more',
        weight: 30,
      })
    }
  } else if (input.mintAuthority === 'no') {
    add({
      detail: 'The supply is fixed: no one can mint more.',
      id: 'no-mint',
      severity: 'good',
      short: 'a fixed supply',
      title: 'Mint authority revoked',
      weight: 0,
    })
  }

  // Liquidity
  const liq = input.liquidityUsd
  if (input.hasMarket && liq !== null) {
    if (liq < 5_000) {
      add({
        critical: true,
        detail: `Only ${formatUsd(liq)} sits in its trading pools. Even small sells can crash the price, and you may not be able to get out.`,
        id: 'liquidity-tiny',
        severity: 'danger',
        short: `there is only ${formatUsd(liq)} of liquidity`,
        title: 'Almost no liquidity',
        weight: 35,
      })
    } else if (liq < 50_000) {
      add({
        detail: `${formatUsd(liq)} in its pools. A few hundred dollars can move the price a lot.`,
        id: 'liquidity-thin',
        severity: 'caution',
        short: `liquidity is thin (${formatUsd(liq)})`,
        title: 'Thin liquidity',
        weight: 15,
      })
    } else if (liq >= 1_000_000) {
      add({
        detail: `${formatUsd(liq)} in its pools, so normal-sized trades barely move the price.`,
        id: 'liquidity-deep',
        severity: 'good',
        short: `deep liquidity (${formatUsd(liq)})`,
        title: 'Deep liquidity',
        weight: 0,
      })
    }
  }

  // Age
  const age = input.oldestPoolAgeHours
  if (age !== null && !established) {
    if (age < 24) {
      add({
        detail: `Its first trading pool we can see opened ${formatAge(age)} ago. Most brand-new tokens lose most of their value fast.`,
        id: 'age-new',
        severity: 'caution',
        short: `it is only ${formatAge(age)} old`,
        title: 'Brand new',
        weight: age < 2 ? 20 : 15,
      })
    } else if (age < 24 * 7) {
      add({
        detail: `Trading for ${formatAge(age)}. Too young to have much of a track record.`,
        id: 'age-young',
        severity: 'caution',
        short: `it is under a week old`,
        title: 'Less than a week old',
        weight: 8,
      })
    }
  }
  if (age !== null && age >= 24 * 180) {
    add({
      detail: `Trading for about ${formatAge(age)}.`,
      id: 'age-old',
      severity: 'good',
      short: 'a long trading history',
      title: 'Long track record',
      weight: 0,
    })
  }

  // Holder concentration
  const top10 = input.top10Percent
  if (top10 !== null) {
    if (top10 >= 60) {
      add({
        detail: `The 10 largest wallets hold ${top10.toFixed(0)}% of the supply. That can include pools and exchanges, but a few sellers could still sink the price.`,
        id: 'top10-high',
        // For established tokens the big wallets are usually treasuries, vesting and exchanges: worth knowing, not alarming.
        severity: established ? 'caution' : 'danger',
        short: `10 wallets hold ${top10.toFixed(0)}% of it`,
        title: 'A few wallets own most of it',
        weight: established ? 10 : 25,
      })
    } else if (top10 >= 35) {
      add({
        detail: `The 10 largest wallets hold ${top10.toFixed(0)}% of the supply.`,
        id: 'top10-mid',
        severity: 'caution',
        short: `10 wallets hold ${top10.toFixed(0)}%`,
        title: 'Concentrated ownership',
        weight: 10,
      })
    } else if (top10 < 20) {
      add({
        detail: `The 10 largest wallets hold just ${top10.toFixed(0)}% of the supply.`,
        id: 'top10-low',
        severity: 'good',
        short: 'it is widely held',
        title: 'Widely held',
        weight: 0,
      })
    }
  }

  // Creator holding
  const dev = input.devHoldingPercent
  if (dev !== null && !established) {
    if (dev >= 15) {
      add({
        detail: `The creator's wallet still holds ${dev.toFixed(1)}% of the supply and could sell it at any time.`,
        id: 'dev-big',
        severity: 'danger',
        short: `the creator still holds ${dev.toFixed(0)}%`,
        title: 'Creator holds a big bag',
        weight: 20,
      })
    } else if (dev >= 5) {
      add({
        detail: `The creator's wallet holds ${dev.toFixed(1)}% of the supply.`,
        id: 'dev-mid',
        severity: 'caution',
        short: `the creator holds ${dev.toFixed(0)}%`,
        title: 'Creator holds a stake',
        weight: 8,
      })
    }
  }

  // Holder count
  const holders = input.holdersCount
  if (holders !== null) {
    if (holders < 100) {
      add({
        detail: `Only ${holders} wallets hold it.`,
        id: 'holders-few',
        severity: 'caution',
        short: `only ${holders} wallets hold it`,
        title: 'Very few holders',
        weight: 15,
      })
    } else if (holders < 1_000) {
      add({
        detail: `${holders.toLocaleString('en-US')} wallets hold it.`,
        id: 'holders-small',
        severity: 'caution',
        short: `it has under 1,000 holders`,
        title: 'Small holder base',
        weight: 6,
      })
    } else if (holders >= 10_000) {
      add({
        detail: `${holders.toLocaleString('en-US')} wallets hold it.`,
        id: 'holders-many',
        severity: 'good',
        short: `${holders.toLocaleString('en-US')} holders`,
        title: 'Lots of holders',
        weight: 0,
      })
    }
  }

  // Price action
  const ch1 = input.priceChange1h
  const ch24 = input.priceChange24h
  if (ch1 !== null && ch1 <= -40) {
    add({
      detail: `Down ${formatPctMagnitude(ch1)} in the last hour.`,
      id: 'crash-1h',
      severity: 'danger',
      short: `it is down ${Math.abs(ch1).toFixed(0)}% in the last hour`,
      title: 'Crashing right now',
      weight: 25,
    })
  } else if (ch1 !== null && ch1 <= -20) {
    add({
      detail: `Down ${formatPctMagnitude(ch1)} in the last hour.`,
      id: 'drop-1h',
      severity: 'caution',
      short: `it dropped ${Math.abs(ch1).toFixed(0)}% in the last hour`,
      title: 'Falling fast',
      weight: 12,
    })
  } else if (ch24 !== null && ch24 <= -60) {
    add({
      detail: `Down ${formatPctMagnitude(ch24)} in the last 24 hours.`,
      id: 'crash-24h',
      severity: 'danger',
      short: `it is down ${Math.abs(ch24).toFixed(0)}% today`,
      title: 'Collapsed today',
      weight: 20,
    })
  }
  if (ch1 !== null && ch1 >= 100) {
    add({
      detail: `Up ${formatPctMagnitude(ch1)} in the last hour. Late buyers in vertical pumps often end up holding the bag.`,
      id: 'pump-1h',
      severity: 'caution',
      short: `it pumped ${ch1.toFixed(0)}% in an hour`,
      title: 'Vertical pump',
      weight: 10,
    })
  }

  // Order flow
  const flow = flowRatio(input.flow)
  if (flow?.meaningful && flow.ratio >= 2.5) {
    add({
      detail: `In the last hour, sells outweighed buys ${flow.ratio >= 10 ? '10+' : flow.ratio.toFixed(1)} to 1 by ${flow.label}.`,
      id: 'sell-pressure',
      severity: 'caution',
      short: 'sellers are in control',
      title: 'Heavy selling',
      weight: 12,
    })
  }

  // Launchpad
  if (input.launchpad && !input.launchpad.completed) {
    const pct = input.launchpad.graduationPercent
    add({
      detail: `It hasn't graduated from its launchpad bonding curve yet${pct !== null ? ` (${pct.toFixed(0)}% of the way)` : ''}. Price and liquidity can swing hard.`,
      id: 'bonding-curve',
      severity: 'caution',
      short: 'it is still on its launchpad bonding curve',
      title: 'Still on its launchpad',
      weight: 10,
    })
  }

  // Trust score and listings
  const gt = input.gtScore
  if (gt !== null && gt < 25) {
    add({
      detail: `CoinGecko's GT Score is ${gt.toFixed(0)} out of 100, based on its pools, trading, age, info and holders.`,
      id: 'gt-low',
      severity: 'caution',
      short: `its trust score is ${gt.toFixed(0)}/100`,
      title: 'Low trust score',
      weight: 12,
    })
  } else if (gt !== null && gt >= 70) {
    add({
      detail: `CoinGecko's GT Score is ${gt.toFixed(0)} out of 100.`,
      id: 'gt-high',
      severity: 'good',
      short: `a trust score of ${gt.toFixed(0)}/100`,
      title: 'Strong trust score',
      weight: 0,
    })
  }
  if (input.coingeckoId) {
    add({
      detail: 'This token has a CoinGecko listing.',
      id: 'listed',
      severity: 'good',
      short: 'a CoinGecko listing',
      title: 'Listed on CoinGecko',
      weight: 0,
    })
  } else if (input.gtVerified) {
    add({
      detail: 'The project verified its token details on GeckoTerminal.',
      id: 'gt-verified',
      severity: 'good',
      short: 'verified details',
      title: 'Verified on GeckoTerminal',
      weight: 0,
    })
  }

  if (input.hasMarket && !input.links.website && !input.links.twitter && !input.links.telegram && !established) {
    add({
      detail: 'No website, X account or Telegram is listed for it.',
      id: 'no-socials',
      severity: 'caution',
      short: 'it lists no website or socials',
      title: 'No website or socials',
      weight: 6,
    })
  }

  const vol = input.volume24hUsd
  if (liq !== null && liq > 0 && liq < 1_000_000 && vol !== null && vol / liq >= 30) {
    add({
      detail: `24h volume is ${(vol / liq).toFixed(0)}× its liquidity, a common sign of trading bots or wash trading.`,
      id: 'wash',
      severity: 'caution',
      short: 'the trading looks bot-driven',
      title: 'Hyperactive trading',
      weight: 8,
    })
  }

  if (input.infoMissing && !established) {
    add({
      detail: "The safety fields (mint and freeze authority, holders, honeypot check) didn't load, so this read is incomplete. Pull down to retry.",
      id: 'partial',
      severity: 'caution',
      short: 'the safety data did not load',
      title: 'Partial check',
      weight: 0,
    })
  }

  const verdict = scoreFlags(flags, input.hasMarket)
  // Never show a confident green when the safety fields are missing.
  if (input.infoMissing && !established && verdict.level === 'green') {
    return { ...verdict, headline: `Partial check. ${verdict.headline}`, label: 'Be careful', level: 'yellow' }
  }
  return verdict
}

const ORDER: Record<Flag['severity'], number> = { caution: 1, danger: 0, good: 2, info: 3 }

export function scoreFlags(flags: Flag[], hasMarket = true): Verdict {
  const penalty = flags.reduce((sum, f) => sum + (f.severity === 'danger' || f.severity === 'caution' ? f.weight : 0), 0)
  const score = Math.max(0, Math.min(100, 100 - penalty))
  const hasCritical = flags.some((f) => f.critical)
  let level: Level
  if (!hasMarket && flags.length === 0) level = 'unknown'
  else if (hasCritical || score < 45) level = 'red'
  else if (score < 70) level = 'yellow'
  else level = 'green'

  const sorted = [...flags].sort((a, b) => ORDER[a.severity] - ORDER[b.severity] || b.weight - a.weight)
  const label = { green: 'Looks OK', red: 'High risk', unknown: "Can't verify", yellow: 'Be careful' }[level]
  return { flags: sorted, headline: buildHeadline(level, sorted), label, level, score }
}

function joinShort(parts: string[]): string {
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0]
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function buildHeadline(level: Level, sorted: Flag[]): string {
  const bad = sorted.filter((f) => f.severity === 'danger' || f.severity === 'caution').map((f) => f.short)
  const good = sorted.filter((f) => f.severity === 'good').map((f) => f.short)
  if (level === 'unknown') return 'Not enough data to judge this token yet.'
  if (level === 'green') {
    const pros = good.slice(0, 3)
    const base = pros.length ? `${capitalize(joinShort(pros))}.` : 'No major red flags found.'
    return bad.length ? `${base} Keep in mind ${bad[0]}.` : base
  }
  return `${capitalize(joinShort(bad.slice(0, 2)))}.`
}

/** A cheaper read for lists (trending, watchlist, wallet) when only price and pool data are loaded. */
export function quickLevel(args: {
  liquidityUsd: number | null
  priceChange1h?: number | null
  priceChange24h?: number | null
  ageHours?: number | null
  hasPrice: boolean
}): { level: Level; reason: string } {
  const { liquidityUsd: liq, priceChange1h: ch1 = null, priceChange24h: ch24 = null, ageHours = null, hasPrice } = args
  if (!hasPrice || liq === null) return { level: 'red', reason: 'No market' }
  if (liq < 5_000) return { level: 'red', reason: `${formatUsd(liq)} liquidity` }
  if (ch1 !== null && ch1 <= -40) return { level: 'red', reason: `${formatPct(ch1)} in 1h` }
  if (ch24 !== null && ch24 <= -60) return { level: 'red', reason: `${formatPct(ch24)} today` }
  if (liq < 50_000) return { level: 'yellow', reason: `${formatUsd(liq)} liquidity` }
  if (ageHours !== null && ageHours < 24) return { level: 'yellow', reason: `${formatAge(ageHours)} old` }
  if (ch1 !== null && ch1 <= -20) return { level: 'yellow', reason: `${formatPct(ch1)} in 1h` }
  return { level: 'green', reason: `${formatUsd(liq)} liquidity` }
}
