<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import gsap from 'gsap'
import { Clock, LayoutGrid, ShieldCheck } from 'lucide-vue-next'
import { order } from '../composables/useOrder'
import { RIDE_TYPES, estimate } from '../lib/data'
import ShipGlyph from './ShipGlyph.vue'

const root = ref<HTMLElement | null>(null)
const row = ref<HTMLElement | null>(null)
const expanded = order.showAllTypes
const rideId = order.rideId
const dest = computed(() => order.destination.value)
const price = (id: string) => (dest.value ? estimate(dest.value, id) : 0)
let ctx: gsap.Context | null = null

onMounted(() => {
  const el = root.value
  if (!el) return
  ctx = gsap.context(() => {
    gsap.from('.ride', { y: 14, autoAlpha: 0, duration: 0.45, stagger: 0.05, ease: 'power3.out', clearProps: 'all' })
    gsap.from('.cta, .note', { y: 10, autoAlpha: 0, duration: 0.4, delay: 0.15, ease: 'power3.out', clearProps: 'all' })
  }, el)
})

onUnmounted(() => ctx?.revert())

function pick(id: string) {
  order.setRide(id)
  // keep the chosen card in view when the row scrolls
  nextTick(() => {
    const scroller = row.value
    const active = scroller?.querySelector<HTMLElement>('.is-active')
    if (!scroller || !active) return
    const target = active.offsetLeft - (scroller.clientWidth - active.offsetWidth) / 2
    scroller.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  })
}

function toggleAll() {
  expanded.value = !expanded.value
}
</script>

<template>
  <div ref="root" class="select">
    <div ref="row" class="rides">
      <button
        v-for="t in RIDE_TYPES"
        :key="t.id"
        class="ride"
        :class="{ 'ride--featured': t.featured, 'is-active': rideId === t.id }"
        :aria-pressed="rideId === t.id"
        @click="pick(t.id)"
      >
        <span v-if="t.featured" class="ride__flag">推荐</span>
        <ShipGlyph :type="t.id" class="ride__glyph" />
        <span class="ride__name">{{ t.name }}</span>
        <span v-if="t.featured" class="ride__desc">{{ t.desc }}</span>
        <span class="ride__price"><i>¥</i><b class="tnum">{{ price(t.id) }}</b></span>
        <span class="ride__eta">{{ t.pickup }}接驾</span>
      </button>
    </div>

    <Transition name="more">
      <ul v-if="expanded" class="more">
        <li v-for="t in RIDE_TYPES" :key="t.id">
          <button :class="{ 'is-active': rideId === t.id }" @click="pick(t.id)">
            <span class="more__name">{{ t.name }}<em v-if="t.featured">推荐</em></span>
            <span class="more__desc">{{ t.desc }}</span>
            <span class="more__meta">{{ t.seats }}座 · {{ t.pickup }}接驾</span>
            <b class="tnum">¥{{ price(t.id) }}</b>
          </button>
        </li>
      </ul>
    </Transition>

    <div class="cta">
      <button class="cta__side" @click="order.toast('预约用车为演示功能')"><Clock /><span>预约</span></button>
      <button class="cta__main" @click="order.callRide()">立即叫车</button>
      <button class="cta__side" :aria-expanded="expanded" @click="toggleAll">
        <LayoutGrid /><span>{{ expanded ? '收起车型' : '全部车型' }}</span>
      </button>
    </div>
    <p class="note"><ShieldCheck /> 行程保障已开启 · 新客首单立减 ¥10</p>
  </div>
</template>

<style scoped>
.rides {
  display: flex;
  gap: 8px;
  padding: 2px;
  margin: -2px;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
}

.rides::-webkit-scrollbar {
  display: none;
}

.ride {
  position: relative;
  display: flex;
  flex: 0 0 86px;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 1px;
  height: 100px;
  padding: 7px 6px 9px;
  text-align: center;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  scroll-snap-align: start;
  transition:
    border-color 0.15s,
    background 0.15s,
    transform 0.15s;
}

.ride:hover {
  background: var(--card-hover);
}

.ride:active {
  transform: scale(0.97);
}

.ride.is-active {
  background: var(--brand-soft);
  border-color: var(--brand);
}

.ride__glyph {
  flex: none;
  width: 56px;
  height: 31px;
  margin-bottom: 1px;
  color: var(--text-1);
  --glass: rgba(61, 139, 255, 0.6);
}

.ride.is-active .ride__glyph {
  color: var(--brand);
}

.ride__name {
  font-size: 13px;
  font-weight: 500;
  line-height: 17px;
  color: var(--text-1);
  white-space: nowrap;
}

