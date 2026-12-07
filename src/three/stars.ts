import * as THREE from 'three'
import { CATALOG, CONSTELLATIONS, DSOS, SKY_RADIUS, type SkyFrame } from '../lib/sky'
import { clamp, gaussian, mulberry32, smoothstep } from './util'

const DEG = Math.PI / 180
const STAR_COUNT = 24000
const HAZE_COUNT = 150000
const SPARK_COUNT = 24000

const STAR_VERT = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aPhase;
attribute float aTwk;
attribute float aSpike;
uniform float uTime;
uniform float uScale;
uniform float uMin;
varying vec3 vColor;
varying float vSpike;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float tw = 1.0 + aTwk * (0.6 * sin(uTime * (1.7 + aPhase * 2.3) + aPhase * 47.0)
                         + 0.4 * sin(uTime * (4.3 + aPhase) + aPhase * 13.0));
  vColor = aColor * tw;
  vSpike = aSpike;
  gl_PointSize = max(aSize * uScale, uMin);
}`

const STAR_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vSpike;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 5.0);
  float halo = exp(-r2 * 1.7) * 0.20;
  float spikes = 0.0;
  if (vSpike > 0.0) {
    spikes = (exp(-abs(p.x) * 16.0) + exp(-abs(p.y) * 16.0)) * exp(-r2 * 1.4) * 0.50 * vSpike;
  }
  float a = core + halo + spikes;
  gl_FragColor = vec4(vColor, a);
}`

const LINE_VERT = /* glsl */ `
attribute float aA;
varying float vA;
void main() {
  vA = aA;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const LINE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vA;
void main() {
  gl_FragColor = vec4(uColor, vA * uOpacity);
}`

const METEOR_VERT = /* glsl */ `
attribute vec4 aMeta;
attribute vec3 aDir;
attribute float aEnd;
uniform float uTime;
uniform float uBurst;
uniform float uRadius;
varying float vA;
void main() {
  float cycle = 7.0 + aMeta.w * 9.0;
  float ph = uBurst >= 0.0 ? fract(uBurst / 1.9 + aMeta.x) : fract(uTime / cycle + aMeta.x);
  float t = ph / aMeta.y;
  float vis = (1.0 - step(aMeta.y, ph)) * sin(3.14159 * clamp(t, 0.0, 1.0));
  vec3 dir = normalize(position + aDir * (t * 0.20));
  vec3 p = normalize(dir - aDir * (aEnd * 0.07)) * uRadius;
  vA = vis * (1.0 - aEnd);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`

const METEOR_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
varying float vA;
void main() {
  gl_FragColor = vec4(uColor, vA * uAlpha);
}`

const DSO_VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const DSO_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uType;
uniform float uIntensity;
varying vec2 vP;
void main() {
  float r = length(vP);
  float rr = r * r;
  float disc = exp(-rr * 9.0) + exp(-rr * 2.4) * 0.5;
  float ring = exp(-pow((r - 0.40) * 6.0, 2.0)) + exp(-rr * 16.0) * 0.45;
  float blob = exp(-rr * 5.0) + exp(-rr * 1.3) * 0.35;
  float nebul = exp(-rr * 3.2) * (1.0 + 0.3 * cos(atan(vP.y, vP.x) * 2.0));
  float shape = disc;
  if (uType > 0.5 && uType < 1.5) shape = ring;
  else if (uType < 2.5) shape = blob;
  else if (uType < 3.5) shape = nebul;
  else shape = disc * 0.6;
  float a = shape * uIntensity * smoothstep(1.0, 0.7, r);
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`

const DSO_TYPE = { ring: 1, globular: 2, nebula: 3, cluster: 4 } as const

type Layer = 'star' | 'haze' | 'sparkle'

/** Approximate linear colours by temperature class. */
function starColor(rnd: () => number): [number, number, number] {
  const t = rnd()
  if (t < 0.08) return [0.62, 0.72, 1.0]
  if (t < 0.22) return [0.78, 0.85, 1.0]
  if (t < 0.45) return [0.96, 0.94, 0.98]
  if (t < 0.68) return [1.0, 0.92, 0.8]
  if (t < 0.88) return [1.0, 0.78, 0.58]
  return [1.0, 0.64, 0.42]
}

