<script setup lang="ts">
import { ref } from 'vue'
import { Receipt, RotateCcw } from 'lucide-vue-next'
import { order } from '../composables/useOrder'
import StarRating from './StarRating.vue'

const summary = order.summary
const stars = ref(0)

function rate(value: number) {
  stars.value = value
  if (value > 0) order.toast(`感谢给舰长 ${summary.captain?.name ?? ''} 的 ${value} 星评价`)
}
</script>

<template>
  <div class="arrived">
    <div class="done">
      <svg class="done__ring" viewBox="0 0 56 56" aria-hidden="true">
        <circle class="ring" cx="28" cy="28" r="25" />
        <path class="tick" d="M17 29l8 8 15-17" />
      </svg>
      <div class="done__text">
        <strong>已到达 {{ summary.dest?.name }}</strong>
        <span>{{ summary.dest?.sub }} · 航行 {{ summary.duration }}</span>
      </div>
      <span class="done__dust">星尘 +{{ summary.dust }}</span>
    </div>

    <ul class="receipt tnum">
      <li><span>起步费</span><b>¥{{ summary.base }}</b></li>
      <li><span>里程费 · {{ summary.distance }}</span><b>¥{{ summary.distanceFee }}</b></li>
      <li><span>曲速服务费</span><b>¥{{ summary.service }}</b></li>
      <li class="is-cut"><span>新客立减</span><b>−¥{{ summary.discount }}</b></li>
      <li class="is-total"><span>实付</span><b>¥{{ summary.total }}</b></li>
    </ul>

    <div class="rate">
      <span>本次行程最高曲速 {{ summary.maxWarp }}，为舰长{{ summary.captain?.name }}评分</span>
      <StarRating :model-value="stars" @update:model-value="rate" />
    </div>

    <div class="arrived__actions">
      <button class="ghost" @click="order.toast('发票将在 24 小时内送达（演示）')"><Receipt /><span>开具发票</span></button>
      <button class="primary" @click="order.newOrder()"><RotateCcw /><span>再来一单</span></button>
    </div>
  </div>
</template>

<style scoped>
.arrived {
  display: grid;
  gap: 14px;
}

.done {
  display: flex;
  align-items: center;
  gap: 12px;
}

.done__ring {
  flex: none;
  width: 48px;
  height: 48px;
}

.done__ring circle,
.done__ring path {
  fill: none;
  stroke: var(--brand);
  stroke-linecap: round;
  stroke-linejoin: round;
}

.done__ring circle {
  stroke-width: 2.5;
  stroke-dasharray: 157;
  stroke-dashoffset: 157;
  transform: rotate(-90deg);
  transform-origin: center;
  animation: draw 0.7s var(--ease-out) forwards;
}

.done__ring path {
  stroke-width: 3.5;
  stroke-dasharray: 34;
  stroke-dashoffset: 34;
  animation: draw 0.4s 0.5s var(--ease-out) forwards;
}

.done__text {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 2px;
}

.done__text strong {
  overflow: hidden;
  font-size: 20px;
  font-weight: 700;
  line-height: 26px;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.done__text span {
  font-size: 12px;
  line-height: 16px;
  color: var(--text-3);
}

.done__dust {
  flex: none;
  padding: 4px 9px;
  font-size: 12px;
  font-weight: 600;
  line-height: 16px;
  color: #ffcf5c;
  background: rgba(255, 181, 71, 0.12);
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}

.receipt {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 12px 14px;
  list-style: none;
  background: var(--card);
  border-radius: 12px;
}

.receipt li {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  line-height: 18px;
  color: var(--text-2);
}

.receipt b {
  font-weight: 500;
  color: var(--text-1);
}

.receipt .is-cut b {
  color: var(--danger);
}

.receipt .is-total {
  margin-top: 2px;
  padding-top: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  border-top: 1px solid var(--line);
}

.receipt .is-total b {
  font-size: 20px;
  font-weight: 700;
}

.rate {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.rate > span {
  font-size: 12px;
  line-height: 16px;
  color: var(--text-3);
}

.arrived__actions {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 10px;
}

.ghost,
.primary {
  display: grid;
  flex-direction: row;
  place-items: center;
  gap: 0;
  height: 46px;
  font-size: 15px;
  font-weight: 600;
  border-radius: 999px;
  transition:
    transform 0.15s,
    filter 0.15s,
    background 0.15s;
}

.ghost {
  color: var(--text-1);
  background: var(--card);
  border: 1px solid var(--line);
}

.ghost:hover {
  background: var(--card-hover);
}

.primary {
  color: #fff;
  background: var(--grad-brand);
  box-shadow: 0 8px 20px -8px rgba(96, 116, 255, 0.95);
}

.primary:hover {
  filter: brightness(1.07);
}

.ghost:active,
.primary:active {
  transform: scale(0.97);
}

@keyframes draw {
  to {
    stroke-dashoffset: 0;
  }
}
</style>
