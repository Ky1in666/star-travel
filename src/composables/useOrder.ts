import { computed, reactive, ref } from 'vue'
import { gsap } from 'gsap'
import type { StarScene } from '../three/StarScene'
import { CAPTAINS, DEFAULT_DEST, EARTH, RIDE_TYPES, estimate, fmtKm, type Captain, type Dest } from '../lib/data'

export type Stage = 'idle' | 'hailing' | 'matched' | 'boarding' | 'trip' | 'arrived'
export type PickerMode = 'dest' | 'origin'

export interface Toast {
  id: number
  text: string
}

/** Length of the trip timeline in seconds at normal speed. */
const TRIP_DURATION = 19.6
/** Timeline positions (seconds) at which the turn-by-turn banner changes. */
const LEG_AT = [0, 2.6, 5.2, 9.6, 11.6, 14.8]
const HISTORY_KEY = 'star-travel:history'

function loadHistory(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter((id) => typeof id === 'string').slice(0, 4) : []
  } catch {
    return []
  }
}

/* ───────────────────────────── state ───────────────────────────── */

const stage = ref<Stage>('idle')
const origin = ref<Dest>(EARTH)
const destination = ref<Dest | null>(DEFAULT_DEST)
const rideId = ref('express')
const captain = ref<Captain | null>(null)
const hailCount = ref(0)
const etaText = ref('')
/** 0 → 1 while the captain is on the way, drives the approach bar. */
const etaProgress = ref(0)
const pickerOpen = ref(false)
const pickerMode = ref<PickerMode>('dest')
const bubbleId = ref<string | null>(null)
const showAllTypes = ref(false)
const theme = ref<'deep' | 'classic'>('deep')
const toasts = ref<Toast[]>([])
/** Opacity of the white jump flash and of the wormhole tunnel overlay. */
const flash = ref(0)
const wormhole = ref(0)
const history = ref<string[]>(loadHistory())

const trip = reactive({ remain: '', eta: '', warp: '1.0', pct: 0, boost: false, leg: 0 })
const summary = reactive({
  distance: '',
  duration: '',
  maxWarp: '',
  base: 0,
  distanceFee: 0,
  service: 0,
  discount: 0,
  total: 0,
  dust: 0,
  captain: null as Captain | null,
  dest: null as Dest | null,
})

const ride = computed(() => RIDE_TYPES.find((t) => t.id === rideId.value) ?? RIDE_TYPES[0])
const fare = computed(() => estimate(destination.value, rideId.value))
/** Stages where the search card and the map markers are shown. */
const mapMode = computed(() => stage.value === 'idle' || stage.value === 'hailing' || stage.value === 'matched')
const canEdit = computed(() => stage.value === 'idle')

/* ───────────────────────────── plumbing ───────────────────────────── */

let scene: StarScene | null = null
/** DOM markers register before the scene exists, so they are buffered here and replayed on bind. */
const overlays = new Map<string, HTMLElement>()
/** Bumped whenever a flow is cancelled; awaited steps check it before continuing. */
let flow = 0
let tripTl: gsap.core.Timeline | null = null
let hudTweens: gsap.core.Tween[] = []
let toastId = 0
let tripStart = 0
let maxWarp = 0
let lastHud = 0
let lastCaptain = -1

const live = (id: number) => flow === id
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function bind(s: StarScene) {
  scene = s
  for (const [id, el] of overlays) s.registerOverlay(id, el)
  s.setDestination(destination.value)
  s.onSkyTap = () => {
    bubbleId.value = null
  }
}

function toast(text: string) {
  const id = ++toastId
  toasts.value.push({ id, text })
  setTimeout(() => (toasts.value = toasts.value.filter((t) => t.id !== id)), 2800)
}

/** Vue renders the DOM markers; the scene positions them by id every frame. */
function overlay(id: string, el: HTMLElement | null) {
  if (el) overlays.set(id, el)
  else overlays.delete(id)
  scene?.registerOverlay(id, el)
}

function zoomBy(delta: number) {
  scene?.zoomBy(delta)
}

/** "Locate": frame the route, or the default view when there is none. */
function locate() {
  scene?.fitRoute(1.1)
}

function remember(id: string) {
  history.value = [id, ...history.value.filter((h) => h !== id)].slice(0, 4)
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.value))
  } catch {
    /* private mode: history simply does not persist */
  }
}

/* ───────────────────────────── choosing where to go ───────────────────────────── */

function openPicker(mode: PickerMode) {
  if (!canEdit.value) return
  pickerMode.value = mode
  pickerOpen.value = true
  bubbleId.value = null
}

function closePicker() {
  pickerOpen.value = false
}

