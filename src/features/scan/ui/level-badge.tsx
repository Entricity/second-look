import Ionicons from '@expo/vector-icons/Ionicons'
import { Text, View } from 'react-native'

import { LEVEL_COLORS, LEVEL_ICON, LEVEL_LABEL } from '@/features/scan/ui/level'
import { useTheme } from '@/features/shell/data-access/use-theme'
import type { Level } from '@/shared/types'

export function LevelBadge({ level, label, compact }: { level: Level; label?: string; compact?: boolean }) {
  const { isDark } = useTheme()
  const c = LEVEL_COLORS[level]
  return (
    <View
      accessibilityLabel={label ?? LEVEL_LABEL[level]}
      className="flex-row items-center gap-1 rounded-full"
      style={{
        backgroundColor: isDark ? c.bgDark : c.bgLight,
        paddingHorizontal: compact ? 6 : 10,
        paddingVertical: compact ? 2 : 4,
      }}
    >
      <Ionicons color={c.fg} name={LEVEL_ICON[level]} size={compact ? 12 : 14} />
      {compact ? null : <Text style={{ color: c.fg, fontSize: 12, fontWeight: '700' }}>{label ?? LEVEL_LABEL[level]}</Text>}
    </View>
  )
}

export function LevelDot({ level, size = 10 }: { level: Level; size?: number }) {
  return (
    <View
      accessibilityLabel={LEVEL_LABEL[level]}
      style={{ backgroundColor: LEVEL_COLORS[level].ring, borderRadius: size / 2, height: size, width: size }}
    />
  )
}
