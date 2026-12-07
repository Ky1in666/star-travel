<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowUp, ChevronDown, CircleDashed, Flag, Gauge, Navigation, Sparkles, Volume2, VolumeX } from 'lucide-vue-next'
import { order } from '../composables/useOrder'

const trip = order.trip
const dest = order.destination
const origin = order.origin
const muted = ref(false)
/** One turn icon per leg of the flight, like a nav app's manoeuvre arrow. */
const ARROWS = [Navigation, ArrowUp, CircleDashed, Sparkles, Gauge, Flag]
const arrow = computed(() => ARROWS[Math.min(trip.leg, ARROWS.length - 1)])
const text = computed(() => order.legText(trip.leg, dest.value, origin.value))
const status = computed(() => {
  if (trip.leg === 0) return '正在驶离接驾点'
  if (trip.leg === 3) return '虫洞跃迁中'
  if (trip.leg >= 4) return '减速进近中'
  return `曲速航行 · 已完成 ${trip.pct}%`
})
</script>

<template>
  <div class="tripbar">
    <div class="tripbar__row">
      <button class="icon-btn" aria-label="收起行程信息" @click="order.toast('演示版本，行程信息始终展开')"><ChevronDown /></button>
      <div class="tripbar__title">
        <strong>前往 {{ dest?.name }}</strong>
        <span>{{ dest?.sub }}</span>
      </div>
      <button class="tripbar__more" @click="order.toast('更多操作为演示功能')">更多</button>
    </div>

    <div class="banner panel" role="status" aria-live="polite">
      <Transition name="arrow" mode="out-in">
        <div :key="trip.leg" class="banner__arrow"><component :is="arrow" /></div>
      </Transition>
      <Transition name="swap" mode="out-in">
        <div :key="trip.leg" class="banner__text">
          <strong>{{ text.main }}</strong>
          <span>{{ text.sub }}</span>
        </div>
      </Transition>
      <button class="icon-btn" :aria-label="muted ? '打开播报' : '关闭播报'" @click="muted = !muted">
        <Volume2 v-if="!muted" />
        <VolumeX v-else />
      </button>
    </div>

    <div class="tripbar__status"><i />{{ status }}</div>
  </div>
</template>

<style scoped>
.tripbar {
  display: grid;
  gap: 8px;
}

.tripbar__row {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 4px;
}

.tripbar__title {
  display: flex;
  flex: 1;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.tripbar__title strong {
  overflow: hidden;
  font-size: 17px;
  font-weight: 700;
  line-height: 22px;
  color: #fff;
  text-shadow: 0 1px 6px rgba(0, 0, 12, 0.85);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tripbar__title span {
  overflow: hidden;
  font-size: 13px;
  line-height: 18px;
  color: rgba(228, 235, 255, 0.82);
  text-shadow: 0 1px 6px rgba(0, 0, 12, 0.85);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tripbar__more {
  flex: none;
  padding: 6px 10px;
  font-size: 13px;
  line-height: 16px;
  color: rgba(235, 240, 255, 0.88);
  background: rgba(13, 16, 38, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
}

.banner {
  display: grid;
  grid-template-columns: 48px 1fr 32px;
  align-items: center;
  gap: 12px;
  min-height: 72px;
  padding: 8px 8px 8px 16px;
  border-radius: 14px;
}

.banner__arrow {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  color: var(--brand);
}

.banner__arrow svg {
  width: 44px;
  height: 44px;
  stroke-width: 2;
}

.banner__text {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.banner__text strong {
  overflow: hidden;
  font-size: 17px;
  font-weight: 600;
  line-height: 24px;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.banner__text span {
  font-size: 12px;
  line-height: 16px;
  color: var(--text-3);
}

.tripbar__status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  line-height: 16px;
  color: rgba(228, 235, 255, 0.82);
  text-shadow: 0 0 4px rgba(0, 0, 10, 0.95), 0 1px 2px rgba(0, 0, 10, 0.9);
}

.tripbar__status i {
  width: 6px;
  height: 6px;
  background: #5cf2a8;
  border-radius: 50%;
  box-shadow: 0 0 6px 1px rgba(92, 242, 168, 0.8);
  animation: live 1.4s ease-in-out infinite;
}

.arrow-enter-active,
.arrow-leave-active {
  transition:
    opacity 0.18s var(--ease-out),
    transform 0.18s var(--ease-out);
}

.arrow-enter-from {
  opacity: 0;
  transform: scale(0.6);
}

.arrow-leave-to {
  opacity: 0;
  transform: scale(1.4);
}

@keyframes live {
  50% {
    opacity: 0.35;
  }
}
</style>