function toggleBubble(id: string) {
  if (!canEdit.value) return
  bubbleId.value = bubbleId.value === id ? null : id
}

function chooseDest(dest: Dest) {
  if (!canEdit.value) return
  pickerOpen.value = false
  bubbleId.value = null
  if (dest.id === origin.value.id) {
    toast('出发地和目的地不能相同')
    return
  }
  destination.value = dest
  remember(dest.id)
  scene?.setDestination(dest)
  scene?.fitRoute()
}

function chooseOrigin(dest: Dest) {
  if (!canEdit.value) return
  pickerOpen.value = false
  if (dest.id === destination.value?.id) {
    toast('出发地和目的地不能相同')
    return
  }
  origin.value = dest
  scene?.setOrigin(dest)
  scene?.fitRoute()
}

function swap() {
  const dest = destination.value
  if (!canEdit.value || !dest) return
  if (!dest.canOrigin) {
    toast('恒星只能作为目的地')
    return
  }
  const prev = origin.value
  origin.value = dest
  destination.value = prev
  scene?.setOrigin(dest)
  scene?.setDestination(prev)
  scene?.fitRoute()
}

function setRide(id: string) {
  rideId.value = id
}

function toggleTheme() {
  theme.value = theme.value === 'deep' ? 'classic' : 'deep'
}

/* ───────────────────────────── hail → pickup → board ───────────────────────────── */

function cancel() {
  if (stage.value !== 'hailing' && stage.value !== 'matched') return
  flow++
  hudTweens.forEach((t) => t.kill())
  hudTweens = []
  stage.value = 'idle'
  captain.value = null
  etaText.value = ''
  etaProgress.value = 0
  scene?.setHail(0)
  scene?.recallShips()
  // no trip in progress any more, so go back to the full chart rather than framing a route
  scene?.resetView()
  toast('已取消呼叫')
}

async function callRide() {
  const s = scene
  if (!s || stage.value !== 'idle' || !destination.value) return
  const id = ++flow
  const dest = destination.value
  bubbleId.value = null
  pickerOpen.value = false
  showAllTypes.value = false

  stage.value = 'hailing'
  hailCount.value = 0
  s.setHail(1)
  s.focusOrigin()
  s.lureShips()
  const count = { n: 0 }
  hudTweens = [
    gsap.to(count, { n: 23, duration: 2.4, ease: 'power1.in', onUpdate: () => (hailCount.value = Math.round(count.n)) }),
  ]
  await wait(2500)
  if (!live(id)) return

  // a captain accepts: the nearest ship turns towards the pickup point
  let idx = Math.floor(Math.random() * CAPTAINS.length)
  if (idx === lastCaptain) idx = (idx + 1) % CAPTAINS.length
  lastCaptain = idx
  captain.value = CAPTAINS[idx]
  stage.value = 'matched'
  const eta = { n: 12 }
  hudTweens = [
    gsap.to(eta, {
      n: 0,
      duration: 5.8,
      ease: 'power1.inOut',
      onUpdate: () => {
        etaText.value = `${Math.max(0, Math.ceil(eta.n))}秒`
        etaProgress.value = 1 - eta.n / 12
      },
    }),
  ]
  s.dispatchShip(5.8)
  await wait(5800)
  if (!live(id)) return

  stage.value = 'boarding'
  etaText.value = ''
  etaProgress.value = 1
  await wait(1700)
  if (!live(id)) return
  startTrip(dest)
}

/* ───────────────────────────── the flight ───────────────────────────── */

function pulseFlash(peak = 0.9) {
  gsap.killTweensOf(flash)
  gsap.to(flash, { value: peak, duration: 0.16, ease: 'power2.out' })
  gsap.to(flash, { value: 0, duration: 0.9, ease: 'power2.out', delay: 0.18 })
}

function updateHud() {
  const s = scene
  const dest = destination.value
  if (!s || !dest) return
  const now = performance.now()
  if (now - lastHud < 90) return
  lastHud = now
  const p = s.fx.p
  trip.remain = fmtKm(dest.km * (1 - p))
  const left = Math.max(0, TRIP_DURATION - (tripTl?.time() ?? 0)) / (tripTl?.timeScale() ?? 1)
  trip.eta = `${Math.ceil(left)}秒`
  const warpNow = 1 + 8.5 * s.fx.warp
  maxWarp = Math.max(maxWarp, warpNow)
  trip.warp = warpNow.toFixed(1)
  trip.pct = Math.round(p * 100)
  const leg = LEG_AT.reduce((acc, at, i) => ((tripTl?.time() ?? 0) >= at ? i : acc), 0)
  trip.leg = leg
}

