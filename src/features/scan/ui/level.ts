import type { Level, Severity } from '@/shared/types'

export const LEVEL_COLORS: Record<Level, { fg: string; bgLight: string; bgDark: string; ring: string }> = {
  green: { bgDark: '#052E16', bgLight: '#DCFCE7', fg: '#16A34A', ring: '#22C55E' },
  red: { bgDark: '#450A0A', bgLight: '#FEE2E2', fg: '#DC2626', ring: '#EF4444' },
  unknown: { bgDark: '#1F2937', bgLight: '#F3F4F6', fg: '#6B7280', ring: '#9CA3AF' },
  yellow: { bgDark: '#451A03', bgLight: '#FEF3C7', fg: '#D97706', ring: '#F59E0B' },
}

export const LEVEL_ICON: Record<Level, 'shield-checkmark' | 'warning' | 'alert-circle' | 'help-circle'> = {
  green: 'shield-checkmark',
  red: 'alert-circle',
  unknown: 'help-circle',
  yellow: 'warning',
}

export const LEVEL_LABEL: Record<Level, string> = {
  green: 'Looks OK',
  red: 'High risk',
  unknown: "Can't verify",
  yellow: 'Be careful',
}

export const SEVERITY_STYLE: Record<
  Severity,
  { color: string; icon: 'close-circle' | 'alert-circle' | 'checkmark-circle' | 'information-circle' }
> = {
  caution: { color: '#D97706', icon: 'alert-circle' },
  danger: { color: '#DC2626', icon: 'close-circle' },
  good: { color: '#16A34A', icon: 'checkmark-circle' },
  info: { color: '#2563EB', icon: 'information-circle' },
}
