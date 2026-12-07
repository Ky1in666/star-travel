<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import type { Dest } from '../lib/data'
import PlanetDot from './PlanetDot.vue'

defineProps<{ place: Dest }>()
defineEmits<{ pick: [place: Dest] }>()
</script>

<template>
  <button class="row" @click="$emit('pick', place)">
    <PlanetDot :body="place.body" />
    <span class="row__text">
      <span class="row__name">{{ place.name }}<em>{{ place.sub }}</em></span>
      <span class="row__meta">{{ place.kmText }} · {{ place.lightText }}</span>
    </span>
    <span class="row__tags"><i v-for="t in place.tags.slice(0, 1)" :key="t">{{ t }}</i></span>
    <ChevronRight class="row__chev" />
  </button>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 4px;
  text-align: left;
  border-bottom: 1px solid var(--line);
  transition: background 0.15s;
}

.row:hover {
  background: var(--card);
}

.row__text {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 2px;
}

.row__name {
  overflow: hidden;
  font-size: 15px;
  font-weight: 500;
  line-height: 20px;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row__name em {
  margin-left: 6px;
  font-size: 13px;
  font-style: normal;
  font-weight: 400;
  color: var(--text-2);
}

.row__meta {
  font-size: 11px;
  line-height: 15px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.row__tags {
  display: flex;
  flex: none;
  gap: 4px;
}

.row__tags i {
  padding: 2px 7px;
  font-size: 11px;
  font-style: normal;
  line-height: 15px;
  color: var(--brand);
  background: var(--brand-soft);
  border-radius: 999px;
}

.row__chev {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--text-3);
}
</style>
