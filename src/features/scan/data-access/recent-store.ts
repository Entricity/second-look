// The last few tokens the user checked, kept on the phone.
import { useEffect, useState } from 'react'
import { createMMKV } from 'react-native-mmkv'

import type { Level } from '@/shared/types'

export interface RecentCheck {
  address: string
  symbol: string
  name: string
  imageUrl: string | null
  level: Level
  checkedAt: number
}

const storage = createMMKV({ id: 'second-look-recent' })
const KEY = 'recent-v1'
const listeners = new Set<() => void>()

export function getRecentChecks(): RecentCheck[] {
  try {
    return JSON.parse(storage.getString(KEY) ?? '[]') as RecentCheck[]
  } catch {
    return []
  }
}

export function rememberCheck(item: Omit<RecentCheck, 'checkedAt'>) {
  const next = [{ ...item, checkedAt: Date.now() }, ...getRecentChecks().filter((r) => r.address !== item.address)].slice(0, 12)
  storage.set(KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

export function clearRecentChecks() {
  storage.remove(KEY)
  listeners.forEach((l) => l())
}

export function useRecentChecks(): RecentCheck[] {
  const [items, setItems] = useState(getRecentChecks)
  useEffect(() => {
    const update = () => setItems(getRecentChecks())
    listeners.add(update)
    return () => {
      listeners.delete(update)
    }
  }, [])
  return items
}
