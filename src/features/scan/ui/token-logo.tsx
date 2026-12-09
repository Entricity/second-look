import { Image } from 'expo-image'
import { useState } from 'react'
import { Text, View } from 'react-native'

export function TokenLogo({ uri, symbol, size = 40 }: { uri: string | null | undefined; symbol: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  const showImage = !!uri && !failed && uri !== 'missing.png'
  return (
    <View
      className="items-center justify-center overflow-hidden bg-neutral-200 dark:bg-neutral-800"
      style={{ borderRadius: size / 2, height: size, width: size }}
    >
      {showImage ? (
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          onError={() => setFailed(true)}
          source={{ uri }}
          style={{ height: size, width: size }}
        />
      ) : (
        <Text className="font-bold text-neutral-600 dark:text-neutral-300" style={{ fontSize: size * 0.36 }}>
          {(symbol || '?').slice(0, 2).toUpperCase()}
        </Text>
      )}
    </View>
  )
}
