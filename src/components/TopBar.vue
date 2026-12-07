<script setup lang="ts">
import { Headphones, List } from 'lucide-vue-next'
import { order } from '../composables/useOrder'
</script>

<template>
  <header class="topbar">
    <div class="brand">
      <svg class="brand__mark" viewBox="0 0 28 28" aria-hidden="true">
        <defs>
          <linearGradient id="brand-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#3d8bff" />
            <stop offset="1" stop-color="#9a5cff" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="26" height="26" rx="8" fill="url(#brand-grad)" />
        <path d="M14 5.5l1.9 6.6 6.6 1.9-6.6 1.9L14 22.5l-1.9-6.6L5.5 14l6.6-1.9z" fill="#fff" />
      </svg>
      <span class="brand__name">星空打车</span>
      <span class="brand__tag">百度地图</span>
    </div>
    <div class="topbar__actions">
      <button class="icon-btn" aria-label="历史订单" @click="order.toast('演示版本，暂无历史订单')"><List /></button>
      <button class="icon-btn" aria-label="联系客服" @click="order.toast('客服频道为演示功能')"><Headphones /></button>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  padding: 0 4px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.brand__mark {
  width: 24px;
  height: 24px;
}

.brand__name {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #fff;
  text-shadow: 0 1px 6px rgba(0, 0, 12, 0.8);
}

.brand__tag {
  padding: 2px 7px;
  font-size: 11px;
  line-height: 14px;
  color: rgba(235, 240, 255, 0.82);
  background: rgba(13, 16, 38, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
}
</style>
