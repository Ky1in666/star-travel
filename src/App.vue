<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { StarScene } from './three/StarScene'
import { order } from './composables/useOrder'
import TopBar from './components/TopBar.vue'
import SearchCard from './components/SearchCard.vue'
import MapControls from './components/MapControls.vue'
import PoiLayer from './components/PoiLayer.vue'
import ShipIcons from './components/ShipIcons.vue'
import FxLayer from './components/FxLayer.vue'
import BottomSheet from './components/BottomSheet.vue'
import DestinationPicker from './components/DestinationPicker.vue'
import ToastHost from './components/ToastHost.vue'
import SelectPanel from './components/SelectPanel.vue'
import HailingPanel from './components/HailingPanel.vue'
import CaptainPanel from './components/CaptainPanel.vue'
import TripTopBar from './components/TripTopBar.vue'
import TripPanel from './components/TripPanel.vue'
import BoostButton from './components/BoostButton.vue'
import ArrivedPanel from './components/ArrivedPanel.vue'

const canvasEl = ref<HTMLCanvasElement | null>(null)
const topEl = ref<HTMLElement | null>(null)
const glFailed = ref(false)
const stage = order.stage
const sheetGap = window.innerWidth >= 600 ? 28 : 16
let scene: StarScene | null = null
let idleSheetH = 212
let ro: ResizeObserver | null = null

/** Keep the scene's "map band" in sync with the space the top cards and the sheet leave free. */
function measure() {
  if (!scene || !topEl.value) return
  const bottom = Math.round(topEl.value.getBoundingClientRect().bottom)
  document.documentElement.style.setProperty('--top-h', `${bottom}px`)
  if (order.mapMode.value) scene.setBand(bottom + 16, window.innerHeight - idleSheetH - sheetGap)
}

function onSheetResize(height: number) {
  if (order.stage.value === 'idle') idleSheetH = height
  document.documentElement.style.setProperty('--sheet-h', `${height}px`)
  measure()
}

function resize() {
  if (!scene) return
  scene.setViewport(window.innerWidth, window.innerHeight, window.devicePixelRatio)
  nextTick(measure)
}

onMounted(() => {
  document.documentElement.dataset.theme = order.theme.value
  if (!canvasEl.value) return
  try {
    scene = new StarScene(canvasEl.value)
  } catch (err) {
    glFailed.value = true
    console.error('[star-travel] WebGL unavailable', err)
    order.toast('当前浏览器未开启 WebGL，星空无法显示')
    return
  }
  scene.setViewport(window.innerWidth, window.innerHeight, window.devicePixelRatio)
  order.bind(scene)
  if (import.meta.env.DEV) (window as unknown as { __star: StarScene | null }).__star = scene
  nextTick(() => {
    measure()
    // open on the full chart, every planet in view; choosing a destination frames the route
    scene?.resetView(1.6)
  })
  ro = new ResizeObserver(resize)
  ro.observe(document.documentElement)
})

onBeforeUnmount(() => {
  ro?.disconnect()
  scene?.dispose()
})

watch(
  () => order.theme.value,
  (t) => (document.documentElement.dataset.theme = t),
)
watch(stage, () => nextTick(measure))
</script>

<template>
  <div class="app" :class="{ 'is-trip': !order.mapMode.value }">
    <canvas ref="canvasEl" class="scene" />
    <div v-if="glFailed" class="scene-fallback" />
    <div class="overlays">
      <template v-if="!glFailed">
        <PoiLayer />
        <ShipIcons />
      </template>
    </div>
    <FxLayer />
    <div ref="topEl" class="topstack">
      <TopBar v-if="order.mapMode.value" />
      <Transition name="drop">
        <SearchCard v-if="order.mapMode.value" />
      </Transition>
      <Transition name="drop">
        <TripTopBar v-if="stage === 'boarding' || stage === 'trip'" />
      </Transition>
    </div>
    <MapControls v-if="order.mapMode.value && !glFailed" />
    <BoostButton v-if="stage === 'trip'" />
    <BottomSheet @resize="onSheetResize">
      <SelectPanel v-if="stage === 'idle'" key="idle" />
      <HailingPanel v-else-if="stage === 'hailing'" key="hailing" />
      <CaptainPanel v-else-if="stage === 'matched' || stage === 'boarding'" key="captain" />
      <TripPanel v-else-if="stage === 'trip'" key="trip" />
      <ArrivedPanel v-else key="arrived" />
    </BottomSheet>
    <DestinationPicker v-if="!glFailed" />
    <ToastHost />
  </div>
</template>

<style scoped>
.app {
  position: fixed;
  inset: 0;
  overflow: hidden;
}

.scene {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
}

.app:not(.is-trip) .scene:active {
  cursor: grabbing;
}

.app.is-trip .scene {
  cursor: default;
}

.scene-fallback {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(120% 80% at 72% 8%, #2a2a7a 0%, transparent 55%),
    radial-gradient(90% 70% at 8% 92%, #4a2a8a 0%, transparent 60%),
    #07081a;
}

.overlays {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}

.topstack {
  position: absolute;
  top: 0;
  left: 50%;
  z-index: 6;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(100%, var(--col-w));
  padding: calc(env(safe-area-inset-top, 0px) + 10px) 10px 0;
  transform: translateX(-50%);
}
</style>
