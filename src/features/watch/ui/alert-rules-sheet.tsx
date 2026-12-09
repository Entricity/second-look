import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native'

import { updateRules, type WatchItem } from '@/features/watch/data-access/watch-store'
import { formatUsd } from '@/shared/num'

const LIQ_OPTIONS = [20, 30, 50]
const DROP_OPTIONS = [15, 25, 40]

function parsePrice(text: string): number | null | 'invalid' {
  const t = text.trim().replace(/^\$/, '').replace(/,/g, '')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n > 0 ? n : 'invalid'
}

/** Plain decimal string for a price, without exponent notation, for the text fields. */
function priceText(v: number | null) {
  if (v === null) return ''
  if (v >= 1) return String(Number(v.toFixed(6)))
  return v.toFixed(Math.min(12, Math.max(2, 2 - Math.floor(Math.log10(v)) + 3))).replace(/0+$/, '')
}

function Chips({ options, value, onChange, suffix }: { options: number[]; value: number; onChange: (v: number) => void; suffix: string }) {
  return (
    <View className="flex-row gap-2">
      {options.map((o) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: o === value }}
          className={`flex-1 items-center rounded-xl py-2.5 ${o === value ? 'bg-[#208AEF]' : 'bg-neutral-100 dark:bg-neutral-900'}`}
          key={o}
          onPress={() => onChange(o)}
        >
          <Text className={`font-semibold ${o === value ? 'text-white' : 'text-neutral-800 dark:text-neutral-100'}`}>
            {o}
            {suffix}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

export function AlertRulesSheet({ item, onClose }: { item: WatchItem | null; onClose: () => void }) {
  if (!item) return null
  // Keyed by token: opening another token's sheet starts from its saved rules, while watchlist refreshes
  // (same token) leave what is being typed alone.
  return <AlertRulesForm item={item} key={item.address} onClose={onClose} />
}

function AlertRulesForm({ item, onClose }: { item: WatchItem; onClose: () => void }) {
  const [above, setAbove] = useState(() => priceText(item.rules.priceAbove))
  const [below, setBelow] = useState(() => priceText(item.rules.priceBelow))
  const [liq, setLiq] = useState(item.rules.liquidityDropPct)
  const [drop, setDrop] = useState(item.rules.priceDropPct)
  const [error, setError] = useState<string | null>(null)

  const price = item.last?.priceUsd ?? item.ref.priceUsd

  function save() {
    const a = parsePrice(above)
    const b = parsePrice(below)
    if (a === 'invalid' || b === 'invalid') {
      setError('Enter prices as plain numbers, like 0.0000019 or 1.25.')
      return
    }
    if (a !== null && b !== null && b >= a) {
      setError('The "below" price has to be lower than the "above" price.')
      return
    }
    updateRules(item.address, { liquidityDropPct: liq, priceAbove: a, priceBelow: b, priceDropPct: drop })
    onClose()
  }

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible>
      <Pressable accessibilityLabel="Close" className="flex-1 bg-black/40" onPress={onClose} />
      <KeyboardAvoidingView behavior="padding">
        <View className="rounded-t-3xl bg-white px-5 pb-8 pt-3 dark:bg-neutral-950">
          <View className="mb-3 h-1.5 w-12 self-center rounded-full bg-neutral-300 dark:bg-neutral-700" />
          <ScrollView keyboardShouldPersistTaps="handled">
            <View className="flex-row items-center justify-between">
              <Text className="flex-1 text-2xl font-extrabold text-neutral-900 dark:text-white" numberOfLines={1}>Alerts for {item.symbol}</Text>
              <Pressable accessibilityLabel="Close" hitSlop={10} onPress={onClose}>
                <Ionicons color="#9CA3AF" name="close" size={26} />
              </Pressable>
            </View>
            <Text className="pb-4 pt-1 text-sm text-neutral-500">
              Now {formatUsd(price, { compact: false })}. Checked about every 15 minutes, even with the app closed.
            </Text>

            <Text className="pb-1.5 text-sm font-semibold text-neutral-700 dark:text-neutral-200">Price goes above ($)</Text>
            <TextInput
              className="rounded-xl bg-neutral-100 px-4 py-3 text-base text-neutral-900 dark:bg-neutral-900 dark:text-white"
              inputMode="decimal"
              keyboardType="decimal-pad"
              onChangeText={setAbove}
              placeholder="No target"
              placeholderTextColor="#9CA3AF"
              value={above}
            />
            <Text className="pb-1.5 pt-4 text-sm font-semibold text-neutral-700 dark:text-neutral-200">Price goes below ($)</Text>
            <TextInput
              className="rounded-xl bg-neutral-100 px-4 py-3 text-base text-neutral-900 dark:bg-neutral-900 dark:text-white"
              inputMode="decimal"
              keyboardType="decimal-pad"
              onChangeText={setBelow}
              placeholder="No target"
              placeholderTextColor="#9CA3AF"
              value={below}
            />

            <Text className="pb-1.5 pt-5 text-sm font-semibold text-neutral-700 dark:text-neutral-200">
              Liquidity is pulled by at least
            </Text>
            <Chips onChange={setLiq} options={LIQ_OPTIONS} suffix="%" value={liq} />
            <Text className="pb-1.5 pt-4 text-sm font-semibold text-neutral-700 dark:text-neutral-200">
              Price drops between checks by at least
            </Text>
            <Chips onChange={setDrop} options={DROP_OPTIONS} suffix="%" value={drop} />
            <Text className="pt-3 text-xs text-neutral-500">You’re also alerted if the token starts to look high risk.</Text>

            {error ? <Text className="pt-3 text-sm text-red-600">{error}</Text> : null}
            <Pressable accessibilityRole="button" className="mt-5 items-center rounded-2xl bg-[#208AEF] py-4 active:opacity-80" onPress={save}>
              <Text className="text-base font-bold text-white">Save alerts</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
