<script setup lang="ts">
import { computed } from 'vue'
import { order } from '../composables/useOrder'

const trip = order.trip
const stage = order.stage
/** Darker edges while at warp, so the streaks read as speed. */
const vignette = computed(() => Math.min(0.9, ((Number(trip.warp) - 1) / 8.5) * 0.75 + (trip.boost ? 0.15 : 0)))
</script>

<template>
  <div class="fx">
    <div class="fx__warp" :style="{ opacity: stage === 'trip' ? vignette : 0 }" />
    <div class="fx__wormhole" :style="{ opacity: order.wormhole.value }" aria-hidden="true">
      <i class="swirl" />
      <i class="tunnel" />
    </div>
    <div class="fx__flash" :style="{ opacity: order.flash.value }" aria-hidden="true" />
  </div>
</template>

<style scoped>
.fx {
  position: absolute;
  inset: 0;
  z-index: 4;
  overflow: hidden;
  pointer-events: none;
}

.fx__warp {
  position: absolute;
  inset: 0;
  box-shadow: inset 0 0 16vmax rgba(14, 8, 56, 0.85);
  transition: opacity 0.3s;
}

.fx__wormhole {
  position: absolute;
  inset: -20%;
  transition: opacity 0.1s linear;
}

.fx__wormhole i {
  position: absolute;
  inset: 0;
}

.swirl {
  background: conic-gradient(
    from 0deg,
    transparent 0 14%,
    rgba(96, 170, 255, 0.5) 22%,
    transparent 32%,
    rgba(196, 120, 255, 0.5) 55%,
    transparent 66%,
    rgba(92, 226, 255, 0.45) 88%,
    transparent 100%
  );
  mix-blend-mode: screen;
  filter: blur(26px);
  animation: whirl 2.4s linear infinite;
}

.tunnel {
  background: radial-gradient(
    circle at 50% 54%,
    transparent 0 20%,
    rgba(84, 52, 196, 0.3) 42%,
    rgba(12, 5, 44, 0.9) 74%,
    #02010a 100%
  );
}

.fx__flash {
  position: fixed;
  inset: 0;
  z-index: 30;
  background: radial-gradient(
    circle at 50% 58%,
    #fff 0,
    rgba(216, 234, 255, 0.92) 24%,
    rgba(122, 160, 255, 0.45) 54%,
    transparent 80%
  );
}

@keyframes whirl {
  to {
    rotate: 360deg;
  }
}
</style>
