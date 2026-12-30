import { Utils } from '@bsv/sdk'
import { parseOrdinal } from '@bsv/expo-wallet-toolbox/core/collectibles/ordinals'
import type { Card } from './model'

const formats = new Set([
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'video/mp4',
  'video/webm',
  'model/obj',
  'model/gltf-binary'
])
export function mediaType(card: Card) {
  const picture = card.live?.holding.picture
  if (picture?.kind === 'none' && formats.has(picture.contentType)) return picture.contentType
}
export function localMedia(card: Card) {
  const type = mediaType(card)
  const script = card.live?.holding.lockingScript
  if (!script || !type || script.length > 8400000) return
  const content = parseOrdinal(script)?.content
  if (!content?.length || content.length > 4194304) return
  if (type.startsWith('model/')) return { vertices: readPoints(type, content) }
  // Fixed markup only. Inscription bytes never become HTML, URLs or scripts.
  const tag = type.startsWith('audio/') ? 'audio' : 'video'
  const html =
    '<meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; media-src data:; style-src \'unsafe-inline\'"><body style="margin:0;background:#111"><' +
    tag +
    ' playsinline controls controlsList="nodownload" style="width:100%;height:100%" src="data:' +
    type +
    ';base64,' +
    Utils.toBase64(content) +
    '"></' +
    tag +
    '>'
  return { html }
}
// Render only bounded local vertex data. Never load a model's scripts,
// materials, URIs or external buffers. Untrusted files do not enter boxGL.
export function readPoints(type: string, content: number[]) {
  if (content.length > 4194304) return
  const points: number[][] = []
  if (type === 'model/obj') {
    if (content.length > 524288) return
    for (const line of Utils.toUTF8(content).split('\n')) {
      if (!/^v\s/.test(line)) continue
      points.push(line.trim().split(/\s+/).slice(1, 4).map(Number))
      if (points.length >= 20000) break
    }
  } else if (type === 'model/gltf-binary') {
    if (content.length < 32) return
    const view = new DataView(Uint8Array.from(content).buffer)
    const word = (n: number) => view.getUint32(n, true)
    if (word(0) !== 0x46546c67 || word(4) !== 2 || word(8) !== content.length || word(16) !== 0x4e4f534a) return
    const bin = 20 + word(12)
    if (
      bin > 262164 ||
      bin + 8 > content.length ||
      word(bin + 4) !== 0x004e4942 ||
      bin + 8 + word(bin) > content.length
    )
      return
    let json
    try {
      json = JSON.parse(Utils.toUTF8(content.slice(20, bin)))
    } catch {
      return
    }
    const primitive = json?.meshes?.[0]?.primitives?.[0]
    const accessor = json?.accessors?.[primitive?.attributes?.POSITION]
    const region = json?.bufferViews?.[accessor?.bufferView]
    if (
      !region ||
      region.buffer !== 0 ||
      json?.buffers?.[0]?.uri !== undefined ||
      accessor.type !== 'VEC3' ||
      accessor.componentType !== 5126 ||
      accessor.sparse ||
      primitive.extensions?.KHR_draco_mesh_compression
    )
      return
    const stride = region.byteStride ?? 12,
      count = accessor.count,
      offset = region.byteOffset ?? 0,
      start = accessor.byteOffset ?? 0
    if (
      ![stride, count, offset, start, region.byteLength].every(n => Number.isSafeInteger(n) && n >= 0) ||
      stride < 12 ||
      stride > 252 ||
      count > 350000 ||
      offset + region.byteLength > word(bin) ||
      start + (count - 1) * stride + 12 > region.byteLength
    )
      return
    for (let i = 0; i < count; i += Math.max(1, Math.ceil(count / 20000))) {
      const p = bin + 8 + offset + start + i * stride
      points.push([0, 4, 8].map(n => view.getFloat32(p + n, true)))
    }
  }
  if (points.length < 3 || points.some(p => p.length !== 3 || p.some(n => !Number.isFinite(n) || Math.abs(n) > 1e8)))
    return
  const axes = [0, 1, 2].map(axis => {
    let lo = Infinity,
      hi = -Infinity
    for (const p of points) {
      lo = Math.min(lo, p[axis])
      hi = Math.max(hi, p[axis])
    }
    return { center: (lo + hi) / 2, range: hi - lo }
  })
  const scale = Math.max(...axes.map(a => a.range))
  if (scale < 1e-8) return
  return points
    .filter((_, i) => !(i % Math.ceil(points.length / 1800)))
    .map(p => p.map((v, i) => (v - axes[i].center) / scale))
}
