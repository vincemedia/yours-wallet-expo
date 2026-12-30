import { readPoints } from '../components/yours/media'

it('bounds OBJ previews and ignores textures and all non-vertex instructions', () => {
  const obj = Buffer.from('mtllib hidden.mtl\nv -1 0 0\nv 1 0 0\nv 0 1 1\nf 1 2 3')
  expect(readPoints('model/obj', [...obj])).toHaveLength(3)
  expect(readPoints('model/obj', [...Buffer.from('v NaN 0 0\nv 0 0 1\nv 1 1 1')])).toBeUndefined()
  expect(readPoints('text/html', [...obj])).toBeUndefined()
})
function model(count = 3) {
  const json = JSON.stringify({
    buffers: [{ byteLength: 36 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ componentType: 5126, type: 'VEC3', count, bufferView: 0 }],
    bufferViews: [{ buffer: 0, byteLength: 36 }]
  })
  const meta = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4))
  const buf = Buffer.alloc(28 + meta.length + 36)
  ;[0x46546c67, 2, buf.length, meta.length, 0x4e4f534a].forEach((v, i) => buf.writeUInt32LE(v, 4 * i))
  meta.copy(buf, 20)
  buf.writeUInt32LE(36, 20 + meta.length)
  buf.writeUInt32LE(0x004e4942, 24 + meta.length)
  buf.writeFloatLE(1, buf.length - 4)
  return [...buf]
}
it('accepts a bounded embedded GLB position buffer and rejects a truncated or oversized one', () => {
  expect(readPoints('model/gltf-binary', model())).toHaveLength(3)
  expect(readPoints('model/gltf-binary', model(4000000))).toBeUndefined()
  expect(readPoints('model/gltf-binary', model().slice(0, -1))).toBeUndefined()
})
