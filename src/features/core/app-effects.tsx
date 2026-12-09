// App-wide side effects: text shared from other apps, taps on watchlist alerts, and the background task.
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { addShareListener, getInitialShare } from 'share-intake'

import { getWatchlist } from '@/features/watch/data-access/watch-store'
import { registerWatchTask } from '@/features/watch/data-access/watch-task'
import { extractAddress } from '@/shared/extract'

function openShared(text: string) {
  const hit = extractAddress(text)
  if (hit) {
    router.push({ params: { address: hit.address, kind: hit.kind, source: hit.source }, pathname: '/token/[address]' })
  } else {
    router.push({ params: { shared: text.slice(0, 300) }, pathname: '/' })
  }
}

export function AppEffects() {
  // Shared text or a selected address (share sheet / text selection menu).
  useEffect(() => {
    const initial = getInitialShare()
    // Give the navigator a moment to mount before the first push.
    const timer = initial ? setTimeout(() => openShared(initial), 400) : undefined
    const unsubscribe = addShareListener(openShared)
    return () => {
      if (timer) clearTimeout(timer)
      unsubscribe()
    }
  }, [])

  // Tapping a watchlist alert opens that token.
  const response = Notifications.useLastNotificationResponse()
  useEffect(() => {
    const address = response?.notification.request.content.data?.address
    if (typeof address === 'string' && address) {
      const timer = setTimeout(
        () => router.push({ params: { address, kind: 'token' }, pathname: '/token/[address]' }),
        400,
      )
      return () => clearTimeout(timer)
    }
  }, [response])

  // Keep the background check registered while anything is on the watchlist.
  useEffect(() => {
    if (getWatchlist().length) void registerWatchTask().catch(() => undefined)
  }, [])

  return null
}
