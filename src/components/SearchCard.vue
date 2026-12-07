<script setup lang="ts">
import { ref } from 'vue'
import { ArrowUpDown, ChevronRight } from 'lucide-vue-next'
import { order } from '../composables/useOrder'

const spins = ref(0)

function onSwap() {
  const before = order.origin.value.id
  order.swap()
  if (order.origin.value.id !== before) spins.value += 1
}
</script>

<template>
  <div class="search panel" :class="{ 'is-locked': !order.canEdit.value }">
    <div class="search__rows">
      <button class="row" :disabled="!order.canEdit.value" @click="order.openPicker('origin')">
        <i class="mark mark--from" />
        <span class="row__text">
          <b>我的位置</b>
          <span class="row__sub">{{ order.origin.value.name }}{{ order.origin.value.sub }}</span>
        </span>
        <ChevronRight class="row__chev" />
      </button>
      <button class="row row--to" :disabled="!order.canEdit.value" @click="order.openPicker('dest')">
        <i class="mark mark--to" />
        <span v-if="order.destination.value" class="row__value">
          {{ order.destination.value.name }}<em>{{ order.destination.value.sub }}</em>
        </span>
        <span v-else class="row__placeholder">你要去哪儿</span>
      </button>
    </div>
    <button
      class="swap"
      :style="{ rotate: `${spins * 180}deg` }"
      :disabled="!order.canEdit.value"
      aria-label="交换出发地和目的地"
      @click="onSwap"
    >
      <ArrowUpDown />
    </button>
  </div>
</template>

<style scoped>
.search {
  position: relative;
  display: flex;
  align-items: center;
  padding: 6px 8px 6px 16px;
  border-radius: 14px;
  transition: opacity 0.3s var(--ease-out);
}

.search.is-locked {
  opacity: 0.86;
}

.search__rows {
  position: relative;
  flex: 1;
  min-width: 0;
}

/* the little line that joins the two markers, as on the Baidu search card */
.search__rows::before {
  content: '';
  position: absolute;
  top: 21px;
  bottom: 21px;
  left: 3.5px;
  width: 1px;
  background: var(--line);
}

.row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: 42px;
  text-align: left;
}

.row:disabled {
  cursor: default;
}

.row--to {
  height: 50px;
}

.mark {
  flex: none;
  width: 8px;
  height: 8px;
  margin-left: 0;
  border-radius: 50%;
}

.mark--from {
  background: var(--brand);
  box-shadow: 0 0 0 2.5px rgba(61, 139, 255, 0.24);
}

.mark--to {
  border: 2px solid #ff7a45;
}

.row__text {
  display: flex;
  flex: 1;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  font-size: 13px;
  line-height: 18px;
  color: var(--text-2);
}

.row__text b {
  flex: none;
  font-weight: 500;
}

.row__sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row__chev {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--text-3);
}

.row__value,
.row__placeholder {
  overflow: hidden;
  font-size: 17px;
  font-weight: 600;
  line-height: 24px;
  letter-spacing: 0.01em;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row__value em {
  margin-left: 8px;
  font-size: 13px;
  font-style: normal;
  font-weight: 400;
  color: var(--text-2);
}

.row__placeholder {
  color: var(--text-3);
}

.swap {
  display: grid;
  flex: none;
  place-items: center;
  width: 38px;
  height: 38px;
  margin-left: 6px;
  color: var(--text-1);
  background: var(--card);
  border-radius: 50%;
  transition: rotate 0.45s var(--ease-out), background 0.15s;
}

.swap:hover:not(:disabled) {
  background: var(--card-hover);
}

.swap:disabled {
  opacity: 0.6;
}

.swap svg {
  width: 16px;
  height: 16px;
}
</style>
