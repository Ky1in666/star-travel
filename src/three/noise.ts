import * as THREE from 'three'
import { mulberry32 } from './util'

const SIZE = 256

/**
 * Tiling noise texture for the GPU: R is white noise, G and B are the same noise
 * shifted by a fixed offset, so one bilinear fetch gives the values for two
 * neighbouring lattice slices (see iq's texture-based value noise).
 */
export function createNoiseTexture(): THREE.DataTexture {
  const rnd = mulberry32(1337)
  const base = new Float32Array(SIZE * SIZE)
  for (let i = 0; i < base.length; i++) base[i] = rnd()

  const data = new Uint16Array(SIZE * SIZE * 4)
  const at = (x: number, y: number) => base[((y + SIZE) & (SIZE - 1)) * SIZE + ((x + SIZE) & (SIZE - 1))]
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x
      data[i * 4] = THREE.DataUtils.toHalfFloat(base[i])
      data[i * 4 + 1] = THREE.DataUtils.toHalfFloat(at(x + 37, y + 17))
      data[i * 4 + 2] = THREE.DataUtils.toHalfFloat(at(x + 113, y + 89))
      data[i * 4 + 3] = THREE.DataUtils.toHalfFloat(1)
    }
  }

  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.minFilter = tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  return tex
}
