<script setup lang="ts">
import { computed } from 'vue'
import { Phone, Star } from 'lucide-vue-next'
import { order } from '../composables/useOrder'

const captain = order.captain
const boarding = computed(() => order.stage.value === 'boarding')
const rating = computed(() => Math.floor(Number(captain.value?.rating ?? 5)))
</script>

<template>
  <div v-if="captain" class="captain">
    <div class="captain__main">
      <div class="avatar" :style="{ background: `linear-gradient(135deg, ${captain.hue[0]}, ${captain.hue[1]})` }">
        {{ captain.name.slice(-1) }}
      </div>
      <div class="who">
        <div class="who__row">
          <strong>{{ captain.name }}</strong>
          <span class="who__badge">金牌舰长</span>
          <span class="who__stars" :aria-label="`评分 ${captain.rating}`">
            <Star v-for="i in 5" :key="i" :class="{ dim: i > rating }" />
          </span>
          <span class="who__rating tnum">{{ captain.rating }}</span>
        </div>
        <div class="who__meta">接单 {{ captain.orders.toLocaleString('en-US') }} · 好评率 {{ captain.praise }} · {{ captain.years }}年航龄</div>
        <div class="who__ship">
          <span class="plate">{{ captain.plate }}</span>
          <span>{{ captain.ship }} · {{ captain.color }}</span>
        </div>
      </div>
      <button class="round" aria-label="联系舰长" @click="order.toast('已接通舰长（演示）')"><Phone /></button>
    </div>

    <div class="status" :class="{ 'is-here': boarding }">
      <div class="status__text">
        <template v-if="boarding">
          <b>星舰已到达接驾点</b>
          <span>舱门开启中，请登船</span>
        </template>
        <template v-else>
          <b><i class="tnum">{{ order.etaText.value }}</i>后到达接驾点</b>
          <span>舰长正在驶来，请在上车点等候</span>
        </template>
        <button class="status__cancel" @click="order.cancel()">取消订单</button>
      </div>
      <div class="status__track" aria-hidden="true">
        <i class="status__line" :style="{ scale: `${order.etaProgress.value} 1` }" />
        <i class="status__dot" :style="{ left: `${order.etaProgress.value * 100}%` }" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.captain {
  display: grid;
  min-height: 186px;
  align-content: center;
  gap: 14px;
}

.captain__main {
  display: flex;
  align-items: center;
  gap: 12px;
}

.avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 52px;
  height: 52px;
  font-size: 20px;
  font-weight: 700;
  color: #fff;
  border-radius: 50%;
  box-shadow: 0 6px 14px -6px rgba(0, 0, 0, 0.8);
}

.who {
  flex: 1;
  min-width: 0;
}

.who__row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.who__row strong {
  font-size: 17px;
  font-weight: 600;
  line-height: 22px;
  color: var(--text-1);
}

.who__badge {
  padding: 1px 6px;
  font-size: 10px;
  line-height: 14px;
  color: #ffb547;
  border: 1px solid rgba(255, 181, 71, 0.6);
  border-radius: 4px;
}

.who__stars {
  display: inline-flex;
  gap: 1px;
  color: #ffb547;
}

.who__stars svg {
  width: 12px;
  height: 12px;
  fill: currentColor;
}

.who__stars .dim {
  opacity: 0.28;
}

.who__rating {
  font-size: 12px;
  font-weight: 600;
  color: #ffb547;
}

.who__meta {
  margin-top: 2px;
  font-size: 12px;
  line-height: 16px;
  color: var(--text-3);
}

.who__ship {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 5px;
  overflow: hidden;
  font-size: 13px;
  line-height: 18px;
  color: var(--text-2);
  white-space: nowrap;
}

/* the new-energy style plate */
.plate {
  flex: none;
  padding: 0 6px;
  font-size: 12px;
  font-weight: 700;
  line-height: 18px;
  color: #15291c;
  background: linear-gradient(90deg, #f6d64a, #7fe3a4);
  border: 1px solid #15291c;
  border-radius: 3px;
  font-variant-numeric: tabular-nums;
}

.round {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  color: var(--brand);
  background: var(--brand-soft);
  border-radius: 50%;
  transition: transform 0.15s;
}

.round:active {
  transform: scale(0.9);
}

.round svg {
  width: 18px;
  height: 18px;
}

.status {
  position: relative;
  display: grid;
  gap: 8px;
  padding: 10px 12px 10px 14px;
  background: var(--card);
  border-radius: 12px;
  transition: background 0.3s;
}

.status.is-here {
  background: var(--brand-soft);
}

.status__text {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.status__text b {
  font-size: 15px;
  font-weight: 600;
  line-height: 20px;
  color: var(--text-1);
}

.status__text b i {
  font-style: normal;
  color: var(--brand);
}

.status__text span {
  overflow: hidden;
  font-size: 12px;
  line-height: 18px;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status__track {
  position: relative;
  height: 3px;
  background: var(--line);
  border-radius: 2px;
}

.status__line {
  position: absolute;
  inset: 0;
  background: var(--grad-brand);
  border-radius: 2px;
  transform-origin: left;
  transition: scale 0.12s linear;
}

.status__dot {
  position: absolute;
  top: 50%;
  width: 9px;
  height: 9px;
  margin: -4.5px 0 0 -4.5px;
  background: #fff;
  border: 2px solid var(--brand);
  border-radius: 50%;
  transition: left 0.12s linear;
}

.status__cancel {
  flex: none;
  padding: 0 0 0 10px;
  font-size: 13px;
  line-height: 18px;
  color: var(--text-2);
}

.status__cancel:hover {
  color: var(--danger);
}
</style>
