import * as THREE from 'three'
import { CATALOG, type SkyFrame } from '../lib/sky'
import { mulberry32 } from './util'

const RANGE = 96

/** Near-field dust: short streaks flying past the camera, parallel to the direction of travel. */
const DUST_VERT = /* glsl */ `
attribute vec4 aSeed;
attribute float aEnd;
uniform float uTime;
uniform float uWarp;
varying float vA;
varying float vR;
void main() {
  float ang = aSeed.x * 6.2831853;
  float rad = 4.5 + aSeed.y * aSeed.y * 58.0;
  float speed = 45.0 + 110.0 * aSeed.w;
  float z = -2.0 - mod(aSeed.z * ${RANGE}.0 + uTime * speed, ${RANGE}.0);
  // streaks keep a near-constant length on screen: short dashes that grow with warp
  float len = 0.14 * uWarp * (0.7 + 0.5 * aSeed.w) * (0.6 + rad * 0.007) * -z;
  vec3 p = vec3(cos(ang) * rad, sin(ang) * rad, z - aEnd * len);
  vA = uWarp * (1.0 - aEnd) * (0.35 + 0.65 * aSeed.w)
       * (1.0 - smoothstep(-9.0, -2.5, z)) * smoothstep(-${RANGE}.0, -52.0, z);
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vR = length(clip.xy / clip.w);
  gl_Position = clip;
}`

const DUST_FRAG = /* glsl */ `
precision highp float;
varying float vA;
varying float vR;
void main() {
  // keep the vanishing point clean: streaks only show once they are away from the centre
  float a = vA * smoothstep(0.04, 0.30, vR) * 0.62;
  gl_FragColor = vec4(mix(vec3(0.62, 0.78, 1.0), vec3(1.0), vA), a);
}`

/** Far stars smeared radially away from the direction of travel. */
const TRAIL_VERT = /* glsl */ `
attribute vec3 aDir;
attribute float aEnd;
attribute float aBri;
uniform mat3 uViewRot;
uniform float uWarp;
uniform float uBoost;
varying float vA;
varying float vR;
void main() {
  vec3 d = normalize(uViewRot * aDir);
  vec3 p = d * 900.0;
  float radial = length(d.xy);
  float amount = uWarp * (0.15 + 0.85 * radial) * (1.0 + uBoost * 0.9);
  p.xy += normalize(d.xy + vec2(1e-5)) * aEnd * 110.0 * amount;
  vA = uWarp * aBri * (1.0 - aEnd);
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vR = length(clip.xy / clip.w);
  gl_Position = clip;
}`

const TRAIL_FRAG = /* glsl */ `
precision highp float;
varying float vA;
varying float vR;
void main() {
  float a = vA * smoothstep(0.03, 0.24, vR) * 0.6;
  gl_FragColor = vec4(mix(vec3(0.6, 0.8, 1.0), vec3(1.0), vA), a);
}`

function lineMaterial(vert: string, frag: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vert,
    fragmentShader: frag,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  })
}

/** Camera-attached star streaks, entirely shader-driven so the CPU cost per frame is zero. */
export class WarpFx {
  /** Add as a child of the camera. */
  readonly group = new THREE.Group()
  private readonly dustMat: THREE.ShaderMaterial
  private readonly trailMat: THREE.ShaderMaterial
  private readonly viewRot = new THREE.Matrix3()