.ride__price {
  font-size: 16px;
  font-weight: 700;
  line-height: 20px;
  color: var(--text-1);
}

.ride__price i {
  margin-right: 1px;
  font-size: 11px;
  font-style: normal;
  font-weight: 500;
}

.ride__eta {
  font-size: 11px;
  line-height: 14px;
  color: var(--text-3);
  white-space: nowrap;
}

/* 极速打车: the wide gradient card Baidu puts first */
.ride--featured {
  flex-basis: 150px;
  align-items: flex-start;
  color: #fff;
  text-align: left;
  background: var(--grad-brand);
  border-color: transparent;
}

.ride--featured:hover {
  background: var(--grad-brand);
  filter: brightness(1.05);
}

.ride--featured.is-active {
  background: var(--grad-brand);
  border-color: transparent;
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.8);
}

.ride__flag {
  position: absolute;
  top: 0;
  right: 0;
  padding: 2px 8px;
  font-size: 10px;
  line-height: 14px;
  background: rgba(255, 255, 255, 0.26);
  border-radius: 0 12px 0 10px;
}

.ride--featured .ride__name {
  padding-right: 44px;
  font-size: 15px;
  color: #fff;
}

.ride--featured .ride__desc {
  max-width: 70px;
  margin-top: 2px;
  font-size: 10.5px;
  line-height: 13px;
  color: rgba(255, 255, 255, 0.86);
}

.ride--featured .ride__price {
  position: absolute;
  top: 22px;
  right: 9px;
  color: #fff;
}

.ride--featured .ride__eta {
  color: rgba(255, 255, 255, 0.82);
}

.ride.ride--featured .ride__glyph,
.ride.ride--featured.is-active .ride__glyph {
  position: absolute;
  right: 6px;
  bottom: 21px;
  width: 62px;
  height: 34px;
  margin: 0;
  color: #fff;
  --glass: rgba(13, 16, 38, 0.42);
}

.more {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  max-height: 176px;
  margin: 10px 0 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
  scrollbar-width: thin;
}

.more li {
  min-width: 0;
}

.more button {
  display: grid;
  width: 100%;
  gap: 1px;
  padding: 8px 10px;
  text-align: left;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
}

.more button.is-active {
  background: var(--brand-soft);
  border-color: var(--brand);
}

.more__name {
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  color: var(--text-1);
}

.more__name em {
  margin-left: 6px;
  padding: 1px 5px;
  font-size: 10px;
  font-style: normal;
  font-weight: 500;
  color: #fff;
  background: var(--brand);
  border-radius: 4px;
}

.more__desc,
.more__meta {
  overflow: hidden;
  font-size: 11px;
  line-height: 15px;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.more b {
  font-size: 14px;
  color: var(--text-1);
}

.more-enter-active,
.more-leave-active {
  transition:
    opacity 0.25s var(--ease-out),
    transform 0.25s var(--ease-out);
}

.more-enter-from,
.more-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.cta {
  display: grid;
  grid-template-columns: 60px 1fr 60px;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
}

.cta__side {
  display: grid;
  justify-items: center;
  gap: 3px;
  font-size: 12px;
  line-height: 14px;
  color: var(--text-2);
}

.cta__side:hover {
  color: var(--text-1);
}

.cta__side svg {
  width: 20px;
  height: 20px;
}

.cta__main {
  position: relative;
  height: 48px;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: #fff;
  background: var(--grad-brand);
  border-radius: 999px;
  box-shadow: 0 8px 20px -8px rgba(96, 116, 255, 0.95);
  transition:
    transform 0.15s,
    filter 0.2s;
}

.cta__main:hover {
  filter: brightness(1.07);
}

.cta__main:active {
  transform: scale(0.97);
}

/* a ring that keeps breathing outwards, so the one action on the page is impossible to miss */
.cta__main::after {
  content: '';
  position: absolute;
  inset: -2px;
  border: 1.5px solid rgba(130, 160, 255, 0.7);
  border-radius: inherit;
  pointer-events: none;
  animation: breathe 2.8s ease-out infinite;
}

@keyframes breathe {
  0% {
    opacity: 0.9;
    scale: 1;
  }
  60%,
  100% {
    opacity: 0;
    scale: 1.13;
  }
}

.note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 14px;
  color: var(--text-3);
}

.note svg {
  width: 13px;
  height: 13px;
  color: var(--brand);
}

@media (min-width: 600px) {
  .ride {
    flex: 1 1 0;
  }

  .ride--featured {
    flex: 1.7 1 0;
  }
}
</style>
