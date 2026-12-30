import React, { useState } from 'react'
import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { WebView } from 'react-native-webview'
import type { Card } from './model'
import { localMedia, mediaType } from './media'
import { Button, Small, T, row } from './UI'

function Model({ vertices }: { vertices: number[][] }) {
  const [angle, turn] = useState(0.35)
  const [pitch, tilt] = useState(-0.2)
  const path = vertices
    .map(([x, y, z]) => {
      const u = x * Math.cos(angle) + z * Math.sin(angle)
      const v = y * Math.cos(pitch) - (z * Math.cos(angle) - x * Math.sin(angle)) * Math.sin(pitch)
      return 'M' + (150 + 178 * u).toFixed(1) + ' ' + (150 - 178 * v).toFixed(1) + 'h0.5'
    })
    .join('')
  return (
    <>
      <Small>3D vertex preview</Small>
      <Svg width="100%" height={280} viewBox="0 0 300 300">
        <Path d={path} stroke="#57ebac" strokeWidth={2} strokeLinecap="round" />
      </Svg>
      <View style={row}>
        <Button small label="Turn left" onPress={() => turn(angle - 0.35)} />
        <Button small label="Turn right" onPress={() => turn(angle + 0.35)} />
        <Button small label="Tilt" onPress={() => tilt(pitch + 0.35)} />
      </View>
    </>
  )
}
export function MediaView({ card }: { card: Card }) {
  const [media, set] = useState<ReturnType<typeof localMedia> | null>()
  const type = mediaType(card)
  if (!type) return null
  if (media?.vertices) return <Model vertices={media.vertices} />
  if (media?.html)
    return (
      <View style={{ height: type.startsWith('audio') ? 80 : 260 }}>
        <WebView
          source={{ html: media.html }}
          originWhitelist={['*']}
          incognito
          javaScriptEnabled={false}
          domStorageEnabled={false}
          allowFileAccess={false}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction
          onShouldStartLoadWithRequest={r => r.url === 'about:blank'}
          onError={() => set(null)}
        />
      </View>
    )
  if (media === null) return <T>Preview unavailable. Supported inscriptions can be up to 4 MB.</T>
  return (
    <Button
      label={'Preview ' + type}
      onPress={() => {
        try {
          const result = localMedia(card)
          set(result?.html || result?.vertices ? result : null)
        } catch {
          set(null)
        }
      }}
    />
  )
}
