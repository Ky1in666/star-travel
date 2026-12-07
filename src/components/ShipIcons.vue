<script setup lang="ts">
import { computed, type ComponentPublicInstance } from 'vue'
import { order } from '../composables/useOrder'

const stage = order.stage
/** From the moment a captain accepts, ship 1 is theirs: it flies to the pickup point and the rest fade. */
const claimed = computed(() => stage.value === 'matched' || stage.value === 'boarding')
const boarding = computed(() => stage.value === 'boarding')

function reg(id: string, el: Element | ComponentPublicInstance | null) {
  order.overlay(id, el instanceof HTMLElement ? el : null)
}
</script>

<template>
  <div
    v-for="i in 5"
    :key="i"
    :ref="(el) => reg(`ship:${i - 1}`, el)"
    class="ship"
    :class="{ 'is-active': i === 1 && claimed, 'is-away': i !== 1 && claimed, 'is-boarding': boarding }"
    aria-hidden="true"
  >
    <svg viewBox="0 0 24 36" width="24" height="36">
      <path class="hull" d="M12 1C15 5.5 16.2 10.5 16.2 15.5L22 24.5L16 22.2L14.2 29H9.8L8 22.2L2 24.5L7.8 15.5C7.8 10.5 9 5.5 12 1Z" />
      <ellipse class="cockpit" cx="12" cy="11.5" rx="2" ry="3.6" />
      <path class="flame" d="M10.4 30.5L12 36L13.6 30.5Z" />
    </svg>
    <Transition name="tag">
      <span v-if="i === 1 && stage === 'matched'" class="ship__tag">已接单</span>
    </Transition>
  </div>
</template>

<style scoped>
.ship {
  position: absolute;
  top: 0;
  left: 0;
  margin: -18px 0 0 -12px;
  visibility: hidden;
  pointer-events: none;
  will-change: transform;
  transition:
    opacity 0.5s,
    scale 0.6s var(--ease-out);
}

.hull {
  fill: rgba(226, 236, 255, 0.96);
  stroke: rgba(61, 139, 255, 0.95);
  stroke-width: 1.2;
  stroke-linejoin: round;
}

.cockpit {
  fill: rgba(61, 139, 255, 0.7);
}

.flame {
  fill: #7ad9ff;
  transform-box: fill-box;
  transform-origin: top;
  animation: flicker 0.22s ease-in-out infinite alternate;
}

.ship.is-active .hull {
  fill: #fff;
  stroke: #fff;
}

.ship.is-active {
  filter: drop-shadow(0 3px 8px rgba(90, 160, 255, 0.95));
}

.ship.is-away {
  opacity: 0;
}

.ship.is-boarding {
  scale: 0.15;
  opacity: 0;
}

.ship__tag {
  position: absolute;
  top: -24px;
  left: 50%;
  padding: 2px 7px;
  font-size: 11px;
  font-weight: 600;
  line-height: 15px;
  color: #fff;
  white-space: nowrap;
  background: var(--grad-brand);
  border-radius: 999px;
  translate: -50% 0;
  rotate: calc(var(--h, 0deg) * -1);
  box-shadow: 0 4px 10px -4px rgba(61, 139, 255, 0.9);
}

.tag-enter-active,
.tag-leave-active {
  transition:
    opacity 0.25s var(--ease-out),
    scale 0.3s var(--ease-out);
}

.tag-enter-from,
.tag-leave-to {
  opacity: 0;
  scale: 0.6;
}

@keyframes flicker {
  from {
    transform: scaleY(0.6);
    opacity: 0.7;
  }
  to {
    transform: scaleY(1.25);
    opacity: 1;
  }
}
</style>
