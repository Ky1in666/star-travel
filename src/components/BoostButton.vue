<script setup lang="ts">
import { computed } from 'vue'
import { Zap } from 'lucide-vue-next'
import { order } from '../composables/useOrder'

const boost = computed(() => order.trip.boost)

function down(e: PointerEvent) {
  // keep receiving the pointerup even if the finger slides off the dial
  try {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  } catch {
    /* synthetic or already-released pointer: the window listeners below still end the boost */
  }
  window.addEventListener('pointerup', up, { once: true })
  window.addEventListener('pointercancel', up, { once: true })
  order.setBoost(true)
}

function up() {
  order.setBoost(false)
}
</script>

<template>
  <button
    class="boost"
    :class="{ 'is-on': boost }"
    aria-label="按住加速曲速"
    :aria-pressed="boost"
    @pointerdown.prevent="down"
    @pointerup="up"
    @pointercancel="up"
    @lostpointercapture="up"
    @contextmenu.prevent
  >
    <i class="boost__ring" />
    <span class="boost__dial"><Zap /></span>
    <span class="boost__label">{{ boost ? '曲速加速中' : '按住加速' }}</span>
  </button>
</template>

<style scoped>
.boost {
  position: absolute;
  right: 12px;
  bottom: calc(var(--sheet-h) + 28px);
  z-index: 5;
  display: grid;
  justify-items: center;
  gap: 6px;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.boost__dial {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  color: var(--brand);
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 50%;
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  transition:
    color 0.2s,
    scale 0.2s var(--ease-out);
}

.boost__dial svg {
  width: 26px;
  height: 26px;
}

.boost__ring {
  position: absolute;
  top: 0;
  width: 64px;
  height: 64px;
  border: 2px solid var(--brand);
  border-radius: 50%;
  opacity: 0;
  pointer-events: none;
}

.boost.is-on .boost__dial {
  color: #fff;
  background: var(--grad-brand);
  scale: 0.94;
}

.boost.is-on .boost__ring {
  animation: burst 0.9s ease-out infinite;
}

.boost__label {
  padding: 2px 8px;
  font-size: 11px;
  line-height: 15px;
  color: rgba(238, 243, 255, 0.92);
  white-space: nowrap;
  background: rgba(13, 16, 38, 0.6);
  border-radius: 999px;
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
}

@keyframes burst {
  0% {
    opacity: 0.9;
    scale: 1;
  }
  100% {
    opacity: 0;
    scale: 1.7;
  }
}
</style>
