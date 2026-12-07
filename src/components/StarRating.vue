<script setup lang="ts">
import { Star } from 'lucide-vue-next'

defineProps<{ modelValue: number }>()
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
</script>

<template>
  <div class="stars" role="radiogroup" aria-label="评分">
    <button
      v-for="i in 5"
      :key="i"
      class="stars__btn"
      role="radio"
      :aria-checked="modelValue === i"
      :aria-label="`${i} 星`"
      :class="{ on: i <= modelValue }"
      :style="{ transitionDelay: `${i * 20}ms` }"
      @click="emit('update:modelValue', i)"
    >
      <Star />
    </button>
  </div>
</template>

<style scoped>
.stars {
  display: flex;
  gap: 2px;
}

.stars__btn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  color: var(--text-3);
  transition:
    color 0.2s,
    scale 0.3s var(--ease-out);
}

.stars__btn svg {
  width: 24px;
  height: 24px;
}

.stars__btn.on {
  color: #ffb547;
  scale: 1.12;
}

.stars__btn.on svg {
  fill: currentColor;
}

.stars__btn:hover {
  scale: 1.16;
}
</style>
