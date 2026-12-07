<script setup lang="ts">
import { order } from '../composables/useOrder'

const toasts = order.toasts
</script>

<template>
  <div class="toasts" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast">{{ t.text }}</div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toasts {
  position: absolute;
  top: calc(var(--top-h) + 12px);
  left: 50%;
  z-index: 20;
  display: grid;
  justify-items: center;
  width: min(92vw, 440px);
  pointer-events: none;
  transform: translateX(-50%);
}

.toast {
  padding: 9px 16px;
  margin-bottom: 8px;
  font-size: 13px;
  line-height: 18px;
  color: #fff;
  text-align: center;
  background: rgba(13, 16, 38, 0.86);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: 0 10px 24px -12px rgba(0, 0, 0, 0.9);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.25s var(--ease-out),
    transform 0.25s var(--ease-out);
}

.toast-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}

.toast-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