/**
 * Chance of keeping a star born in the galactic plane: scarce inside the Great Rift and
 * clumped into star clouds, so the dark lanes show up as a lack of stars, as they do in the sky.
 */
function bandKeep(l: number, b: number) {
  const t = smoothstep(0.05, 1.25, Math.abs(l))
  const centre = 0.015 - 0.045 * (1 - t)
  const width = 0.008 + 0.032 * (1 - t)
  const lane = smoothstep(0.3 * width, 1.6 * width, Math.abs(b - centre))
  const n = 0.5 + 0.25 * Math.sin(l * 5.3 + b * 21) * Math.cos(l * 3.1 - b * 13 + 1.7) + 0.25 * Math.sin(l * 11.7 - b * 37 + 0.6)
  const cloud = clamp(0.25 + 0.75 * n, 0, 1)
  return lane * cloud * ((1 + 0.7 * Math.cos(l)) / 1.7)
}

function makeStarMaterial(minPx: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 18 }, uMin: { value: minPx } },
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  })
}

function starGeometry(count: number, pos: Float32Array, size: Float32Array, col: Float32Array, phase: Float32Array, twk: Float32Array, spike: Float32Array) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  geo.setAttribute('aTwk', new THREE.BufferAttribute(twk, 1))
  geo.setAttribute('aSpike', new THREE.BufferAttribute(spike, 1))
  return geo
}

/**
 * One procedural star layer. "star" follows the real magnitude counts, "haze" is the
 * uncounted faint multitude that makes the Milky Way glow, "sparkle" its brighter grain.
 */
function buildStars(count: number, rnd: () => number, frame: SkyFrame, layer: Layer, minPx: number) {
  const pos = new Float32Array(count * 3)
  const size = new Float32Array(count)
  const col = new Float32Array(count * 3)
  const phase = new Float32Array(count)
  const twk = new Float32Array(count)
  const spike = new Float32Array(count)
  const v = new THREE.Vector3()
  const { galN, galC, galT } = frame
  const spread = layer === 'star' ? 5.5 : layer === 'haze' ? 3.4 : 2.8

  for (let i = 0; i < count; i++) {
    let placed = false
    if (rnd() < (layer === 'star' ? 0.58 : 0.98)) {
      for (let attempt = 0; attempt < 6 && !placed; attempt++) {
        const l = (rnd() * 2 - 1) * Math.PI
        const b = gaussian(rnd) * spread * DEG
        if (rnd() > bandKeep(l, b)) continue
        const cb = Math.cos(b)
        v.copy(galN)
          .multiplyScalar(Math.sin(b))
          .addScaledVector(galC, cb * Math.cos(l))
          .addScaledVector(galT, cb * Math.sin(l))
        placed = true
      }
    }
    if (!placed) {
      const z = rnd() * 2 - 1
      const a = rnd() * Math.PI * 2
      const r = Math.sqrt(1 - z * z)
      v.set(r * Math.cos(a), r * Math.sin(a), z)
    }
    pos[i * 3] = v.x * SKY_RADIUS
    pos[i * 3 + 1] = v.y * SKY_RADIUS
    pos[i * 3 + 2] = v.z * SKY_RADIUS
    phase[i] = rnd()

    const [r, g, b] = starColor(rnd)
    if (layer === 'star') {
      // magnitude distribution follows the real star counts: many faint, few bright
      const mag = Math.log10(1 + rnd() * (10 ** 3.57 - 1)) / 0.51
      const x = Math.max(0, (7 - mag) / 7)
      const lum = 0.16 + 0.84 * x ** 1.6
      col[i * 3] = r * lum
      col[i * 3 + 1] = g * lum
      col[i * 3 + 2] = b * lum
      size[i] = 0.13 + 0.6 * x ** 4
      twk[i] = 0.04 + rnd() * 0.2
      spike[i] = mag < 1.4 ? (1.4 - mag) / 1.4 : 0
    } else {
      const warm = rnd() < 0.6
      const lum = layer === 'haze' ? 0.08 + rnd() * 0.09 : 0.16 + rnd() * 0.14
      col[i * 3] = (warm ? 1.0 : 0.8) * lum
      col[i * 3 + 1] = (warm ? 0.94 : 0.87) * lum
      col[i * 3 + 2] = (warm ? 0.84 : 1.0) * lum
      size[i] = 0.13 + rnd() * 0.04
      twk[i] = 0.04 + rnd() * 0.1
    }
  }

  const points = new THREE.Points(starGeometry(count, pos, size, col, phase, twk, spike), makeStarMaterial(minPx))
  points.frustumCulled = false
  return points
}

