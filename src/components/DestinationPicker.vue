<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowLeft, Clock, Search, X } from 'lucide-vue-next'
import { order } from '../composables/useOrder'
import { DESTS, byId, type Dest } from '../lib/data'
import PlaceRow from './PlaceRow.vue'

const open = order.pickerOpen
const mode = order.pickerMode
const q = ref('')
const inputEl = ref<HTMLInputElement | null>(null)

const isDest = computed(() => mode.value === 'dest')
/** Places you can pick in this mode: anything but the point already set on the other end. */
const list = computed(() =>
  isDest.value
    ? DESTS.filter((d) => d.id !== order.origin.value.id)
    : DESTS.filter((d) => d.canOrigin && d.id !== order.destination.value?.id),
)

const matches = (d: Dest, needle: string) =>
  [d.name, d.sub, d.blurb, ...d.keywords].some((s) => s.toLowerCase().includes(needle))

const results = computed(() => {
  const needle = q.value.trim().toLowerCase()
  return needle ? list.value.filter((d) => matches(d, needle)) : []
})
const hot = computed(() => list.value.filter((d) => d.hot))
const recent = computed(() => order.history.value.map(byId).filter((d): d is Dest => !!d && list.value.includes(d)))
const groups = computed(() => [
  { title: '太阳系', items: list.value.filter((d) => d.body !== 'star') },
  { title: '系外恒星', items: list.value.filter((d) => d.body === 'star') },
].filter((g) => g.items.length > 0))

watch(open, (value) => {
  if (!value) return
  q.value = ''
  nextTick(() => inputEl.value?.focus())
})

function pick(place: Dest) {
  if (isDest.value) order.chooseDest(place)
  else order.chooseOrigin(place)
}
</script>

<template>
  <Transition name="picker">
    <div v-if="open" class="picker" role="dialog" aria-modal="true" :aria-label="isDest ? '选择目的地' : '选择出发地'">
      <div class="picker__backdrop" @click="order.closePicker()" />
      <div class="picker__panel">
        <div class="picker__head">
          <button class="icon-btn" aria-label="返回" @click="order.closePicker()"><ArrowLeft /></button>
          <label class="picker__field">
            <Search class="picker__search" />
            <input
              ref="inputEl"
              v-model="q"
              :placeholder="isDest ? '搜星球、空间站、恒星' : '选择出发地'"
              aria-label="搜索地点"
            />
            <button v-if="q" class="picker__clear" aria-label="清空" @click="q = ''"><X /></button>
          </label>
          <button class="picker__cancel" @click="order.closePicker()">取消</button>
        </div>

        <div class="picker__body">
          <template v-if="!q.trim()">
            <section v-if="isDest && recent.length" class="chips-wrap">
              <h3><Clock />最近去过</h3>
              <div class="chips">
                <button v-for="d in recent" :key="d.id" class="chip" @click="pick(d)">{{ d.name }}{{ d.sub }}</button>
              </div>
            </section>
            <section v-if="isDest && hot.length">
              <h3>热门目的地</h3>
              <PlaceRow v-for="d in hot" :key="d.id" :place="d" @pick="pick" />
            </section>
            <section v-for="g in groups" :key="g.title">
              <h3>{{ g.title }}</h3>
              <PlaceRow v-for="d in g.items" :key="d.id" :place="d" @pick="pick" />
            </section>
          </template>
          <template v-else>
            <section v-if="results.length">
              <h3>找到 {{ results.length }} 个地点</h3>
              <PlaceRow v-for="d in results" :key="d.id" :place="d" @pick="pick" />
            </section>
            <p v-else class="picker__empty">没有找到“{{ q }}”，试试“木星”或“织女”</p>
          </template>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.picker {
  position: fixed;
  inset: 0;
  z-index: 15;
}

.picker__backdrop {
  position: absolute;
  inset: 0;
  background: rgba(4, 5, 18, 0.5);
  -webkit-backdrop-filter: blur(4px);
  backdrop-filter: blur(4px);
}

.picker__panel {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  display: flex;
  flex-direction: column;
  width: min(100%, var(--col-w));
  background: var(--sheet-solid);
  border-right: 1px solid var(--line);
  border-left: 1px solid var(--line);
  transform: translateX(-50%);
}

.picker__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: calc(env(safe-area-inset-top, 0px) + 12px) 12px 10px;
}

.picker__field {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 8px 0 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 999px;
}

.picker__search {
  flex: none;
  width: 17px;
  height: 17px;
  color: var(--text-3);
}

.picker__field input {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  line-height: 20px;
  color: var(--text-1);
}

.picker__clear {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  color: var(--text-3);
  background: var(--line);
  border-radius: 50%;
}

.picker__clear svg {
  width: 13px;
  height: 13px;
}

.picker__cancel {
  flex: none;
  padding: 8px;
  font-size: 14px;
  line-height: 18px;
  color: var(--text-2);
}

.picker__body {
  flex: 1;
  padding: 4px 14px calc(20px + env(safe-area-inset-bottom, 0px));
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--line) transparent;
}

.picker__body::-webkit-scrollbar {
  width: 6px;
}

.picker__body::-webkit-scrollbar-thumb {
  background: var(--line);
  border-radius: 3px;
}

h3 {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 14px 4px 4px;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  color: var(--text-3);
}

h3 svg {
  width: 13px;
  height: 13px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 4px 4px;
}

.chip {
  padding: 6px 12px;
  font-size: 13px;
  line-height: 18px;
  color: var(--text-1);
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 999px;
}

.chip:hover {
  background: var(--card-hover);
}

.picker__empty {
  margin: 48px 20px;
  font-size: 14px;
  line-height: 22px;
  color: var(--text-3);
  text-align: center;
}

.picker-enter-active .picker__panel,
.picker-leave-active .picker__panel {
  transition:
    opacity 0.28s var(--ease-out),
    translate 0.28s var(--ease-out);
}

.picker-enter-active .picker__backdrop,
.picker-leave-active .picker__backdrop {
  transition: opacity 0.28s;
}

.picker-enter-from .picker__panel,
.picker-leave-to .picker__panel {
  opacity: 0;
  translate: 0 -14px;
}

.picker-enter-from .picker__backdrop,
.picker-leave-to .picker__backdrop {
  opacity: 0;
}
</style>