  constructor(frame: SkyFrame) {
    const rnd = mulberry32(4242)

    const DUST = 540
    const seed = new Float32Array(DUST * 2 * 4)
    const end = new Float32Array(DUST * 2)
    for (let i = 0; i < DUST; i++) {
      // one seed per particle, shared by its two endpoints so each segment is one streak
      const s = [rnd(), rnd(), rnd(), rnd()]
      seed.set(s, i * 8)
      seed.set(s, i * 8 + 4)
      end[i * 2] = 0
      end[i * 2 + 1] = 1
    }
    const dustGeo = new THREE.BufferGeometry()
    dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 2 * 3), 3))
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    dustGeo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1))
    this.dustMat = lineMaterial(DUST_VERT, DUST_FRAG, { uTime: { value: 0 }, uWarp: { value: 0 } })
    const dust = new THREE.LineSegments(dustGeo, this.dustMat)
    dust.frustumCulled = false
    this.group.add(dust)

    // the catalog stars plus a scatter of faint ones across the dome
    const dirs: THREE.Vector3[] = CATALOG.map((s) => frame.dir(s.ra, s.dec))
    const v = new THREE.Vector3()
    while (dirs.length < 240) {
      const z = rnd() * 2 - 1
      const a = rnd() * Math.PI * 2
      const r = Math.sqrt(1 - z * z)
      dirs.push(v.set(r * Math.cos(a), r * Math.sin(a), z).clone())
    }
    const N = dirs.length
    const td = new Float32Array(N * 2 * 3)
    const te = new Float32Array(N * 2)
    const tb = new Float32Array(N * 2)
    dirs.forEach((d, i) => {
      const bri = 0.35 + rnd() * 0.65
      for (let e = 0; e < 2; e++) {
        td[(i * 2 + e) * 3] = d.x
        td[(i * 2 + e) * 3 + 1] = d.y
        td[(i * 2 + e) * 3 + 2] = d.z
        te[i * 2 + e] = e
        tb[i * 2 + e] = bri
      }
    })
    const trailGeo = new THREE.BufferGeometry()
    trailGeo.setAttribute('position', new THREE.BufferAttribute(td, 3))
    trailGeo.setAttribute('aDir', new THREE.BufferAttribute(td, 3))
    trailGeo.setAttribute('aEnd', new THREE.BufferAttribute(te, 1))
    trailGeo.setAttribute('aBri', new THREE.BufferAttribute(tb, 1))
    this.trailMat = lineMaterial(TRAIL_VERT, TRAIL_FRAG, {
      uViewRot: { value: this.viewRot },
      uWarp: { value: 0 },
      uBoost: { value: 0 },
    })
    const trails = new THREE.LineSegments(trailGeo, this.trailMat)
    trails.frustumCulled = false
    this.group.add(trails)
  }

  update(time: number, warp: number, boost: number, camera: THREE.Camera) {
    this.dustMat.uniforms.uTime.value = time
    this.dustMat.uniforms.uWarp.value = Math.min(warp, 1.6)
    this.viewRot.setFromMatrix4(camera.matrixWorldInverse)
    this.trailMat.uniforms.uWarp.value = Math.min(warp, 1.2)
    this.trailMat.uniforms.uBoost.value = boost
    this.group.visible = warp > 0.004
  }

  dispose() {
    this.dustMat.dispose()
    this.trailMat.dispose()
  }
}

const COUNT = 90

interface Rock {
  x: number
  y: number
  z: number
  speed: number
  scale: number
  rot: THREE.Euler
  spin: THREE.Vector3
}

/** Rocks streaming past the camera while crossing the asteroid belt. */
export class AsteroidField {
  /** Add as a child of the camera. */
  readonly mesh: THREE.InstancedMesh
  private readonly rocks: Rock[] = []
  private amount = 0
  private target = 0
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly s = new THREE.Vector3()
  private readonly p = new THREE.Vector3()

  constructor() {
    const geo = new THREE.IcosahedronGeometry(1, 1)
    const pos = geo.getAttribute('position') as THREE.BufferAttribute
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      const h = Math.sin(v.x * 5.1 + v.y * 3.7) * Math.cos(v.z * 4.3 + v.x * 2.9)
      v.multiplyScalar(0.75 + 0.3 * h + 0.1 * Math.sin(v.y * 9.0))
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    geo.computeVertexNormals()
    const mat = new THREE.MeshStandardMaterial({ color: '#7a7386', roughness: 0.95, metalness: 0.05, flatShading: true })
    this.mesh = new THREE.InstancedMesh(geo, mat, COUNT)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    const rnd = mulberry32(99)
    const tint = new THREE.Color()
    for (let i = 0; i < COUNT; i++) {
      const ang = rnd() * Math.PI * 2
      const rad = 5 + rnd() * rnd() * 38
      this.rocks.push({
        x: Math.cos(ang) * rad,
        y: Math.sin(ang) * rad,
        z: -rnd() * 160,
        speed: 45 + rnd() * 80,
        scale: 0.25 + rnd() * rnd() * 1.5,
        rot: new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6),
        spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(2.4),
      })
      // dusty brown to slate grey, so the belt does not read as one flat material
      this.mesh.setColorAt(i, tint.setHSL(0.05 + rnd() * 0.55, 0.08 + rnd() * 0.1, 0.42 + rnd() * 0.22))
    }
  }

  set(on: boolean) {
    this.target = on ? 1 : 0
    if (on) this.mesh.visible = true
  }

  update(dt: number) {
    if (!this.mesh.visible) return
    this.amount += (this.target - this.amount) * (1 - Math.exp(-Math.min(dt, 0.05) * 5))
    if (this.target === 0 && this.amount < 0.01) {
      this.mesh.visible = false
      return
    }
    for (let i = 0; i < COUNT; i++) {
      const r = this.rocks[i]
      r.z += r.speed * dt
      if (r.z > 6) r.z -= 166
      this.p.set(r.x, r.y, r.z)
      this.q.setFromEuler(r.rot)
      const sc = r.scale * this.amount
      this.s.setScalar(sc)
      this.m.compose(this.p, this.q, this.s)
      this.mesh.setMatrixAt(i, this.m)
      r.rot.x += r.spin.x * dt
      r.rot.y += r.spin.y * dt
      r.rot.z += r.spin.z * dt
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }

  dispose() {
    this.mesh.geometry.dispose()
    ;(this.mesh.material as THREE.Material).dispose()
  }
}