function startTrip(dest: Dest) {
  const s = scene
  if (!s) return
  stage.value = 'trip'
  tripStart = performance.now()
  maxWarp = 0
  trip.leg = 0
  const fx = s.fx
  gsap.killTweensOf(fx)
  fx.p = fx.warp = fx.boost = 0
  pulseFlash()
  s.beginTrip()

  const tl = gsap.timeline({ onComplete: arrive })
  tl.to(fx, { p: 0.07, duration: 3.4, ease: 'power2.in' }, 0)
    .to(fx, { p: 0.84, duration: 11.6, ease: 'none' }, 3.4)
    .to(fx, { p: 1, duration: 4.6, ease: 'power3.out' }, 15.0)
    .to(fx, { warp: 1, duration: 2.0, ease: 'power2.in' }, 2.4)
    .to(fx, { warp: 0, duration: 2.6, ease: 'power2.out' }, 12.6)
    .call(() => {
      s.setAsteroids(true)
      s.meteorBurst()
    }, undefined, 5.2)
    .call(() => {
      s.setAsteroids(false)
      gsap.to(wormhole, { value: 1, duration: 0.7, ease: 'power2.in', overwrite: true })
    }, undefined, 9.6)
    .call(() => {
      gsap.to(wormhole, { value: 0, duration: 0.8, ease: 'power2.out', overwrite: true })
      pulseFlash(0.7)
    }, undefined, 11.6)
  tripTl = tl
  gsap.ticker.add(updateHud)
}

function arrive() {
  gsap.ticker.remove(updateHud)
  const s = scene
  const dest = destination.value
  if (!s || !dest) return
  stage.value = 'arrived'
  trip.leg = 5
  trip.pct = 100
  s.arrive()

  const total = fare.value
  const base = Math.max(8, Math.round(total * 0.2))
  const service = 6
  const discount = 10
  summary.dest = dest
  summary.captain = captain.value
  summary.distance = dest.kmText
  summary.duration = fmtDuration((performance.now() - tripStart) / 1000)
  summary.maxWarp = maxWarp.toFixed(1)
  summary.base = base
  summary.service = service
  summary.discount = discount
  summary.distanceFee = Math.max(0, total - base - service + discount)
  summary.total = total
  summary.dust = 50
}

function fmtDuration(seconds: number) {
  const s = Math.max(1, Math.round(seconds))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** Hold to boost: the flight runs faster and the star streaks stretch further. */
function setBoost(on: boolean) {
  const s = scene
  if (!s || stage.value !== 'trip' || !tripTl || trip.boost === on) return
  trip.boost = on
  gsap.to(s.fx, { boost: on ? 1 : 0, duration: 0.5, ease: 'power2.out', overwrite: 'auto' })
  gsap.to(tripTl, { timeScale: on ? 2.4 : 1, duration: 0.7, ease: 'power2.out', overwrite: true })
}

function newOrder() {
  flow++
  gsap.ticker.remove(updateHud)
  tripTl?.kill()
  tripTl = null
  gsap.killTweensOf(wormhole)
  wormhole.value = 0
  stage.value = 'idle'
  captain.value = null
  trip.boost = false
  scene?.endTrip()
}

/** Copy for the turn-by-turn banner of the current leg. */
function legText(index: number, dest: Dest | null, from: Dest) {
  const name = dest?.name ?? '目的地'
  switch (index) {
    case 0:
      return { main: '曲速引擎点火', sub: `驶离 ${from.name}${from.sub}` }
    case 1:
      return { main: `沿 ${from.name}—${name} 航道行驶`, sub: '正在加速至曲速' }
    case 2:
      return { main: '穿越 小行星带', sub: '偏导护盾已开启' }
    case 3:
      return { main: '前方进入 虫洞', sub: '请抓稳扶手' }
    case 4:
      return { main: `驶出虫洞，进入 ${name} 引力圈`, sub: '开始减速' }
    default:
      return { main: `即将到达 ${name}`, sub: '自动入轨停泊中' }
  }
}

export const order = {
  stage,
  origin,
  destination,
  rideId,
  ride,
  fare,
  captain,
  hailCount,
  etaText,
  etaProgress,
  pickerOpen,
  pickerMode,
  bubbleId,
  showAllTypes,
  theme,
  toasts,
  flash,
  wormhole,
  history,
  trip,
  summary,
  mapMode,
  canEdit,
  bind,
  overlay,
  zoomBy,
  locate,
  toast,
  openPicker,
  closePicker,
  toggleBubble,
  chooseDest,
  chooseOrigin,
  swap,
  setRide,
  toggleTheme,
  callRide,
  cancel,
  setBoost,
  newOrder,
  legText,
}
