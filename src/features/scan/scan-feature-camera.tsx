import Ionicons from '@expo/vector-icons/Ionicons'
import { type BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { extractAddress } from '@/shared/extract'

export function ScanFeatureCamera() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [permission, requestPermission] = useCameraPermissions()
  const [torch, setTorch] = useState(false)
  const [hint, setHint] = useState('Point at a token QR code, a Solana Pay code or a link')
  const handled = useRef(false)

  function onScan(result: BarcodeScanningResult) {
    if (handled.current) return
    const hit = extractAddress(result.data)
    if (!hit) {
      setHint("That code doesn't contain a Solana token. Try another one.")
      return
    }
    handled.current = true
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    router.replace({ params: { address: hit.address, kind: hit.kind, source: `QR · ${hit.source}` }, pathname: '/token/[address]' })
  }

  if (!permission) return <View className="flex-1 bg-black" />

  if (!permission.granted) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-black px-8">
        <Ionicons color="#fff" name="camera-outline" size={48} />
        <Text className="text-center text-lg text-white">Second Look needs the camera to scan token QR codes.</Text>
        <Pressable className="rounded-2xl bg-[#208AEF] px-6 py-3" onPress={() => void requestPermission()}>
          <Text className="font-bold text-white">Allow camera</Text>
        </Pressable>
        <Pressable onPress={() => router.back()}>
          <Text className="text-neutral-400">Not now</Text>
        </Pressable>
      </View>
    )
  }

  return (
    <View className="flex-1 bg-black">
      <CameraView
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        enableTorch={torch}
        facing="back"
        onBarcodeScanned={onScan}
        style={{ flex: 1 }}
      />
      <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
        <View className="h-64 w-64 rounded-3xl border-4 border-white/90" />
        <Text className="mt-6 px-10 text-center text-base font-semibold text-white">{hint}</Text>
      </View>
      <View className="absolute left-0 right-0 flex-row justify-between px-5" style={{ top: insets.top + 12 }}>
        <Pressable accessibilityLabel="Close scanner" className="rounded-full bg-black/50 p-2" onPress={() => router.back()}>
          <Ionicons color="#fff" name="close" size={28} />
        </Pressable>
        <Pressable accessibilityLabel="Toggle flashlight" className="rounded-full bg-black/50 p-2" onPress={() => setTorch((t) => !t)}>
          <Ionicons color="#fff" name={torch ? 'flash' : 'flash-off'} size={26} />
        </Pressable>
      </View>
    </View>
  )
}
