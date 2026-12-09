import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core'

type ShareIntakeModule = {
  getInitialShare(): string | null
  addListener(event: 'onShare', listener: (e: { text: string }) => void): EventSubscription
}

// Optional so the JS still loads in builds without the native side (e.g. Expo Go or web).
const native = requireOptionalNativeModule<ShareIntakeModule>('ShareIntake')

/** Text the app was opened with from the share sheet or the text selection menu, if any. Returns it only once. */
export function getInitialShare(): string | null {
  try {
    return native?.getInitialShare() ?? null
  } catch {
    return null
  }
}

/** Called when text is shared to the app while it is already running. */
export function addShareListener(listener: (text: string) => void): () => void {
  const sub = native?.addListener('onShare', (e) => listener(e.text))
  return () => sub?.remove()
}
