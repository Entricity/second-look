import { useLocalSearchParams } from 'expo-router'

import { ScanFeatureReport } from '@/features/scan/scan-feature-report'

export default function TokenScreen() {
  const { address, kind, source } = useLocalSearchParams<{ address: string; kind?: string; source?: string }>()
  const k = kind === 'token' || kind === 'pool' ? kind : 'unknown'
  return <ScanFeatureReport address={String(address)} kind={k} source={source} />
}
