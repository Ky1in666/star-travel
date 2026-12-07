<script setup lang="ts">
import { computed, type ComponentPublicInstance } from 'vue'
import { order } from '../composables/useOrder'
import { DESTS } from '../lib/data'
import { CATALOG, DSOS } from '../lib/sky'

const mapPois = DESTS.filter((d) => d.map)
const starDests = DESTS.filter((d) => d.sky)
const namedStars = CATALOG.filter((s) => s.name)
const destId = computed(() => order.destination.value?.id ?? null)
const originId = computed(() => order.origin.value.id)

/** The scene moves these nodes by id; Vue only decides what they contain. */
function reg(id: string, el: Element | ComponentPublicInstance | null) {
  order.overlay(id, el instanceof HTMLElement ? el : null)
}
</script>

<template>
  <!-- planets: the 3D sphere is the marker, the DOM part is the hit area and its label -->
  <div
    v-for="poi in mapPois"
    :key="poi.id"
    :ref="(el) => reg(`poi:${poi.id}`, el)"
    class="poi"
    :class="{ 'is-dest': destId === poi.id, 'is-origin': originId === poi.id }"
  >
    <button class="poi__hit" :aria-label="`${poi.name} ${poi.sub}`" @click.stop="order.toggleBubble(poi.id)" />
    <div class="poi__label" @click.stop="order.toggleBubble(poi.id)">
      <i v-if="originId === poi.id" class="poi__dot" />
      <span class="poi__name">{{ originId === poi.id ? '我的位置' : poi.name }}</span>
      <span class="poi__sub">{{ poi.sub }}</span>
    </div>
    <Transition name="pop">
      <div v-if="order.bubbleId.value === poi.id" class="poi__bubble panel" @click.stop>
        <strong>{{ poi.name }} · {{ poi.sub }}</strong>
        <span>{{ poi.blurb }}</span>
        <em>{{ poi.kmText }} · {{ poi.lightText }}</em>
        <button class="poi__go" :disabled="originId === poi.id" @click="order.chooseDest(poi)">
          {{ originId === poi.id ? '当前出发点' : '到这去' }}
        </button>
      </div>
    </Transition>
  </div>

  <!-- stars you can fly to -->
  <div
    v-for="s in starDests"
    :key="s.id"
    :ref="(el) => reg(`star:${s.id}`, el)"
    class="poi poi--star"
    :class="{ 'is-dest': destId === s.id }"
  >
    <button class="poi__hit" :aria-label="`${s.name} ${s.sub}`" @click.stop="order.toggleBubble(s.id)" />
    <div class="poi__label" @click.stop="order.toggleBubble(s.id)">
      <span class="poi__name">{{ s.name }}</span>
      <span class="poi__sub">{{ s.kmText }}</span>
    </div>
    <Transition name="pop">
      <div v-if="order.bubbleId.value === s.id" class="poi__bubble panel" @click.stop>
        <strong>{{ s.name }} · {{ s.sub }}</strong>
        <span>{{ s.blurb }}</span>
        <em>距离 {{ s.kmText }}</em>
        <button class="poi__go" @click="order.chooseDest(s)">到这去</button>
      </div>
    </Transition>
  </div>

  <!-- Chinese star names and, once you zoom in, deep-sky objects -->
  <span
    v-for="s in namedStars"
    :key="s.key"
    :ref="(el) => reg(`label:${s.key}`, el)"
    class="sky-label"
    :class="`is-${s.side ?? 'r'}`"
  >
    {{ s.name }}
  </span>
  <span v-for="d in DSOS" :key="d.id" :ref="(el) => reg(`dso:${d.id}`, el)" class="sky-label sky-label--dso is-b">
    {{ d.code }} {{ d.name }}
  </span>

  <!-- the destination pin, re-keyed so it drops in whenever the destination changes -->
  <div :key="destId ?? 'none'" :ref="(el) => reg('pin:dest', el)" class="pin" aria-hidden="true">
    <svg viewBox="0 0 28 36" width="28" height="36">
      <path
        d="M14 1.5C7 1.5 1.5 7 1.5 13.9c0 8.3 10 17 12 18.6 2-1.6 12-10.3 12-18.6C25.5 7 21 1.5 14 1.5z"
        fill="#ff5a6e"
        stroke="#fff"
        stroke-width="1.6"
      />
      <text x="14" y="18.2" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">终</text>
    </svg>
  </div>
</template>

<style scoped>
.poi,
.sky-label,
.pin {
  position: absolute;
  top: 0;
  left: 0;
  --r: 20px;
  visibility: hidden;
  pointer-events: none;
  will-change: transform;
}

.poi__hit {
  position: absolute;
  left: calc(max(var(--r), 18px) * -1);
  top: calc(max(var(--r), 18px) * -1);
  width: calc(max(var(--r), 18px) * 2);
  height: calc(max(var(--r), 18px) * 2);
  border-radius: 50%;
  pointer-events: auto;
  cursor: pointer;
}

