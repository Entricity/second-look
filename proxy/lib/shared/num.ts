// GENERATED from src/shared/num.ts by scripts/sync-shared.mjs. Do not edit here.
// Small parsing and formatting helpers shared by the app and the proxy.

export function toNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number.parseFloat(String(value))
  return Number.isFinite(n) ? n : null
}

export function toTri(value: unknown): 'yes' | 'no' | 'unknown' {
  if (value === true || value === 'yes') return 'yes'
  if (value === false || value === 'no') return 'no'
  return 'unknown'
}

export function hoursSince(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return null
  return Math.max(0, (now - t) / 3_600_000)
}

export function formatUsd(value: number | null | undefined, opts: { compact?: boolean } = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (opts.compact !== false && abs >= 1000) {
    const units: [number, string][] = [
      [1e12, 'T'],
      [1e9, 'B'],
      [1e6, 'M'],
      [1e3, 'K'],
    ]
    for (const [size, suffix] of units) {
      if (abs >= size) {
        const scaled = abs / size
        return `${sign}$${scaled >= 100 ? scaled.toFixed(0) : scaled.toFixed(1)}${suffix}`
      }
    }
  }
  if (abs >= 1) return `${sign}$${abs.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  if (abs === 0) return '$0'
  // Small token prices: keep 3 significant digits, e.g. $0.00000189.
  return `${sign}$${abs.toPrecision(3).replace(/(\.\d*?[1-9])0+$/, '$1')}`
}

export function formatPct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  // Values that round to zero print as 0.0%, never -0.0%.
  const v = Math.abs(value) < 0.5 / 10 ** digits ? 0 : value
  const fixed = Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(digits)
  return `${v > 0 ? '+' : ''}${fixed}%`
}

/** A percentage without its sign, for text that already says up or down: "Down 97.9%", not "Down -97.9%". */
export function formatPctMagnitude(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return formatPct(Math.abs(value), digits).replace(/^\+/, '')
}

export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  if (value >= 1e6) return `${(value / 1e6).toFixed(value >= 1e7 ? 0 : 1)}M`
  if (value >= 1e4) return `${(value / 1e3).toFixed(0)}K`
  return value.toLocaleString('en-US')
}

export function formatAge(hours: number | null | undefined): string {
  if (hours === null || hours === undefined || !Number.isFinite(hours)) return '—'
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`
  if (hours < 48) return `${Math.round(hours)} h`
  const days = hours / 24
  if (days < 60) return `${Math.round(days)} days`
  const months = days / 30.4
  if (months < 24) return `${Math.round(months)} months`
  return `${(days / 365).toFixed(1)} years`
}

export function shortAddress(address: string, chars = 4): string {
  return address.length <= chars * 2 + 1 ? address : `${address.slice(0, chars)}…${address.slice(-chars)}`
}
