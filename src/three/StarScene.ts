import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import gsap from 'gsap'
import { DESTS, EARTH, type Dest } from '../lib/data'
import { CATALOG, DSOS, SKY_RADIUS, SkyFrame } from '../lib/sky'
import { AsteroidField, WarpFx } from './warp'
import { CameraRig } from './cameraRig'
import { NebulaPass, createBackdrop } from './background'
import { createNoiseTexture } from './noise'
import { createPlanet, createStarOrb, setOrbIntensity, type BodyKind, type Planet } from './planets'
import { RippleRings } from './rings'
import { RouteLine } from './route'
import { Ship } from './ship'
import { StarField } from './stars'
import { clamp, damp, hashString, smoothstep } from './util'

const DEG = Math.PI / 180
const UP = new THREE.Vector3(0, 1, 0)
/** Sunlight comes from over the viewer's left shoulder, so every planet shows a lit face. */
const LIGHT = new THREE.Vector3(-0.55, 0.45, 0.72).normalize()
const DOLLY_MIN = -34
const DOLLY_MAX = 46
const YAW_MAX = 0.62
const PITCH_MAX = 0.5
const SHIP_HOMES: [number, number][] = [
  [0.17, -0.46],
  [-0.24, -0.76],
  [0.46, -0.2],
  [-0.18, -0.02],
  [0.36, 0.2],
]

/** Values the ride-hailing flow tweens; the scene reads them every frame. */
export interface FxState {
  /** Ship position along the route, 0..1. */
  p: number
  /** Warp strength the scene eases towards, 0..1. */
  warp: number
  /** Hold-to-boost, 0..1. */
  boost: number
  /** 0 = idle beacon, 1 = hailing. */
  hail: number
}

interface PlanetNode {
  dest: Dest
  planet: Planet
  pos: THREE.Vector3
  radius: number
}

interface Anchor {
  id: string
  world: THREE.Vector3
  /** World radius for planets, 0 for points. */
  radius: number
  /** 0 always drawn; higher levels hide when they collide with a higher level. */
  priority: number
  /** Only drawn once the camera has dollied in this far; -Infinity means always. */
  minDolly: number
  /** How the label is laid out around its anchor, for collision tests. */
  kind: 'poi' | 'star' | 'side' | 'below'
  side?: 'r' | 'l' | 'b'
}

type ShipState = 'idle' | 'pickup' | 'return'

interface Ship2d {
  home: [number, number]
  phase: number
  nx: number
  ny: number
  heading: number
  state: ShipState
  t: number
  from: [number, number]
  duration: number
  /** How far along the approach a ship is allowed to go, 0..1. */
  cap: number
}

/** Axis-aligned rectangle in css pixels. */
interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

const overlaps = (a: Box, b: Box, pad: number) =>
  a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/**
 * The whole 3D scene: the celestial dome, the planet layer laid out like a map, the route,
 * the 2D ship markers, and the chase-cam flight. Vue owns the DOM markers; the scene only
 * writes their transforms.
 */
export class StarScene {
  readonly fx: FxState = { p: 0, warp: 0, boost: 0, hail: 0 }
  readonly rig = new CameraRig()
  /** Fired when the sky itself (not a marker or panel) is tapped. */
  onSkyTap: (() => void) | null = null

  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly frame = new SkyFrame()
  private last = performance.now()
  private readonly camera = this.rig.camera
  private raf = 0
  private time = 0
  private warp = 0
  private hail = 0
  private mode: 'map' | 'trip' = 'map'
  private width = 1
  private height = 1
  private dpr = 1
  private bandTop = 0
  private bandBottom = 0
  private layoutW = 1
  private bandCenterY = 0

  private readonly overlays = new Map<string, HTMLElement>()
  /** Cached label sizes; re-read every couple of seconds since text and pill states change. */
  private readonly sizes = new WeakMap<HTMLElement, { w: number; h: number; at: number }>()
  private anchors: Anchor[] = []
  private readonly planets = new Map<string, PlanetNode>()
  private ships: Ship2d[] = []
  private origin: Dest = EARTH
  private destination: Dest | null = null

  private readonly nebula: NebulaPass
  private readonly stars: StarField
  private readonly route = new RouteLine()
  private readonly rings = new RippleRings()
  private readonly warpFx: WarpFx
  private readonly asteroids = new AsteroidField()
  private readonly orb: Planet
  private ship: Ship | null = null

