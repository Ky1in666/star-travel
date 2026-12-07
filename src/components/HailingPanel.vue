<script setup lang="ts">
import { order } from '../composables/useOrder'
</script>

<template>
  <div class="hail">
    <div class="radar" aria-hidden="true">
      <i class="radar__ring" />
      <i class="radar__ring radar__ring--2" />
      <i class="radar__ring radar__ring--3" />
      <i class="radar__sweep" />
      <i class="radar__core" />
      <svg class="radar__icon" viewBox="0 0 24 36" width="22" height="33">
        <path d="M12 1C15 5.5 16.2 10.5 16.2 15.5L22 24.5L16 22.2L14.2 29H9.8L8 22.2L2 24.5L7.8 15.5C7.8 10.5 9 5.5 12 1Z" />
      </svg>
    </div>
    <div class="hail__text">
      <strong>正在为你呼叫附近的星舰</strong>
      <span>已呼叫 <b class="tnum">{{ order.hailCount.value }}</b> 艘 · 极速通道优先派单</span>
    </div>
    <button class="hail__cancel" @click="order.cancel()">取消呼叫</button>
  </div>
</template>

<style scoped>
.hail {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 186px;
}

.radar {
  position: relative;
  display: grid;
  place-items: center;
  width: 76px;
  height: 76px;
  border-radius: 50%;
}

.radar__ring,
.radar__sweep {
  position: absolute;
  inset: 0;
  border-radius: 50%;
}

.radar__ring {
  border: 1.5px solid var(--brand);
  animation: ripple 1.8s ease-out infinite;
}

.radar__ring--2 {
  animation-delay: 0.6s;
}

.radar__ring--3 {
  animation-delay: 1.2s;
}

.radar__sweep {
  background: conic-gradient(from 0deg, rgba(61, 139, 255, 0.55), transparent 32%);
  animation: spin 1.6s linear infinite;
}

.radar__core {
  position: absolute;
  width: 44px;
  height: 44px;
  background: radial-gradient(circle, rgba(120, 170, 255, 0.55), rgba(61, 139, 255, 0.12) 60%, transparent 72%);
  border-radius: 50%;
  animation: throb 1.2s ease-in-out infinite alternate;
}

.radar__icon {
  position: relative;
  fill: #fff;
  filter: drop-shadow(0 2px 8px rgba(61, 139, 255, 0.95));
}

.hail__text {
  display: grid;
  gap: 4px;
  margin-top: 14px;
  text-align: center;
}

.hail__text strong {
  font-size: 16px;
  font-weight: 600;
  line-height: 22px;
  color: var(--text-1);
}

.hail__text span {
  font-size: 12px;
  line-height: 16px;
  color: var(--text-3);
}

.hail__text b {
  font-size: 14px;
  font-weight: 700;
  color: var(--brand);
}

.hail__cancel {
  margin-top: 14px;
  padding: 8px 22px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 999px;
  transition: background 0.15s;
}

.hail__cancel:hover {
  background: var(--card-hover);
}

@keyframes ripple {
  0% {
    opacity: 0.9;
    scale: 0.3;
  }
  100% {
    opacity: 0;
    scale: 1;
  }
}

@keyframes spin {
  to {
    rotate: 360deg;
  }
}

@keyframes throb {
  from {
    scale: 0.8;
    opacity: 0.6;
  }
  to {
    scale: 1.1;
    opacity: 1;
  }
}
</style>
