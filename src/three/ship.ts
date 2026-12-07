import * as THREE from 'three'

const NOZZLES = [new THREE.Vector3(-0.52, -0.02, -2.02), new THREE.Vector3(0.52, -0.02, -2.02), new THREE.Vector3(0, 0, -1.94)]
const TRAIL = 34

const PLUME_VERT = /* glsl */ `
attribute float aIdx;
attribute float aU;
attribute float aV;
uniform vec3 uAxis;
uniform vec3 uNozzle[3];
uniform vec3 uCam;
uniform float uLen;
uniform float uWidth;
varying vec2 vUv;
void main() {
  vec3 n = uNozzle[int(aIdx)];
  vec3 toCam = normalize(uCam - n);
  vec3 side = normalize(cross(uAxis, toCam));
  float w = uWidth * (1.0 + aV * 1.2);
  vec3 p = n + uAxis * (aV * uLen) + side * (aU * w);
  vUv = vec2(aU, aV);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`

const PLUME_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCol0;
uniform vec3 uCol1;
uniform float uPower;
uniform float uTime;
varying vec2 vUv;
void main() {
  float x = abs(vUv.x);
  float v = vUv.y;
  float core = (1.0 - x) * (1.0 - x);
  float fade = pow(1.0 - v, 1.8);
  float flick = 0.85 + 0.15 * sin(uTime * 40.0 + v * 14.0);
  float a = core * fade * uPower * flick * 0.8;
  gl_FragColor = vec4(mix(uCol0, uCol1, smoothstep(0.0, 0.7, v)) * a * 1.6, a);
}`

const TRAIL_VERT = /* glsl */ `
attribute float aA;
varying float vA;
void main() {
  vA = aA;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`

const TRAIL_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uC0;
uniform vec3 uC1;
uniform float uPower;
varying float vA;
void main() {
  gl_FragColor = vec4(mix(uC0, uC1, 1.0 - vA), vA * uPower);
}`

function additive(vert: string, frag: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vert,
    fragmentShader: frag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
}

/** A low-poly shuttle built from primitives: lathe hull, delta wing, canted fins, three nacelles. */
function buildModel() {
  const hull = new THREE.MeshStandardMaterial({ color: '#e4eaf7', metalness: 0.5, roughness: 0.28 })
  const trim = new THREE.MeshStandardMaterial({ color: '#8d9ac0', metalness: 0.75, roughness: 0.32 })
  const glass = new THREE.MeshStandardMaterial({
    color: '#0a1c40',
    metalness: 0.9,
    roughness: 0.06,
    emissive: '#1a5bd8',
    emissiveIntensity: 0.3,
  })
  const ring = new THREE.MeshStandardMaterial({ color: '#3d8bff', emissive: '#3d8bff', emissiveIntensity: 2.2 })
  const hot = new THREE.MeshBasicMaterial({ color: '#d6f1ff' })
  const model = new THREE.Group()

  const profile = [[0, 0], [0.26, 0.1], [0.42, 0.5], [0.48, 1.05], [0.44, 1.6], [0.32, 2.15], [0.14, 2.65], [0, 2.92]]
    .map(([x, y]) => new THREE.Vector2(x, y))
  const bodyGeo = new THREE.LatheGeometry(profile, 48)
  bodyGeo.rotateX(Math.PI / 2)
  bodyGeo.scale(0.92, 0.5, 1)
  bodyGeo.translate(0, 0, -1.3)
  bodyGeo.computeVertexNormals()
  model.add(new THREE.Mesh(bodyGeo, hull))

  const wingShape = new THREE.Shape()
  wingShape.moveTo(-1.62, -0.3)
  wingShape.lineTo(-0.34, 0.62)
  wingShape.quadraticCurveTo(0, 0.78, 0.34, 0.62)
  wingShape.lineTo(1.62, -0.3)
  wingShape.lineTo(1.7, -0.6)
  wingShape.quadraticCurveTo(0.9, -0.72, 0.5, -0.98)
  wingShape.lineTo(-0.5, -0.98)
  wingShape.quadraticCurveTo(-0.9, -0.72, -1.7, -0.6)
  wingShape.closePath()
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 2 })
  wingGeo.rotateX(Math.PI / 2)
  wingGeo.translate(0, 0.035, -0.95)
  model.add(new THREE.Mesh(wingGeo, trim))

  const finShape = new THREE.Shape()
  finShape.moveTo(0, 0)
  finShape.lineTo(-0.75, 0.62)
  finShape.lineTo(-1.05, 0.6)
  finShape.lineTo(-1.15, 0)
  finShape.closePath()
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.05, bevelEnabled: false })
  finGeo.rotateY(-Math.PI / 2)
  finGeo.translate(0, 0.06, -0.55)
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(finGeo, hull)
    fin.position.x = side * 0.3
    fin.rotation.z = side * 0.5
    model.add(fin)
  }

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.26, 32, 20), glass)
  canopy.scale.set(1, 0.6, 2.0)
  canopy.position.set(0, 0.2, 0.45)
  model.add(canopy)

  const nacelleGeo = new THREE.CylinderGeometry(0.17, 0.2, 0.5, 24)
  nacelleGeo.rotateX(Math.PI / 2)
  const ringGeo = new THREE.TorusGeometry(0.205, 0.022, 10, 32)
  const discGeo = new THREE.CircleGeometry(0.15, 24)
  discGeo.rotateY(Math.PI)
  const nacelles: [number, number, number][] = [[-0.52, -0.02, -1.75], [0.52, -0.02, -1.75], [0, 0, -1.66]]
  for (const [x, y, z] of nacelles) {
    const n = new THREE.Mesh(nacelleGeo, trim)
    n.position.set(x, y, z)
    const r = new THREE.Mesh(ringGeo, ring)
    r.position.set(x, y, z + 0.24)
    const d = new THREE.Mesh(discGeo, hot)
    d.position.set(x, y, z - 0.25)
    model.add(n, r, d)
  }
  return model
}

