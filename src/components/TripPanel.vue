<script setup lang="ts">
import { Phone, Share2, Siren } from 'lucide-vue-next'
import { order } from '../composables/useOrder'

const trip = order.trip
/** Where the two in-flight events sit on the progress track. */
const EVENTS = [
  { at: 34, label: '小行星带' },
  { at: 62, label: '虫洞' },
]
const ticks = Array.from({ length: 12 }, (_, i) => i + 1)
</script>

<template>
  <div class="trip">
    <div class="trip__top">
      <div class="readout">
        <span class="readout__label">距目的地</span>
        <strong class="readout__value tnum">{{ trip.remain }}</strong>
        <span class="readout__eta">预计 {{ trip.eta }}后到达</span>
      </div>
      <div class="warp">
        <div class="warp__head">
          <span>曲速</span>
          <strong class="tnum">{{ trip.warp }}</strong>
        </div>
        <div class="warp__meter" aria-hidden="true">
          <i v-for="n in ticks" :key="n" :class="{ on: n <= Math.round(((Number(trip.warp) - 1) / 8.5) * 12) }" />
        </div>
        <span class="warp__cap">最高 9.5</span>
      </div>
    </div>

    <div class="track" aria-hidden="true">
      <i class="track__line" :style="{ scale: `${trip.pct / 100} 1` }" />
      <span v-for="e in EVENTS" class="track__event" :class="{ passed: trip.pct >= e.at }" :style="{ left: `${e.at}%` }">
        <i />{{ e.label }}
      </span>
      <i class="track__ship" :style="{ left: `${trip.pct}%` }">
        <svg viewBox="0 0 20 20"><path d="M10 1l3.4 8.6 4.6 1.2-6.6 2.2L10 19l-1.4-6-6.6-2.2 4.6-1.2z" fill="#fff" /></svg>
      </i>
      <i class="track__cap track__cap--from" />
      <i class="track__cap track__cap--to" />
    </div>

    <div class="trip__actions">
      <button class="act" @click="order.toast('已接通舰长（演示）')"><Phone /><span>联系舰长</span></button>
      <button class="act" @click="order.toast('行程分享链接已生成（演示）')"><Share2 /><span>行程分享</span></button>
      <button class="act act--danger" @click="order.toast('已同步至星际安全中心（演示）')"><Siren /><span>一键报警</span></button>
    </div>
  </div>
</template>

<style scoped>
.trip {
  display: grid;
  min-height: 186px;
  align-content: center;
  gap: 16px;
}

.trip__top {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.readout {
  display: grid;
  gap: 1px;
}

.readout__label {
  font-size: 12px;
  line-height: 16px;
  color: var(--text-3);
}

.readout__value {
  font-size: 24px;
  font-weight: 700;
  line-height: 30px;
  letter-spacing: -0.01em;
  color: var(--text-1);
}

.readout__eta {
  font-size: 12px;
  line-height: 16px;
  color: var(--text-2);
}

.warp {
  display: grid;
  flex: none;
  justify-items: end;
  gap: 4px;
}

.warp__head {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.warp__head span {
  font-size: 12px;
  line-height: 16px;
  color: var(--text-3);
}

.warp__head strong {
  font-size: 22px;
  font-weight: 700;
  line-height: 26px;
  color: var(--brand);
}

.warp__meter {
  display: flex;
  gap: 2px;
}

.warp__meter i {
  width: 5px;
  height: 12px;
  background: var(--line);
  border-radius: 1px;
  transition: background 0.15s;
}

.warp__meter i.on {
  background: var(--grad-brand);
}

.warp__cap {
  font-size: 10px;
  line-height: 12px;
  color: var(--text-3);
}

.track {
  position: relative;
  height: 34px;
  margin: 0 6px;
}

.track::before {
  content: '';
  position: absolute;
  top: 10px;
  right: 0;
  left: 0;
  height: 4px;
  background: var(--line);
  border-radius: 2px;
}

.track__line {
  position: absolute;
  top: 10px;
  left: 0;
  width: 100%;
  height: 4px;
  background: var(--grad-brand);
  border-radius: 2px;
  transform-origin: left;
  transition: scale 0.15s linear;
}

.track__cap {
  position: absolute;
  top: 7px;
  width: 10px;
  height: 10px;
  border: 2px solid var(--brand);
  border-radius: 50%;
}

.track__cap--from {
  left: -5px;
  background: var(--brand);
}

.track__cap--to {
  right: -5px;
  background: var(--panel);
}

.track__event {
  position: absolute;
  top: 20px;
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 10px;
  line-height: 12px;
  color: var(--text-3);
  white-space: nowrap;
  translate: -50% 0;
}

.track__event i {
  width: 4px;
  height: 4px;
  background: var(--text-3);
  border-radius: 50%;
}

.track__event.passed {
  color: var(--brand);
}

.track__event.passed i {
  background: var(--brand);
}

.track__ship {
  position: absolute;
  top: 1px;
  width: 22px;
  height: 22px;
  margin-left: -11px;
  background: var(--grad-brand);
  border-radius: 50%;
  box-shadow: 0 4px 10px -3px rgba(61, 139, 255, 0.9);
  transition: left 0.15s linear;
}

.track__ship svg {
  width: 22px;
  height: 22px;
}

.trip__actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.act {
  display: grid;
  justify-items: center;
  gap: 3px;
  padding: 9px 0 8px;
  font-size: 12px;
  line-height: 15px;
  color: var(--text-1);
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  transition: background 0.15s;
}

.act:hover {
  background: var(--card-hover);
}

.act svg {
  width: 19px;
  height: 19px;
  color: var(--brand);
}

.act--danger svg {
  color: var(--danger);
}
</style>