  private pathLen = 1
  private refSpeed = 1
  private prevP = 0
  private speed = 0
  private roll = 0
  private arrived = false
  private arrivedAt = 0
  private readonly chase = { back: 7.4, height: 3.4 }
  private readonly shipPos = new THREE.Vector3()
  private readonly tan = new THREE.Vector3()
  private readonly tan2 = new THREE.Vector3()
  private readonly look = new THREE.Vector3()
  private readonly camPos = new THREE.Vector3()
  private readonly camLook = new THREE.Vector3()
  private readonly goalPos = new THREE.Vector3()
  private readonly goalLook = new THREE.Vector3()
  private readonly m4 = new THREE.Matrix4()
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private readonly fwd = new THREE.Vector3()
  private readonly right = new THREE.Vector3()
  private readonly upv = new THREE.Vector3()
  private readonly v1 = new THREE.Vector3()
  private readonly v2 = new THREE.Vector3()
  private readonly size = new THREE.Vector2()
  private sx = 0
  private sy = 0
  private depth = 1

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x02030c, 1)
    this.scene.add(this.camera)

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.9
    pmrem.dispose()

    const key = new THREE.DirectionalLight('#ffffff', 2.4)
    key.position.set(-4, 6, 5)
    const fill = new THREE.DirectionalLight('#5f7bff', 0.9)
    fill.position.set(5, -3, 3)
    const rim = new THREE.DirectionalLight('#c07bff', 1.6)
    rim.position.set(2, 3, -8)
    this.scene.add(new THREE.AmbientLight('#404a80', 0.5), key, fill, rim)

    this.nebula = new NebulaPass(createNoiseTexture(), this.frame)
    this.scene.add(createBackdrop(this.nebula.target.texture))
    this.stars = new StarField(this.frame)
    this.scene.add(this.stars.group, this.route.group, this.rings.mesh)
    this.warpFx = new WarpFx(this.frame)
    this.camera.add(this.warpFx.group, this.asteroids.mesh)

    for (const dest of DESTS) {
      if (!dest.map) continue
      const planet = createPlanet(dest.body as BodyKind, 1, LIGHT)
      this.scene.add(planet.group)
      this.planets.set(dest.id, { dest, planet, pos: new THREE.Vector3(), radius: 1 })
    }
    this.orb = createStarOrb('#bcd4ff')
    this.scene.add(this.orb.group)
    this.buildAnchors()

    this.ships = SHIP_HOMES.map((home, i) => ({
      home,
      phase: i * 1.7 + 0.4,
      nx: home[0],
      ny: home[1],
      heading: 0,
      state: 'idle',
      t: 0,
      from: [home[0], home[1]],
      duration: 5.6,
      cap: 1,
    }))
    this.bindInput(canvas)
    this.raf = requestAnimationFrame(this.tick)
  }

  /* ───────────────────────────── public API ───────────────────────────── */

  registerOverlay(id: string, el: HTMLElement | null) {
    if (el) this.overlays.set(id, el)
    else this.overlays.delete(id)
  }

  setViewport(width: number, height: number, dpr: number) {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.dpr = Math.min(dpr || 1, 2)
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(this.width, this.height, false)
    this.renderer.getDrawingBufferSize(this.size)
    this.nebula.setSize(this.size.x, this.size.y)
    this.layout()
  }

  /** Vertical span (css px from the top) that is not covered by the search card or the bottom sheet. */
  setBand(top: number, bottom: number) {
    this.bandTop = top
    this.bandBottom = Math.max(bottom, top + 120)
    this.layout()
  }

  /** Snap the camera back to the default framing. */
  resetView(duration = 1.1) {
    gsap.to(this.rig, { tyaw: 0, tpitch: 0, tdolly: 0, duration, ease: 'power3.inOut', overwrite: 'auto' })
  }

  /** Frame the whole route inside the visible band, zooming in as far as it allows. */
  fitRoute(duration = 1.3) {
    const curve = this.route.curve
    if (!curve) return this.resetView(duration)
    const a = curve.getPointAt(0, new THREE.Vector3())
    const b = curve.getPointAt(1, new THREE.Vector3())
    const c = a.clone().add(b).multiplyScalar(0.5)
    const yaw = clamp(Math.atan2(-c.x, -c.z), -YAW_MAX, YAW_MAX)
    const pitch = clamp(Math.asin(c.y / c.length()) - this.bandOffset(), -PITCH_MAX, PITCH_MAX)
    const fits = (dolly: number) => this.poseFits([a, b], yaw, pitch, dolly)
    // the framing only gets tighter as the camera moves in, so a bisection finds its limit
    const bisect = (lo: number, hi: number) => {
      for (let i = 0; i < 16; i++) {
        const mid = (lo + hi) / 2
        if (fits(mid)) lo = mid
        else hi = mid
      }
      return lo
    }
    let dolly: number
    if (fits(0)) dolly = fits(DOLLY_MAX) ? DOLLY_MAX : bisect(0, DOLLY_MAX)
    else dolly = fits(DOLLY_MIN) ? bisect(DOLLY_MIN, 0) : DOLLY_MIN
    gsap.to(this.rig, { tyaw: yaw, tpitch: pitch, tdolly: dolly, duration, ease: 'power3.inOut', overwrite: 'auto' })
  }

  /** Zoom in on the pickup point while the captain is on the way. */
  focusOrigin(duration = 1.3) {
    const node = this.planets.get(this.origin.id)
    if (!node?.dest.map) return
    const yaw = clamp(Math.atan2(-node.pos.x, -node.pos.z), -YAW_MAX, YAW_MAX)
    const pitch = clamp(Math.asin(node.pos.y / node.pos.length()) - this.bandOffset(), -PITCH_MAX, PITCH_MAX)
    const dolly = node.dest.map.depth * (1 - 1 / 1.7)
    gsap.to(this.rig, { tyaw: yaw, tpitch: pitch, tdolly: dolly, duration, ease: 'power3.inOut', overwrite: 'auto' })
  }

  zoomBy(delta: number) {
    this.rig.tdolly = clamp(this.rig.tdolly + delta, DOLLY_MIN, DOLLY_MAX)
  }

  setOrigin(dest: Dest) {
    if (this.mode !== 'map') return
    this.origin = dest
    const node = this.planets.get(dest.id)
    if (node) this.rings.mesh.position.copy(node.pos).add(new THREE.Vector3(0, 0, node.radius * 0.6))
    this.rebuildRoute(true)
  }

  setDestination(dest: Dest | null) {
    if (this.mode !== 'map') return
    this.destination = dest
    this.rebuildRoute(true)
  }

  setHail(v: number) {
    this.fx.hail = v
  }

  /** Hailing: every idle ship starts curving towards the pickup point, so the map shows them answering. */
  lureShips() {
    if (this.mode !== 'map') return
    this.ships.forEach((s, i) => {
      if (s.state !== 'idle') return
      s.state = 'pickup'
      s.t = 0
      // they only close part of the gap until one of them is actually chosen
      s.cap = 0.34
      s.duration = 7 + i * 0.6
      s.from = [s.nx, s.ny]
    })
  }

  /** Send the nearest idle ship to the pickup point along a curved approach; the rest turn back. */
  dispatchShip(duration = 5.6) {
    const s = this.ships[0]
    if (!s) return
    const fresh = s.state !== 'pickup'
    if (fresh) {
      s.from = [s.nx, s.ny]
      s.t = 0
    }
    s.state = 'pickup'
    s.cap = 1
    // a ship already on its way keeps its curve but arrives in the announced time
    s.duration = duration / (1 - s.t)
    this.recallShips(s)
  }

  recallShips(except?: Ship2d) {
    for (const s of this.ships) {
      if (s !== except && s.state === 'pickup') s.state = 'return'
    }
  }

  setAsteroids(on: boolean) {
    this.asteroids.set(on)
  }

  meteorBurst() {
    this.stars.meteorBurst(this.time)
  }

  /** Hand the camera to the chase rig and launch the ship from the pickup point. */
  beginTrip() {
    const curve = this.route.curve
    if (!curve || this.mode === 'trip') return
    this.mode = 'trip'
    this.arrived = false
    this.fx.p = this.prevP = this.speed = this.roll = 0
    gsap.killTweensOf(this.rig)
    this.route.setFlight(true)

    const ship = new Ship()
    ship.group.scale.setScalar((this.chase.back / 7.4) * 0.6)
    ship.addTo(this.scene)
    this.ship = ship
    curve.getPointAt(0, this.shipPos)
    curve.getTangentAt(0, this.tan)
    ship.group.position.copy(this.shipPos)
    ship.group.lookAt(this.look.copy(this.shipPos).add(this.tan))
    ship.resetTrail()

    this.chaseGoal()
    this.camPos.copy(this.goalPos)
    this.camLook.copy(this.goalLook)
    this.smoothChase(1)
    this.rig.followTarget = 1
    this.rings.mesh.visible = false
  }

  /** The ship has docked; the camera starts a slow drift around it. */
  arrive() {
    this.arrived = true
    this.arrivedAt = this.time
  }

  /** Fly back out to the map and clear the ship. */
  endTrip() {
    if (this.mode !== 'trip') return
    this.mode = 'map'
    this.rig.followTarget = 0
    if (this.ship) {
      this.ship.dispose(this.scene)
      this.ship = null
    }
    this.fx.p = this.fx.warp = this.fx.boost = 0
    this.warp = 0
    this.asteroids.set(false)
    // the ships that gathered at the pickup point disperse again
    this.recallShips()
    setOrbIntensity(this.orb, 0)
    this.rings.mesh.visible = true
    this.route.setFlight(false)
    this.rebuildRoute(true)
    this.resetView(1.4)
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.route.dispose()
    this.rings.dispose()
    this.warpFx.dispose()
    this.asteroids.dispose()
    this.ship?.dispose(this.scene)
    this.nebula.dispose()
    for (const n of this.planets.values()) n.planet.dispose()
    this.orb.dispose()
    this.renderer.dispose()
  }

  /* ───────────────────────────── layout ───────────────────────────── */

  private buildAnchors() {
    this.anchors = []
    const always = Number.NEGATIVE_INFINITY
    for (const node of this.planets.values()) {
      this.anchors.push({ id: `poi:${node.dest.id}`, world: node.pos, radius: node.radius, priority: 0, minDolly: always, kind: 'poi' })
    }
    const dome = (ra: number, dec: number) => this.frame.dir(ra, dec).multiplyScalar(SKY_RADIUS)
    for (const dest of DESTS) {
      if (dest.sky) this.anchors.push({ id: `star:${dest.id}`, world: dome(dest.sky.ra, dest.sky.dec), radius: 0, priority: 0, minDolly: always, kind: 'star' })
    }
    for (const s of CATALOG) {
      if (s.name) this.anchors.push({ id: `label:${s.key}`, world: dome(s.ra, s.dec), radius: 0, priority: 2, minDolly: always, kind: 'side', side: s.side ?? 'r' })
    }
    for (const d of DSOS) {
      this.anchors.push({ id: `dso:${d.id}`, world: dome(d.ra, d.dec), radius: 0, priority: 3, minDolly: 14, kind: 'below' })
    }
  }

  private layout() {
    this.camera.aspect = this.width / this.height
    this.rig.baseFov = this.camera.aspect < 0.8 ? 74 : this.camera.aspect < 1.3 ? 66 : 58
    this.camera.fov = this.rig.baseFov
    this.camera.updateProjectionMatrix()
    this.layoutW = Math.min(this.width - 24, 1040)
    this.bandCenterY = (this.bandTop + this.bandBottom) / 2
    const sizeK = clamp(this.height / 900, 0.72, 1.25) ** 0.6
    for (const node of this.planets.values()) {
      const m = node.dest.map
      if (!m) continue
      this.bandToWorld(m.x, m.y, m.depth, node.pos)
      node.radius = ((node.dest.px * sizeK) / 2) * this.rig.worldPerPixel(this.height, m.depth)
      node.planet.setRadius(node.radius)
      node.planet.group.position.copy(node.pos)
    }
    const origin = this.planets.get(this.origin.id)
    if (origin) {
      this.rings.mesh.position.copy(origin.pos).add(this.v1.set(0, 0, origin.radius * 0.6))
      this.rings.mesh.scale.setScalar(origin.radius * 5.5)
    }
    if (this.mode === 'map' && this.destination) this.rebuildRoute(false)
  }

  /** Normalised map coordinates (x/y in -1..1 across the visible band) to world space at a depth. */
  private bandToWorld(nx: number, ny: number, depth: number, out: THREE.Vector3) {
    const X = ((this.width / 2 + nx * (this.layoutW / 2)) / this.width) * 2 - 1
    const Y = 1 - ((this.bandCenterY - ny * ((this.bandBottom - this.bandTop) / 2)) / this.height) * 2
    const tanY = Math.tan((this.rig.baseFov * Math.PI) / 360)
    return out.set(X * tanY * this.camera.aspect * depth, Y * tanY * depth, -depth)
  }

  private bandOffset() {
    return Math.atan(2 * (0.5 - this.bandCenterY / this.height) * Math.tan((this.rig.baseFov * Math.PI) / 360))
  }

  private rebuildRoute(animate: boolean) {
    const node = this.planets.get(this.origin.id)
    const dest = this.destination
    if (!node || !dest) {
      this.route.clear()
      setOrbIntensity(this.orb, 0)
      return
    }
    const A = node.pos.clone().add(new THREE.Vector3(0, node.radius * 1.3, node.radius * 1.7))
    const target = this.planets.get(dest.id)
    let B: THREE.Vector3
    let destR: number
    if (target) {
      destR = target.radius
      // dock on the near side of the planet, coming in almost horizontally
      const from = A.clone().sub(target.pos)
      from.y *= 0.4
      from.normalize()
      B = target.pos.clone().addScaledVector(from, destR * 2.9)
      setOrbIntensity(this.orb, 0)
    } else if (dest.sky) {
      destR = 5
      const dir = this.frame.dir(dest.sky.ra, dest.sky.dec)
      // dock well short of the star itself, which stays a blazing disc ahead of the bow
      B = dir.clone().multiplyScalar(600)
      this.orb.group.position.copy(dir).multiplyScalar(800)
      this.orb.group.scale.setScalar(220)
      setOrbIntensity(this.orb, 0)
    } else return

    const len = A.distanceTo(B)
    const h = hashString(dest.id)
    const s1 = (0.6 + h * 0.9) * (h > 0.5 ? 1 : -1)
    const s2 = (0.5 + ((h * 7) % 1) * 0.8) * (h > 0.3 ? -1 : 1)
    const side = new THREE.Vector3().crossVectors(UP, B.clone().sub(A)).normalize()
    const m1 = A.clone().lerp(B, 0.34).addScaledVector(side, len * 0.13 * s1).addScaledVector(UP, len * 0.04)
    const m2 = A.clone().lerp(B, 0.68).addScaledVector(side, len * 0.11 * s2)
    const curve = new THREE.CatmullRomCurve3([A, m1, m2, B], false, 'centripetal')
    // the tube is 1.5 css px wide where it comes nearest to the camera, and widens with depth
    // so it stays that width on screen all the way out
    const radius = 1.5 * this.rig.worldPerPixel(this.height, Math.min(-A.z, -B.z))
    this.route.set(curve, radius)
    if (!animate) this.route.setDraw(1)
    this.pathLen = curve.getLength()
    // cruise covers 77% of the path in 11.6s; the ship's throttle is measured against that
    this.refSpeed = (this.pathLen * 0.77) / 11.6
    this.chase.back = clamp(destR * 1.25, 1.9, 7.4)
    this.chase.height = this.chase.back * 0.46
  }

  private poseFits(points: THREE.Vector3[], yaw: number, pitch: number, dolly: number) {
    this.euler.set(pitch, yaw, 0, 'YXZ')
    this.fwd.set(0, 0, -1).applyEuler(this.euler)
    this.right.set(1, 0, 0).applyEuler(this.euler)
    this.upv.set(0, 1, 0).applyEuler(this.euler)
    this.camPos.copy(this.fwd).multiplyScalar(dolly)
    const tanY = Math.tan((this.rig.baseFov * Math.PI) / 360)
    const tanX = tanY * this.camera.aspect
    const m = 46
    for (const p of points) {
      this.v1.copy(p).sub(this.camPos)
      const depth = this.v1.dot(this.fwd)
      if (depth < 2) return false
      const x = (0.5 + 0.5 * (this.v1.dot(this.right) / depth / tanX)) * this.width
      const y = (0.5 - 0.5 * (this.v1.dot(this.upv) / depth / tanY)) * this.height
      if (x < m || x > this.width - m || y < this.bandTop + m || y > this.bandBottom - m) return false
    }
    return true
  }

  /* ───────────────────────────── input ───────────────────────────── */

  private bindInput(canvas: HTMLCanvasElement) {
    const pointers = new Map<number, { x: number; y: number }>()
    let last: { x: number; y: number } | null = null
    let moved = 0
    let pinch = 0
    const distance = () => {
      const [a, b] = [...pointers.values()]
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const zoom = (dx: number, dy: number) => {
      const k = 0.0032 * (this.camera.fov / 58)
      this.rig.tyaw = clamp(this.rig.tyaw + dx * k, -YAW_MAX, YAW_MAX)
      this.rig.tpitch = clamp(this.rig.tpitch + dy * k, -PITCH_MAX, PITCH_MAX)
    }
    const active = () => this.mode === 'map' && this.rig.follow < 0.05

    canvas.addEventListener('pointerdown', (e) => {
      if (!active()) return
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 1) {
        last = { x: e.clientX, y: e.clientY }
        moved = 0
      } else {
        last = null
        pinch = distance()
      }
      gsap.killTweensOf(this.rig)
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size >= 2) {
        const d = distance()
        this.zoomBy((pinch - d) * 0.12)
        pinch = d
        return
      }
      if (!last) return
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      moved += Math.abs(dx) + Math.abs(dy)
      zoom(dx, dy)
      last = { x: e.clientX, y: e.clientY }
    })
    const release = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return
      if (pointers.size === 0) {
        if (moved < 6) this.onSkyTap?.()
        last = null
      } else if (pointers.size === 1) {
        last = { ...[...pointers.values()][0] }
      }
    }
    canvas.addEventListener('pointerup', release)
    canvas.addEventListener('pointercancel', release)
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        if (!active()) return
        this.zoomBy(e.deltaY * 0.03)
      },
      { passive: false },
    )
    canvas.addEventListener('dblclick', () => active() && this.zoomBy(14))
  }

  /* ───────────────────────────── frame loop ───────────────────────────── */

  private tick = () => {
    this.raf = requestAnimationFrame(this.tick)
    const now = performance.now()
    const dt = Math.min((now - this.last) / 1000, 0.05)
    this.last = now
    this.time += dt
    this.step(dt)
  }

  private step(dt: number) {
    const warpTarget = clamp(this.fx.warp + this.fx.boost * 0.5, 0, 1.4)
    this.warp += (warpTarget - this.warp) * damp(dt, 4)
    this.hail += (this.fx.hail - this.hail) * damp(dt, 3)
    this.rig.fovAdd = this.warp * 17 + this.fx.boost * 5
    this.rig.shake = this.warp * 0.55 + this.fx.boost * 0.35
    if (this.mode === 'trip') this.updateTrip(dt)
    this.rig.update(dt, this.time)

    const cam = this.camera
    const pxPerDeg = (this.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360))) * DEG
    this.stars.update(this.time, pxPerDeg, this.dpr, 0.26 + clamp(this.rig.dolly / 46, 0, 1) * 0.22)
    this.route.update(this.time, this.fx.p)
    this.warpFx.update(this.time, this.warp, this.fx.boost, cam)
    this.asteroids.update(dt)
    this.rings.setHail(this.hail)
    this.rings.update(dt, this.time, cam.quaternion)
    for (const n of this.planets.values()) n.planet.update(this.time, cam.position)
    this.orb.update(this.time, cam.position)
    this.ship?.update(this.time, cam.position)

    this.nebula.render(this.renderer, cam, this.time, this.warp)
    this.renderer.render(this.scene, cam)
    this.updateOverlays(dt)
  }

  /** Where the chase camera wants to be: behind and above the ship, rising for the docking
   *  approach, and drifting in a slow arc once arrived. */
  private chaseGoal() {
    const p = clamp(this.fx.p, 0, 1)
    const lift = smoothstep(0.86, 1, p)
    const back = this.chase.back * (1 + 0.35 * lift)
    const height = this.chase.height * (1 + 0.9 * lift)
    const orbit = this.arrived ? Math.sin((this.time - this.arrivedAt) * 0.22) * 0.6 : 0
    this.v1.copy(this.tan).negate().multiplyScalar(back)
    if (orbit !== 0) this.v1.applyAxisAngle(UP, orbit)
    this.goalPos.copy(this.shipPos).add(this.v1).addScaledVector(UP, height)
    this.goalLook.copy(this.shipPos).addScaledVector(this.tan, back * 1.25).addScaledVector(UP, height * 0.1)
    // aim below the ship so it rides in the clear band above the bottom sheet (which is taller
    // once the fare receipt is up)
    this.v2.copy(this.goalPos).sub(this.goalLook)
    this.goalLook.y -= this.v2.length() * (0.17 + 0.2 * lift)
  }

  private smoothChase(dt: number) {
    this.camPos.lerp(this.goalPos, damp(dt, 5.5))
    this.camLook.lerp(this.goalLook, damp(dt, 6.5))
    this.rig.followPos.copy(this.camPos)
    this.m4.lookAt(this.camPos, this.camLook, UP)
    this.rig.followQuat.setFromRotationMatrix(this.m4)
  }

  private updateTrip(dt: number) {
    const curve = this.route.curve
    const ship = this.ship
    if (!curve || !ship) return
    const p = clamp(this.fx.p, 0, 1)
    curve.getPointAt(p, this.shipPos)
    curve.getTangentAt(p, this.tan)
    curve.getTangentAt(Math.min(p + 0.02, 1), this.tan2)
    // lateral turn rate drives banking, but only once the ship is actually moving
    const turn = this.tan.x * this.tan2.z - this.tan.z * this.tan2.x
    this.roll += (clamp(-turn * 55, -0.65, 0.65) * ship.throttle - this.roll) * damp(dt, 4)
    ship.group.position.copy(this.shipPos)
    ship.group.lookAt(this.look.copy(this.shipPos).add(this.tan))
    ship.group.rotateZ(this.roll)

    const speed = Math.max(0, (p - this.prevP) / Math.max(dt, 1e-3)) * this.pathLen
    this.prevP = p
    this.speed += (speed - this.speed) * damp(dt, 6)
    ship.throttle = clamp(this.speed / this.refSpeed, 0, 1)
    ship.warp = this.warp

    this.chaseGoal()
    this.smoothChase(dt)
    if (this.destination?.sky) setOrbIntensity(this.orb, smoothstep(0.7, 0.96, p))
  }

  /* ───────────────────────────── DOM overlays ───────────────────────────── */

  /** Fills sx/sy/depth. Only touches v2, so callers may pass v1 as `world`. */
  private project(world: THREE.Vector3) {
    this.v2.copy(world).applyMatrix4(this.camera.matrixWorldInverse)
    if (this.v2.z > -0.1) return false
    this.depth = -this.v2.z
    this.v2.applyMatrix4(this.camera.projectionMatrix)
    this.sx = (this.v2.x * 0.5 + 0.5) * this.width
    this.sy = (0.5 - this.v2.y * 0.5) * this.height
    return true
  }

  private radiusPx(radius: number) {
    return ((radius / this.depth) / Math.tan((this.camera.fov * Math.PI) / 360)) * (this.height / 2)
  }

  /** Space left between the map band and the sheet. */
  private uiGap() {
    return this.height >= 600 ? 28 : 16
  }

  /** True when a circle of `r` px at the last projected point sits entirely under the cards or the sheet. */
  private underUi(r: number) {
    return this.sy + r < this.bandTop - 12 || this.sy - r > this.bandBottom + this.uiGap()
  }

  private updateOverlays(dt: number) {
    this.camera.updateMatrixWorld()
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert()
    const map = this.mode === 'map'
    const onScreen = (pad: number) =>
      this.sx > -pad && this.sx < this.width + pad && this.sy > -pad && this.sy < this.height + pad

    const rows: { el: HTMLElement; a: Anchor; x: number; y: number; r: number; w: number; h: number }[] = []
    for (const a of this.anchors) {
      const el = this.overlays.get(a.id)
      if (!el) continue
      const seen = map && this.rig.dolly >= a.minDolly && this.project(a.world) && onScreen(160)
      if (!seen || (a.kind === 'poi' && this.underUi(this.radiusPx(a.radius)))) {
        el.style.visibility = 'hidden'
        continue
      }
      const label = el.querySelector<HTMLElement>('.poi__label') ?? el
      let size = this.sizes.get(label)
      if (!size || this.time - size.at > 2) {
        size = { w: label.offsetWidth, h: label.offsetHeight, at: this.time }
        this.sizes.set(label, size)
      }
      rows.push({ el, a, x: this.sx, y: this.sy, r: a.radius > 0 ? this.radiusPx(a.radius) : 0, w: size.w, h: size.h })
    }

    // Greedy pass in priority order: planets and destination stars always win, star names
    // and deep-sky labels give way to anything already placed.
    // The top cards and the bottom sheet own their space first: nothing decorative sits under them.
    const placed: Box[] = []
    if (map) {
      placed.push({ x0: 0, y0: 0, x1: this.width, y1: this.bandTop - 16 })
      placed.push({ x0: 0, y0: this.bandBottom + this.uiGap(), x1: this.width, y1: this.height })
    }
    // the chosen star keeps its tag whatever it collides with; the other star tags give way like names do
    const destStar = this.destination ? `star:${this.destination.id}` : ''
    for (const row of rows) {
      const { x, y, r, w, h } = row
      let box: Box
      if (row.a.kind === 'poi') box = { x0: x - r - 6, y0: y - r - 6, x1: x + r + 6, y1: y + r + 6 + h }
      else if (row.a.kind === 'star') box = { x0: x - w / 2 - 4, y0: y - 10, x1: x + w / 2 + 4, y1: y + 13 + h }
      else if (row.a.kind === 'below') box = { x0: x - w / 2, y0: y + 8, x1: x + w / 2, y1: y + 10 + h }
      else if (row.a.side === 'l') box = { x0: x - 7 - w, y0: y + 6, x1: x - 3, y1: y + 8 + h }
      else box = { x0: x + 3, y0: y + 6, x1: x + 7 + w, y1: y + 8 + h }

      const must = row.a.priority === 0 && (row.a.kind !== 'star' || row.a.id === destStar)
      const show = must || !placed.some((b) => overlaps(b, box, 3))
      if (show) placed.push(box)
      row.el.style.visibility = show ? 'visible' : 'hidden'
      if (!show) continue
      row.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      if (row.a.kind === 'poi') row.el.style.setProperty('--r', `${Math.round(r)}px`)
    }

    // destination pin sits on top of the planet (or star) it belongs to
    const pin = this.overlays.get('pin:dest')
    if (pin) {
      const node = this.destination ? this.planets.get(this.destination.id) : undefined
      const world = node ? node.pos : this.destination?.sky ? this.anchors.find((a) => a.id === `star:${this.destination!.id}`)?.world : undefined
      if (map && world && this.project(world) && onScreen(40)) {
        const r = node ? this.radiusPx(node.radius) : 0
        pin.style.visibility = 'visible'
        pin.style.transform = `translate3d(${this.sx.toFixed(1)}px, ${(this.sy - r - 2).toFixed(1)}px, 0)`
      } else pin.style.visibility = 'hidden'
    }

    for (let i = 0; i < this.ships.length; i++) {
      const el = this.overlays.get(`ship:${i}`)
      if (!el) continue
      const s = this.ships[i]
      this.stepShip(s, map ? dt : 0, i)
      const node = this.planets.get(this.origin.id)
      const m = this.origin.map
      if (!map || !node || !m) {
        el.style.visibility = 'hidden'
        continue
      }
      // ships are laid out around the pickup point rather than the band, so a resizing
      // bottom sheet never slides them off the planet they are waiting near
      const depth = (m.depth ?? 80) + 3
      this.bandToWorld(m.x, m.y, depth, this.v2)
      const world = this.bandToWorld(s.nx, s.ny, depth, this.v1).sub(this.v2).add(node.pos)
      if (!this.project(world) || !onScreen(60)) {
        el.style.visibility = 'hidden'
        continue
      }
      el.style.visibility = 'visible'
      el.style.setProperty('--h', `${s.heading.toFixed(1)}deg`)
      el.style.transform = `translate3d(${this.sx.toFixed(1)}px, ${this.sy.toFixed(1)}px, 0) rotate(${s.heading.toFixed(1)}deg)`
    }
  }

  private stepShip(s: Ship2d, dt: number, index: number) {
    const t = this.time
    if (s.state === 'idle') {
      s.nx = s.home[0] + Math.sin(t * 0.11 + s.phase) * 0.03
      s.ny = s.home[1] + Math.cos(t * 0.08 + s.phase * 1.7) * 0.05
      const dx = 0.03 * 0.11 * Math.cos(t * 0.11 + s.phase)
      const dy = -0.05 * 0.08 * Math.sin(t * 0.08 + s.phase * 1.7)
      s.heading = (Math.atan2(dx, -dy) * 180) / Math.PI
      return
    }
    const m = this.origin.map
    const tx = (m?.x ?? 0) + 0.05
    const ty = (m?.y ?? -0.6) + 0.05
    const cx = (s.from[0] + tx) / 2 - (ty - s.from[1]) * 0.9
    const cy = (s.from[1] + ty) / 2 + (tx - s.from[0]) * 0.9
    if (s.state === 'pickup') s.t = Math.min(s.cap, s.t + dt / s.duration)
    else {
      s.t = Math.max(0, s.t - dt / 1.4)
      if (s.t === 0) {
        s.state = 'idle'
        s.home = SHIP_HOMES[index]
        return
      }
    }
    const u = 1 - easeInOut(s.t)
    const e = 1 - u
    s.nx = u * u * s.from[0] + 2 * u * e * cx + e * e * tx
    s.ny = u * u * s.from[1] + 2 * u * e * cy + e * e * ty
    let dx = 2 * u * (cx - s.from[0]) + 2 * e * (tx - cx)
    let dy = 2 * u * (cy - s.from[1]) + 2 * e * (ty - cy)
    if (s.state === 'return') {
      dx = -dx
      dy = -dy
    }
    s.heading = (Math.atan2(dx, -dy) * 180) / Math.PI
  }
}