export class Ship {
  /** World pose and scale; +Z is the nose. */
  readonly group = new THREE.Group()
  readonly model = buildModel()
  /** 0 = idle glow, 1 = full burn. */
  throttle = 0
  warp = 0

  private readonly plume: THREE.Mesh
  private readonly plumeMat: THREE.ShaderMaterial
  private readonly trail: THREE.Mesh
  private readonly trailMat: THREE.ShaderMaterial
  private readonly trailPos: THREE.BufferAttribute
  private readonly trailA: THREE.BufferAttribute
  private readonly history: THREE.Vector3[]
  private readonly light: THREE.PointLight
  private readonly axis = new THREE.Vector3()
  private readonly nozzles = NOZZLES.map((n) => n.clone())
  private readonly tmp = new THREE.Vector3()
  private readonly tmp2 = new THREE.Vector3()
  private readonly tmp3 = new THREE.Vector3()

  constructor() {
    this.group.add(this.model)
    this.light = new THREE.PointLight('#58a6ff', 0, 16, 2)
    this.light.position.set(0, 0, -2.6)
    this.group.add(this.light)

    // plume and trail live in world space so they can face the camera
    const quad = new THREE.BufferGeometry()
    const pos: number[] = []
    const idx: number[] = []
    const uu: number[] = []
    const vv: number[] = []
    for (let i = 0; i < 3; i++) {
      const b = i * 4
      pos.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
      uu.push(-1, 1, -1, 1)
      vv.push(0, 0, 1, 1)
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3)
    }
    const ai: number[] = []
    for (let i = 0; i < 3; i++) ai.push(i, i, i, i)
    quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3))
    quad.setAttribute('aIdx', new THREE.BufferAttribute(new Float32Array(ai), 1))
    quad.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(uu), 1))
    quad.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(vv), 1))
    quad.setIndex(idx)
    this.plumeMat = additive(PLUME_VERT, PLUME_FRAG, {
      uAxis: { value: new THREE.Vector3(0, 0, -1) },
      uNozzle: { value: this.nozzles },
      uCam: { value: new THREE.Vector3() },
      uLen: { value: 0 },
      uWidth: { value: 0 },
      uPower: { value: 0 },
      uTime: { value: 0 },
      uCol0: { value: new THREE.Color('#e6f6ff') },
      uCol1: { value: new THREE.Color('#4d7dff') },
    })
    this.plume = new THREE.Mesh(quad, this.plumeMat)
    this.plume.frustumCulled = false
    this.plume.renderOrder = 6

    const ribbon = new THREE.BufferGeometry()
    this.trailPos = new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3)
    this.trailA = new THREE.BufferAttribute(new Float32Array(TRAIL * 2), 1)
    ribbon.setAttribute('position', this.trailPos)
    ribbon.setAttribute('aA', this.trailA)
    const tri: number[] = []
    for (let i = 0; i < TRAIL - 1; i++) {
      const a = i * 2
      tri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    ribbon.setIndex(tri)
    this.trailMat = additive(TRAIL_VERT, TRAIL_FRAG, {
      uC0: { value: new THREE.Color('#bfe4ff') },
      uC1: { value: new THREE.Color('#7a5cff') },
      uPower: { value: 0 },
    })
    this.trail = new THREE.Mesh(ribbon, this.trailMat)
    this.trail.frustumCulled = false
    this.trail.renderOrder = 5
    this.history = Array.from({ length: TRAIL }, () => new THREE.Vector3())
  }

  addTo(scene: THREE.Scene) {
    scene.add(this.group, this.plume, this.trail)
  }

  removeFrom(scene: THREE.Scene) {
    scene.remove(this.group, this.plume, this.trail)
  }

  /** Call whenever the ship teleports so the trail does not stretch across the scene. */
  resetTrail() {
    this.group.updateMatrixWorld(true)
    this.tmp.copy(NOZZLES[2]).applyMatrix4(this.model.matrixWorld)
    for (const p of this.history) p.copy(this.tmp)
  }

  update(time: number, cameraPos: THREE.Vector3) {
    this.group.updateMatrixWorld(true)
    this.tmp3.set(0, 0, -1).applyQuaternion(this.group.quaternion)
    const k = this.group.scale.x
    const thr = this.throttle
    const u = this.plumeMat.uniforms
    ;(u.uNozzle.value as THREE.Vector3[]).forEach((n, i) => n.copy(NOZZLES[i]).applyMatrix4(this.model.matrixWorld))
    ;(u.uAxis.value as THREE.Vector3).copy(this.tmp3)
    ;(u.uCam.value as THREE.Vector3).copy(cameraPos)
    u.uLen.value = k * (0.3 + 1.1 * thr + 0.7 * this.warp)
    u.uWidth.value = k * (0.3 + 0.16 * thr)
    u.uPower.value = 0.1 + 0.9 * thr
    u.uTime.value = time
    this.plume.visible = thr > 0.001
    this.light.intensity = k * k * (5 + 34 * thr)

    // trail ribbon: shift history, then build a camera-facing strip that tapers with age
    const tail = this.history.pop()!
    tail.copy(NOZZLES[2]).applyMatrix4(this.model.matrixWorld)
    this.history.unshift(tail)
    const moved = tail.distanceToSquared(this.history[1]) > 1e-8
    const n = this.history.length
    for (let i = 0; i < n; i++) {
      const p = this.history[i]
      const prev = this.history[Math.max(i - 1, 0)]
      this.tmp.copy(prev).sub(p)
      if (this.tmp.lengthSq() < 1e-10) this.tmp.copy(this.tmp3).negate()
      this.tmp2.copy(p).sub(cameraPos)
      this.tmp.crossVectors(this.tmp, this.tmp2).normalize()
      const age = i / (n - 1)
      this.tmp.multiplyScalar(k * 0.24 * (1 - age))
      this.trailPos.setXYZ(i * 2, p.x + this.tmp.x, p.y + this.tmp.y, p.z + this.tmp.z)
      this.trailPos.setXYZ(i * 2 + 1, p.x - this.tmp.x, p.y - this.tmp.y, p.z - this.tmp.z)
      this.trailA.setX(i * 2, (1 - age) ** 1.6)
      this.trailA.setX(i * 2 + 1, (1 - age) ** 1.6)
    }
    this.trailPos.needsUpdate = true
    this.trailA.needsUpdate = true
    ;(this.trailMat.uniforms.uPower.value as number) = moved ? 0.55 * (0.25 + 0.75 * thr) : 0
    this.trail.visible = moved
  }

  dispose(scene: THREE.Scene) {
    this.removeFrom(scene)
    this.plume.geometry.dispose()
    this.plumeMat.dispose()
    this.trail.geometry.dispose()
    this.trailMat.dispose()
    this.model.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose()
        const m = o.material as THREE.Material
        m.dispose()
      }
    })
  }
}
