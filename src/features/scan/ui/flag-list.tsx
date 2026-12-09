import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { SEVERITY_STYLE } from '@/features/scan/ui/level'
import type { Flag } from '@/shared/types'

function FlagRow({ flag }: { flag: Flag }) {
  const s = SEVERITY_STYLE[flag.severity]
  return (
    <View accessibilityLabel={`${flag.title}. ${flag.detail}`} className="flex-row gap-3 py-2">
      <Ionicons color={s.color} name={s.icon} size={22} style={{ marginTop: 1 }} />
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-neutral-900 dark:text-white">{flag.title}</Text>
        <Text className="text-sm leading-5 text-neutral-600 dark:text-neutral-300">{flag.detail}</Text>
      </View>
    </View>
  )
}

export function FlagList({ flags }: { flags: Flag[] }) {
  const bad = flags.filter((f) => f.severity === 'danger' || f.severity === 'caution')
  const rest = flags.filter((f) => f.severity === 'good' || f.severity === 'info')
  const [showGood, setShowGood] = useState(bad.length === 0)
  return (
    <View className="gap-1 rounded-3xl bg-neutral-100 px-4 py-3 dark:bg-neutral-900">
      <Text className="pb-1 text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
        {bad.length ? `${bad.length} thing${bad.length === 1 ? '' : 's'} to know` : 'No warnings'}
      </Text>
      {bad.map((f) => (
        <FlagRow flag={f} key={f.id} />
      ))}
      {rest.length ? (
        <Pressable
          accessibilityRole="button"
          className="flex-row items-center gap-1 py-2"
          onPress={() => setShowGood((v) => !v)}
        >
          <Ionicons color="#16A34A" name={showGood ? 'chevron-down' : 'chevron-forward'} size={16} />
          <Text className="text-sm font-semibold text-green-700 dark:text-green-400">
            {showGood ? 'Hide' : 'Show'} {rest.length} good sign{rest.length === 1 ? '' : 's'}
          </Text>
        </Pressable>
      ) : null}
      {showGood ? rest.map((f) => <FlagRow flag={f} key={f.id} />) : null}
    </View>
  )
}
