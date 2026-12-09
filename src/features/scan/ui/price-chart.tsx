import { useState } from 'react'
import { type LayoutChangeEvent, Text, View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'

import { formatPct } from '@/shared/num'
import type { ChartPoint } from '@/shared/types'

function spanLabel(points: ChartPoint[]) {
  const hours = (points[points.length - 1].t - points[0].t) / 3600
  if (hours < 1.5) return `Price, last ${Math.max(5, Math.round((hours * 60) / 5) * 5)} minutes`
  if (hours < 36) return `Price, last ${Math.round(hours)} hours`
  return 'Price, last 48 hours'
}

/** Close prices for the top pool, as a filled line: 48 hourly candles, or 5-minute candles for new tokens. */
export function PriceChart({ points, height = 120 }: { points: ChartPoint[]; height?: number }) {
  const [width, setWidth] = useState(0)
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)
  if (points.length < 2) return null

  const values = points.map((p) => p.c)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || max || 1
  const first = values[0]
  const last = values[values.length - 1]
  const change = first > 0 ? ((last - first) / first) * 100 : 0
  const color = change >= 0 ? '#16A34A' : '#DC2626'
  const pad = 4

  const x = (i: number) => (i / (points.length - 1)) * width
  const y = (v: number) => pad + (1 - (v - min) / span) * (height - pad * 2)
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.c).toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`

  return (
    <View className="gap-2 rounded-3xl bg-neutral-100 p-4 dark:bg-neutral-900">
      <View className="flex-row items-baseline justify-between">
        <Text className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          {spanLabel(points)}
        </Text>
        <Text style={{ color, fontSize: 14, fontWeight: '700' }}>{formatPct(change)}</Text>
      </View>
      <View onLayout={onLayout} style={{ height }}>
        {width > 0 ? (
          <Svg height={height} width={width}>
            <Defs>
              <LinearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.28} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Path d={area} fill="url(#fill)" />
            <Path d={line} fill="none" stroke={color} strokeLinejoin="round" strokeWidth={2} />
          </Svg>
        ) : null}
      </View>
    </View>
  )
}
