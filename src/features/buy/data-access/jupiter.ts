// Swaps SOL for the checked token through Jupiter's public API. The wallet signs and sends; we never hold funds.
import { getBase64Encoder, getTransactionDecoder, type Transaction } from '@solana/kit'

const JUP = 'https://lite-api.jup.ag/swap/v1'
export const WSOL_MINT = 'So11111111111111111111111111111111111111112'
export const LAMPORTS_PER_SOL = 1_000_000_000

export interface JupQuote {
  inputMint: string
  inAmount: string
  outputMint: string
  outAmount: string
  otherAmountThreshold: string
  priceImpactPct: string
  slippageBps: number
  routePlan: { swapInfo: { label?: string } }[]
  [key: string]: unknown
}

async function jupFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  try {
    const res = await fetch(`${JUP}${path}`, { ...init, signal: controller.signal })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(body?.error ?? `Jupiter answered ${res.status}`)
    return body as T
  } finally {
    clearTimeout(timer)
  }
}

export async function getBuyQuote(outputMint: string, solAmount: number, slippageBps = 100): Promise<JupQuote> {
  const lamports = Math.round(solAmount * LAMPORTS_PER_SOL)
  return jupFetch<JupQuote>(
    `/quote?inputMint=${WSOL_MINT}&outputMint=${outputMint}&amount=${lamports}&slippageBps=${slippageBps}&restrictIntermediateTokens=true`,
  )
}

/** Asks Jupiter to build the swap transaction for this wallet and decodes it for the mobile wallet to sign. */
export async function buildSwapTransaction(quote: JupQuote, userPublicKey: string): Promise<Transaction> {
  const { swapTransaction } = await jupFetch<{ swapTransaction: string }>('/swap', {
    body: JSON.stringify({
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: 'auto',
      quoteResponse: quote,
      userPublicKey,
      wrapAndUnwrapSol: true,
    }),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
  const bytes = getBase64Encoder().encode(swapTransaction)
  return getTransactionDecoder().decode(bytes)
}

export function routeLabel(quote: JupQuote): string {
  const labels = quote.routePlan.map((r) => r.swapInfo?.label).filter(Boolean) as string[]
  return [...new Set(labels)].join(' → ') || 'Jupiter'
}
