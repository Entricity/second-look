// Background checks: Android's WorkManager runs this about every 15 minutes, even when the app is closed.
// It must be imported at startup (see src/app/_layout.tsx) so the task is defined before Android calls it.
import * as BackgroundTask from 'expo-background-task'
import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'
import { Platform } from 'react-native'

import { getSnapshots } from '@/features/scan/data-access/api'
import { applySnapshots, getWatchlist, type WatchAlert } from '@/features/watch/data-access/watch-store'

export const WATCH_TASK = 'second-look-watch'
export const ALERT_CHANNEL = 'watch-alerts'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

export async function ensureAlertChannel() {
  if (Platform.OS !== 'android') return
  await Notifications.setNotificationChannelAsync(ALERT_CHANNEL, {
    // eslint-disable-next-line import/namespace -- re-exported enum the import plugin can't resolve
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: '#EF4444',
    name: 'Watchlist alerts',
    vibrationPattern: [0, 200, 120, 200],
  })
}

/** Asks for notification permission (Android 13+). Returns true when alerts can be shown. */
/** Whether Android will show watchlist alerts (no prompt). */
export async function alertsAllowed(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync()
  return current.granted
}

export async function requestAlertPermission(): Promise<boolean> {
  await ensureAlertChannel()
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  if (!current.canAskAgain) return false
  const asked = await Notifications.requestPermissionsAsync()
  return asked.granted
}

export async function sendAlert(alert: Pick<WatchAlert, 'title' | 'body' | 'address'>) {
  await ensureAlertChannel()
  await Notifications.scheduleNotificationAsync({
    content: { body: alert.body, data: { address: alert.address }, title: alert.title },
    trigger: Platform.OS === 'android' ? { channelId: ALERT_CHANNEL } : null,
  })
}

/** Runs one check of the whole watchlist and sends any alerts. Used by the background task and the "Check now" button. */
export async function runWatchCheck(): Promise<{ checked: number; alerts: WatchAlert[] }> {
  const items = getWatchlist()
  if (!items.length) return { alerts: [], checked: 0 }
  const snapshots = await getSnapshots(items.map((i) => i.address))
  const alerts = applySnapshots(snapshots)
  for (const a of alerts) await sendAlert(a)
  return { alerts, checked: snapshots.length }
}

TaskManager.defineTask(WATCH_TASK, async () => {
  try {
    await runWatchCheck()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

export async function registerWatchTask() {
  const status = await BackgroundTask.getStatusAsync()
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) return false
  if (!(await TaskManager.isTaskRegisteredAsync(WATCH_TASK))) {
    await BackgroundTask.registerTaskAsync(WATCH_TASK, { minimumInterval: 15 })
  }
  return true
}