/** The real bright stars of the catalog, drawn a touch larger than their magnitude alone. */
function buildCatalog(frame: SkyFrame) {
  const n = CATALOG.length
  const pos = new Float32Array(n * 3)
  const size = new Float32Array(n)
  const col = new Float32Array(n * 3)
  const phase = new Float32Array(n)
  const twk = new Float32Array(n)
  const spike = new Float32Array(n)
  const rnd = mulberry32(777)
  CATALOG.forEach((s, i) => {
    const d = frame.dir(s.ra, s.dec)
    pos[i * 3] = d.x * SKY_RADIUS
    pos[i * 3 + 1] = d.y * SKY_RADIUS
    pos[i * 3 + 2] = d.z * SKY_RADIUS
    const x = Math.max(0, (7 - s.mag) / 7)
    const lum = 0.22 + 0.78 * x ** 1.5
    const [r, g, b] = s.mag < 1.6 ? [0.82, 0.88, 1.0] : starColor(rnd)
    col[i * 3] = r * lum
    col[i * 3 + 1] = g * lum
    col[i * 3 + 2] = b * lum
    size[i] = 0.085 + 0.72 * x ** 4
    spike[i] = s.mag < 1.6 ? (1.6 - s.mag) / 1.6 : 0
    phase[i] = rnd()
    twk[i] = s.mag < 1 ? 0.06 : 0.04 + rnd() * 0.16
  })
  const points = new THREE.Points(starGeometry(n, pos, size, col, phase, twk, spike), makeStarMaterial(1.6))
  points.frustumCulled = false
  return points
}

/** Constellation stick figures, fading out towards each star. */
function buildConstellations(frame: SkyFrame) {
  const byKey = new Map(CATALOG.map((s) => [s.key, s]))
  const pos: number[] = []
  const alpha: number[] = []
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const p = new THREE.Vector3()
  const SUB = 6
  for (const [ka, kb] of CONSTELLATIONS) {
    const sa = byKey.get(ka)
    const sb = byKey.get(kb)
    if (!sa || !sb) continue
    frame.dir(sa.ra, sa.dec, a)
    frame.dir(sb.ra, sb.dec, b)
    for (let k = 0; k < SUB; k++) {
      for (const t of [k / SUB, (k + 1) / SUB]) {
        p.lerpVectors(a, b, t).normalize().multiplyScalar(SKY_RADIUS)
        pos.push(p.x, p.y, p.z)
        alpha.push(Math.sin(Math.PI * t) ** 0.5)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(alpha), 1))
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#7fa6ff') }, uOpacity: { value: 0.3 } },
    vertexShader: LINE_VERT,
    fragmentShader: LINE_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  })
  const lines = new THREE.LineSegments(geo, mat)
  lines.frustumCulled = false
  return lines
}

function buildMeteors(count: number, rnd: () => number) {
  const pos = new Float32Array(count * 2 * 3)
  const dir = new Float32Array(count * 2 * 3)
  const meta = new Float32Array(count * 2 * 4)
  const end = new Float32Array(count * 2)
  const s = new THREE.Vector3()
  const t = new THREE.Vector3()
  const r = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    s.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize()
    r.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1)
    t.crossVectors(s, r).normalize()
    for (let e = 0; e < 2; e++) {
      const j = i * 2 + e
      pos[j * 3] = s.x
      pos[j * 3 + 1] = s.y
      pos[j * 3 + 2] = s.z
      dir[j * 3] = t.x
      dir[j * 3 + 1] = t.y
      dir[j * 3 + 2] = t.z
      meta[j * 4] = rnd()
      meta[j * 4 + 1] = 0.045 + rnd() * 0.02
      meta[j * 4 + 2] = 0
      meta[j * 4 + 3] = rnd()
      end[j] = e
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3))
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4))
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1))
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBurst: { value: -1 },
      uAlpha: { value: 1 },
      uRadius: { value: SKY_RADIUS },
      uColor: { value: new THREE.Color('#cfe6ff') },
    },
    vertexShader: METEOR_VERT,
    fragmentShader: METEOR_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  })
  const lines = new THREE.LineSegments(geo, mat)
  lines.frustumCulled = false
  return lines
}

