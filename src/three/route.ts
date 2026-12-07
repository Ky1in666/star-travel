import * as THREE from 'three'
import gsap from 'gsap'

const TUBE_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = cameraPosition - wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

/** Shared head of the two tube shaders: the part of the route already flown turns grey. */
const ROUTE_COMMON = /* glsl */ `
uniform float uTime;
uniform float uDraw;
uniform float uProgress;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColDone;
uniform float uNear;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
/** In flight the camera rides along the tube, so it fades in ahead of the ship instead of swallowing it. */
float nearFade() { return uNear <= 0.0 ? 1.0 : smoothstep(uNear, uNear * 2.6, length(vV)); }
float travelled() {
  float u = vUv.x;
  return 1.0 - smoothstep(uProgress - 0.004, uProgress + 0.004, u);
}
float pulse() {
  float flow = fract(vUv.x * 46.0 - uTime * 1.1);
  return smoothstep(0.0, 0.10, flow) * (1.0 - smoothstep(0.22, 0.40, flow));
}
`

/** Core: a solid line like the one a map app draws, with light running along it. */
const CORE_FRAG = /* glsl */ `
precision highp float;
${ROUTE_COMMON}
uniform float uOpacity;
void main() {
  float u = vUv.x;
  if (u > uDraw) discard;
  float facing = abs(dot(normalize(vN), normalize(vV)));
  float body = smoothstep(0.0, 0.55, facing);
  float done = travelled();
  vec3 col = mix(uColA, uColB, smoothstep(0.0, 1.0, u));
  col = mix(col, uColDone, done * 0.85);
  float p = pulse() * (1.0 - done);
  gl_FragColor = vec4(col * (1.0 + 0.5 * p), body * uOpacity * nearFade() * (0.88 + 0.6 * p));
  #include <colorspace_fragment>
}`

/** Glow: a wider tube that fades at the silhouette, so the line reads as lit. */
const GLOW_FRAG = /* glsl */ `
precision highp float;
${ROUTE_COMMON}
uniform float uOpacity;
void main() {
  float u = vUv.x;
  if (u > uDraw) discard;
  float facing = abs(dot(normalize(vN), normalize(vV)));
  float done = travelled();
  vec3 col = mix(uColA, uColB, smoothstep(0.0, 1.0, u));
  float a = pow(facing, 2.4) * 0.5 * uOpacity * nearFade() * (1.0 - done * 0.9) * (0.8 + 0.5 * pulse());
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`

const shared = () => ({
  uTime: { value: 0 },
  uDraw: { value: 0 },
  uProgress: { value: 0 },
  uColA: { value: new THREE.Color('#4a8dff') },
  uColB: { value: new THREE.Color('#a06bff') },
  uColDone: { value: new THREE.Color('#7383a6') },
  uOpacity: { value: 1 },
  uNear: { value: 0 },
})

/** A tube whose rings widen with their distance from the camera, so a route that runs from
 *  Earth out to a star keeps the same width on screen instead of thinning into nothing. */
function taperedTube(curve: THREE.CatmullRomCurve3, radius: number) {
  const tubular = 260
  const radial = 10
  const geo = new THREE.TubeGeometry(curve, tubular, radius, radial, false)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const depth = new Float32Array(tubular + 1)
  const center = new THREE.Vector3()
  let near = Infinity
  for (let i = 0; i <= tubular; i++) {
    curve.getPointAt(i / tubular, center)
    depth[i] = -center.z
    near = Math.min(near, depth[i])
  }
  const v = new THREE.Vector3()
  for (let i = 0; i <= tubular; i++) {
    curve.getPointAt(i / tubular, center)
    const k = Math.max(1, depth[i] / near)
    for (let j = 0; j <= radial; j++) {
      const n = i * (radial + 1) + j
      v.fromBufferAttribute(pos, n).sub(center).multiplyScalar(k).add(center)
      pos.setXYZ(n, v.x, v.y, v.z)
    }
  }
  return geo
}

/** The glowing route from pickup to destination, drawn on like a map app plans a trip. */
export class RouteLine {
  readonly group = new THREE.Group()
  curve: THREE.CatmullRomCurve3 | null = null
  private readonly coreMat = new THREE.ShaderMaterial({
    uniforms: shared(),
    vertexShader: TUBE_VERT,
    fragmentShader: CORE_FRAG,
    transparent: true,
    depthWrite: false,
  })
  private readonly glowMat = new THREE.ShaderMaterial({
    uniforms: shared(),
    vertexShader: TUBE_VERT,
    fragmentShader: GLOW_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  private core: THREE.Mesh | null = null
  private glow: THREE.Mesh | null = null
  private tween: gsap.core.Tween | null = null
  private radius = 0.01

  set(curve: THREE.CatmullRomCurve3, radius: number) {
    this.clearGeometry()
    this.curve = curve
    this.radius = radius
    this.core = new THREE.Mesh(taperedTube(curve, radius), this.coreMat)
    this.glow = new THREE.Mesh(taperedTube(curve, radius * 3.2), this.glowMat)
    this.core.frustumCulled = this.glow.frustumCulled = false
    this.glow.renderOrder = 2
    this.group.add(this.glow, this.core)
    this.coreMat.uniforms.uDraw.value = this.glowMat.uniforms.uDraw.value = 0
    this.setProgress(0)
    this.tween?.kill()
    this.tween = gsap.to([this.coreMat.uniforms.uDraw, this.glowMat.uniforms.uDraw], { value: 1, duration: 1.1, ease: 'power2.inOut' })
  }

  clear(fade = true) {
    this.tween?.kill()
    this.tween = null
    if (!fade) {
      this.clearGeometry()
      this.curve = null
      return
    }
    this.tween = gsap.to([this.coreMat.uniforms.uDraw, this.glowMat.uniforms.uDraw], {
      value: 0,
      duration: 0.45,
      ease: 'power2.in',
      onComplete: () => {
        this.clearGeometry()
        this.curve = null
      },
    })
  }

  setProgress(p: number) {
    this.coreMat.uniforms.uProgress.value = p
    this.glowMat.uniforms.uProgress.value = p
  }

  /** Jump the draw-on animation, for relayouts where the route is already visible. */
  setDraw(v: number) {
    this.tween?.kill()
    this.tween = null
    this.coreMat.uniforms.uDraw.value = v
    this.glowMat.uniforms.uDraw.value = v
  }

  /** Flight: the camera now sits a few units behind the ship, so the tube is rebuilt thinner and
   *  only appears some way ahead of it. Leaving flight restores the map look; the caller redraws. */
  setFlight(on: boolean) {
    this.coreMat.uniforms.uNear.value = on ? 5 : 0
    this.glowMat.uniforms.uNear.value = on ? 9 : 0
    if (on && this.curve) {
      this.set(this.curve, this.radius * 0.3)
      this.setDraw(1)
    }
  }

  update(time: number, progress: number) {
    this.setProgress(progress)
    this.coreMat.uniforms.uTime.value = time
    this.glowMat.uniforms.uTime.value = time
  }

  private clearGeometry() {
    for (const m of [this.core, this.glow]) {
      if (m) {
        this.group.remove(m)
        m.geometry.dispose()
      }
    }
    this.core = this.glow = null
  }

  dispose() {
    this.clear(false)
    this.coreMat.dispose()
    this.glowMat.dispose()
  }
}
