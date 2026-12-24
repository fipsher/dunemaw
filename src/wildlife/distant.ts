import * as T from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
type Entry = { offset: number; bytes: number; count: number; vertices: number; source: number }
export function distantMeshes(buffer: ArrayBuffer) {
  const start = 4 + new DataView(buffer).getUint32(0, true)
  const entries: Record<string, Entry> = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, start - 4)),
  )
  return (name: string, full: T.BufferGeometry) => {
    const e = entries[name]
    if (!e || e.vertices !== full.attributes.position.count || e.source !== full.index?.count) return full
    const indices = e.vertices < 65536 ? new Uint16Array(e.count) : new Uint32Array(e.count)
    MeshoptDecoder.decodeIndexBuffer(
      new Uint8Array(indices.buffer),
      indices.length,
      indices.BYTES_PER_ELEMENT,
      new Uint8Array(buffer, start + e.offset, e.bytes),
    )
    const small = new T.BufferGeometry()
    for (const [key, value] of Object.entries(full.attributes)) small.setAttribute(key, value)
    small.setIndex(new T.BufferAttribute(indices, 1))
    small.boundingSphere = full.boundingSphere
    return small
  }
}
export async function loadDistant() {
  const response = await fetch(new URL('./distant.bin', import.meta.url))
  if (!response.ok) throw Error('Missing distant triangle lists')
  await MeshoptDecoder.ready
  return distantMeshes(await response.arrayBuffer())
}