function buildDsos(frame: SkyFrame) {
  const group = new THREE.Group()
  const dist = SKY_RADIUS * 0.93
  for (const d of DSOS) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(d.color) },
        uType: { value: DSO_TYPE[d.type] },
        uIntensity: { value: 0.75 },
      },
      vertexShader: DSO_VERT,
      fragmentShader: DSO_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
    const dir = frame.dir(d.ra, d.dec)
    mesh.position.copy(dir).multiplyScalar(dist)
    mesh.scale.setScalar(d.size * DEG * dist)
    mesh.lookAt(0, 0, 0)
    mesh.renderOrder = -4
    group.add(mesh)
  }
  return group
}

/** Everything glued to the celestial dome: stars, star haze, constellations, deep-sky objects, meteors. */
export class StarField {
  readonly group = new THREE.Group()
  private readonly mats: THREE.ShaderMaterial[] = []
  private readonly mins: number[] = []
  private readonly lineMat: THREE.ShaderMaterial
  private readonly meteorMat: THREE.ShaderMaterial
  private readonly burstMat: THREE.ShaderMaterial
  private burstAt = -1

  constructor(frame: SkyFrame) {
    const rnd = mulberry32(20241207)
    const layers: [THREE.Points, number][] = [
      [buildCatalog(frame), 1.6],
      [buildStars(STAR_COUNT, rnd, frame, 'star', 1.6), 1.6],
      [buildStars(SPARK_COUNT, rnd, frame, 'sparkle', 1.5), 1.5],
      [buildStars(HAZE_COUNT, rnd, frame, 'haze', 1.35), 1.35],
    ]
    layers.forEach(([points, min], i) => {
      points.renderOrder = -3 + i
      this.group.add(points)
      this.mats.push(points.material as THREE.ShaderMaterial)
      this.mins.push(min)
    })

    const constellations = buildConstellations(frame)
    constellations.renderOrder = -6
    this.group.add(constellations)
    this.lineMat = constellations.material as THREE.ShaderMaterial

    this.group.add(buildDsos(frame))

    const meteors = buildMeteors(16, rnd)
    const burst = buildMeteors(48, rnd)
    this.meteorMat = meteors.material as THREE.ShaderMaterial
    this.burstMat = burst.material as THREE.ShaderMaterial
    this.burstMat.uniforms.uAlpha.value = 0
    this.group.add(meteors, burst)
  }

  /** @param pxPerDeg device pixels per degree of sky, from the current field of view */
  update(time: number, pxPerDeg: number, dpr: number, lineOpacity: number) {
    // tiny stars stay visible on high-density screens instead of vanishing sub-pixel
    const k = Math.sqrt(dpr)
    this.mats.forEach((m, i) => {
      m.uniforms.uTime.value = time
      m.uniforms.uScale.value = pxPerDeg
      m.uniforms.uMin.value = this.mins[i] * k
    })
    this.lineMat.uniforms.uOpacity.value = lineOpacity / k
    this.meteorMat.uniforms.uTime.value = time
    if (this.burstAt >= 0) {
      const since = time - this.burstAt
      this.burstMat.uniforms.uBurst.value = since
      this.burstMat.uniforms.uAlpha.value = since > 3.2 ? 0 : 1
      if (since > 3.4) this.burstAt = -1
    } else {
      this.burstMat.uniforms.uAlpha.value = 0
    }
  }

  /** A shower of shooting stars for a few seconds. */
  meteorBurst(time: number) {
    this.burstAt = time
  }
}
