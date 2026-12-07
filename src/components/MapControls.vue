<script setup lang="ts">
import { LocateFixed, Minus, Moon, Plus, Sun } from 'lucide-vue-next'
import { order } from '../composables/useOrder'

const deep = order.theme
</script>

<template>
  <div class="controls">
    <button class="icon-btn ctl" aria-label="放大" @click="order.zoomBy(10)"><Plus /></button>
    <button class="icon-btn ctl" aria-label="缩小" @click="order.zoomBy(-10)"><Minus /></button>
    <button class="icon-btn ctl" aria-label="回到航线" @click="order.locate()"><LocateFixed /></button>
    <button
      class="icon-btn ctl"
      :aria-label="deep === 'deep' ? '切换到经典配色' : '切换到深空配色'"
      @click="order.toggleTheme()"
    >
      <Sun v-if="deep === 'deep'" />
      <Moon v-else />
    </button>
  </div>
  <p class="hint">拖动看星空 · 滚轮缩放 · 点击星球换目的地</p>
</template>

<style scoped>
.controls {
  position: absolute;
  right: 12px;
  bottom: calc(var(--sheet-h) + 24px);
  z-index: 5;
  display: grid;
  gap: 8px;
}

.ctl {
  background: var(--panel);
  border: 1px solid var(--line);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
}

.hint {
  position: absolute;
  right: 64px;
  bottom: calc(var(--sheet-h) + 30px);
  z-index: 5;
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: rgba(228, 235, 255, 0.72);
  text-shadow: 0 0 4px rgba(0, 0, 10, 0.95), 0 1px 2px rgba(0, 0, 10, 0.9);
  pointer-events: none;
  opacity: 0;
  animation: hint 9s ease-in-out 1.2s forwards;
}

/* no hover, or no room: on phones the line would run straight across the labels */
@media (hover: none), (max-width: 599px) {
  .hint {
    display: none;
  }
}

@keyframes hint {
  0% {
    opacity: 0;
  }
  8%,
  80% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
</style>
