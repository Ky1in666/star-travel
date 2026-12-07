<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const emit = defineEmits<{ resize: [height: number] }>()
const inner = ref<HTMLElement | null>(null)
const height = ref<number | 'auto'>('auto')
let ro: ResizeObserver | null = null

onMounted(() => {
  if (!inner.value) return
  ro = new ResizeObserver(([entry]) => {
    if (!entry) return
    // border box, so the sheet grows to fit its own padding as well as the panel
    const h = Math.ceil(entry.borderBoxSize[0]?.blockSize ?? entry.target.getBoundingClientRect().height)
    height.value = h
    emit('resize', h)
  })
  ro.observe(inner.value)
})

onBeforeUnmount(() => ro?.disconnect())
</script>

<template>
  <div class="sheet" :style="{ height: typeof height === 'number' ? `${height}px` : 'auto' }">
    <div ref="inner" class="sheet__inner">
      <Transition name="swap">
        <slot />
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.sheet {
  position: absolute;
  bottom: 0;
  left: 50%;
  z-index: 6;
  width: min(100%, var(--col-w));
  overflow: hidden;
  /* clip, not hidden: a hidden box can still be scrolled, which sheared the top off the receipt */
  overflow: clip;
  background: var(--panel);
  border: 1px solid var(--line);
  border-bottom: 0;
  border-radius: 18px 18px 0 0;
  -webkit-backdrop-filter: blur(22px) saturate(150%);
  backdrop-filter: blur(22px) saturate(150%);
  transform: translateX(-50%);
  transition: height 0.34s var(--ease-out);
}

.sheet__inner {
  position: relative;
  padding: 12px 14px calc(12px + env(safe-area-inset-bottom, 0px));
}

@media (min-width: 600px) {
  .sheet {
    bottom: 12px;
    border-bottom: 1px solid var(--line);
    border-radius: 18px;
  }
}
</style>
