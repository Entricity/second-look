import Ionicons from '@expo/vector-icons/Ionicons'
import { Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'

import { LEVEL_COLORS, LEVEL_ICON } from '@/features/scan/ui/level'
import { useTheme } from '@/features/shell/data-access/use-theme'
import type { Verdict } from '@/shared/types'

function ScoreRing({ score, color, track }: { score: number; color: string; track: string }) {
  const size = 76
  const stroke = 8
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const filled = (Math.max(0, Math.min(100, score)) / 100) * circumference
  return (
    <View style={{ alignItems: 'center', height: size, justifyContent: 'center', width: size }}>
      <Svg height={size} style={{ position: 'absolute' }} width={size}>
        <Circle cx={size / 2} cy={size / 2} fill="none" r={r} stroke={track} strokeWidth={stroke} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          fill="none"
          r={r}
          stroke={color}
          strokeDasharray={`${filled} ${circumference}`}
          strokeLinecap="round"
          strokeWidth={stroke}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={{ color, fontSize: 22, fontWeight: '800' }}>{score}</Text>
      <Text style={{ color, fontSize: 9, fontWeight: '600', marginTop: -2 }}>/ 100</Text>
    </View>
  )
}

export function VerdictHero({ verdict }: { verdict: Verdict }) {
  const { isDark } = useTheme()
  const c = LEVEL_COLORS[verdict.level]
  return (
    <View
      accessibilityLabel={`${verdict.label}. Safety score ${verdict.score} out of 100. ${verdict.headline}`}
      className="gap-3 rounded-3xl p-5"
      style={{ backgroundColor: isDark ? c.bgDark : c.bgLight }}
    >
      <View className="flex-row items-center gap-4">
        <View className="flex-1 gap-1">
          <View className="flex-row items-center gap-2">
            <Ionicons color={c.fg} name={LEVEL_ICON[verdict.level]} size={28} />
            <Text style={{ color: c.fg, fontSize: 28, fontWeight: '800' }}>{verdict.label}</Text>
          </View>
          <Text className="text-base leading-6 text-neutral-800 dark:text-neutral-100">{verdict.headline}</Text>
        </View>
        <ScoreRing color={c.ring} score={verdict.score} track={isDark ? '#ffffff22' : '#00000014'} />
      </View>
    </View>
  )
}