.poi__label {
  position: absolute;
  top: calc(var(--r) + 6px);
  left: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  white-space: nowrap;
  pointer-events: auto;
  cursor: pointer;
  text-align: center;
  text-shadow:
    0 0 4px rgba(0, 0, 10, 0.95),
    0 1px 3px rgba(0, 0, 10, 0.85);
  translate: -50% 0;
}

.poi__name {
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  letter-spacing: 0.02em;
  color: rgba(255, 255, 255, 0.95);
}

.poi__sub {
  font-size: 11px;
  line-height: 14px;
  color: rgba(216, 226, 255, 0.76);
}

.poi:hover .poi__name {
  color: #fff;
}

.poi:hover .poi__sub {
  color: rgba(232, 239, 255, 0.95);
}

/* the chosen destination gets a Baidu-red pill, like a place card on the map */
.poi.is-dest .poi__label {
  top: calc(var(--r) + 8px);
  flex-direction: row;
  gap: 5px;
  padding: 5px 12px;
  text-shadow: none;
  background: var(--pin);
  border-radius: 999px;
  box-shadow: 0 6px 16px -5px rgba(255, 90, 110, 0.75);
}

.poi.is-dest .poi__name,
.poi.is-dest .poi__sub {
  color: #fff;
}

.poi.is-dest .poi__sub {
  opacity: 0.88;
}

/* pickup point */
.poi.is-origin .poi__label {
  flex-direction: row;
  gap: 6px;
  padding: 4px 12px 4px 9px;
  font-size: 12px;
  line-height: 16px;
  text-shadow: none;
  background: rgba(13, 16, 38, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
}

.poi__dot {
  width: 7px;
  height: 7px;
  background: var(--brand);
  border-radius: 50%;
  box-shadow: 0 0 0 3px rgba(61, 139, 255, 0.3);
}

.poi.is-origin .poi__name {
  font-weight: 400;
}

.poi.is-origin .poi__sub {
  font-size: 12px;
  color: rgba(216, 226, 255, 0.78);
}

/* stars sit on the dome itself, so their label is a small frosted tag under the point of light */
.poi--star .poi__label {
  top: 13px;
  flex-direction: row;
  gap: 6px;
  padding: 3px 9px;
  text-shadow: none;
  background: rgba(13, 16, 38, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
}

.poi--star .poi__sub {
  font-size: 11px;
}

.poi--star.is-dest .poi__label {
  top: 13px;
  background: var(--pin);
  border-color: transparent;
  border-radius: 999px;
  box-shadow: 0 6px 16px -5px rgba(255, 90, 110, 0.75);
}

/* place card */
.poi__bubble {
  position: absolute;
  bottom: calc(var(--r) + 14px);
  left: 0;
  display: grid;
  gap: 3px;
  width: 196px;
  margin-left: -98px;
  padding: 10px 10px 10px 12px;
  font-size: 12px;
  line-height: 17px;
  text-align: left;
  pointer-events: auto;
  border-radius: 12px;
  box-shadow: 0 12px 26px -12px rgba(0, 0, 0, 0.85);
  translate: 0 0;
}

.poi__bubble::after {
  content: '';
  position: absolute;
  bottom: -5px;
  left: 50%;
  width: 9px;
  height: 9px;
  margin-left: -4.5px;
  background: var(--panel);
  border-right: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  rotate: 45deg;
  -webkit-backdrop-filter: blur(22px);
  backdrop-filter: blur(22px);
}

.poi__bubble strong {
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--text-1);
}

.poi__bubble span {
  color: var(--text-2);
}

.poi__bubble em {
  font-size: 11px;
  font-style: normal;
  color: var(--text-3);
}

.poi__go {
  margin-top: 6px;
  padding: 7px 0;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  text-align: center;
  background: var(--grad-brand);
  border-radius: 999px;
}

.poi__go:disabled {
  cursor: default;
  background: var(--card);
  color: var(--text-3);
}

.pop-enter-active,
.pop-leave-active {
  transition:
    opacity 0.18s var(--ease-out),
    transform 0.18s var(--ease-out);
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(4px) scale(0.96);
}

/* names printed on the sky */
.sky-label {
  font-size: 11px;
  line-height: 14px;
  color: rgba(230, 236, 255, 0.78);
  white-space: nowrap;
  text-shadow:
    0 0 3px rgba(0, 0, 10, 0.95),
    0 1px 2px rgba(0, 0, 10, 0.9);
}

.sky-label.is-r {
  margin: 8px 0 0 7px;
}

.sky-label.is-l {
  margin: 8px 0 0 -7px;
  translate: -100% 0;
}

.sky-label.is-b {
  margin-top: 10px;
  translate: -50% 0;
}

.sky-label--dso {
  font-size: 10.5px;
  color: rgba(214, 226, 255, 0.66);
}

.pin {
  margin: -34px 0 0 -14px;
  filter: drop-shadow(0 6px 6px rgba(0, 0, 10, 0.6));
  transform-origin: 14px 34px;
  animation: drop 0.45s var(--ease-out);
}

@keyframes drop {
  0% {
    opacity: 0;
    translate: 0 -14px;
  }
  60% {
    opacity: 1;
    translate: 0 2px;
  }
  100% {
    translate: 0 0;
  }
}
</style>
