import { useQuery } from '@tanstack/react-query'

import { getTokenReport, getTrending, getWalletReport } from '@/features/scan/data-access/api'
import { rememberCheck } from '@/features/scan/data-access/recent-store'

export function useTokenReport(address: string, kind: 'token' | 'pool' | 'unknown' = 'unknown') {
  return useQuery({
    enabled: !!address,
    queryFn: async () => {
      const report = await getTokenReport(address, kind)
      rememberCheck({
        address: report.address,
        imageUrl: report.imageUrl,
        level: report.verdict.level,
        name: report.name,
        symbol: report.symbol,
      })
      return report
    },
    queryKey: ['token-report', address],
    retry: 1,
    staleTime: 30_000,
  })
}

export function useTrending() {
  return useQuery({ queryFn: getTrending, queryKey: ['trending'], retry: 1, staleTime: 60_000 })
}

export function useWalletReport(owner: string | undefined) {
  return useQuery({
    enabled: !!owner,
    queryFn: () => getWalletReport(owner as string),
    queryKey: ['wallet-report', owner],
    retry: 1,
    staleTime: 60_000,
  })
}
