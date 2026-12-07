<script setup lang="ts">
defineProps<{ type: string }>()
</script>

<template>
  <svg viewBox="0 0 72 40" aria-hidden="true">
    <template v-if="type === 'express'">
      <path class="body" d="M22 16C26 10.5 34 8 44 8.5L40 14C34 14 28 14.8 22 16Z" />
      <path class="body" d="M5 25.5C13 19.5 23 15.5 35 14.5C46 13.5 58 16.5 68 22.5C58 26.5 46 28.5 34 28.5C22 28.5 11 27.5 5 25.5Z" />
      <path class="glass" d="M31 18.5C37 17 45 17.5 51 20C45 21.6 37 21.4 31 20.3Z" />
      <ellipse class="jet" cx="5.5" cy="25.5" rx="4" ry="2.2" />
    </template>
    <template v-else-if="type === 'pool'">
      <path class="body" d="M8 28.5V19C8 14.5 11 12.5 16 12.5H52C58 12.5 64 16.5 66 21.5L67 26C67.2 27.5 66.2 28.5 64.5 28.5H8Z" />
      <rect class="glass" x="14" y="16.5" width="7" height="5" rx="1.5" />
      <rect class="glass" x="24" y="16.5" width="7" height="5" rx="1.5" />
      <rect class="glass" x="34" y="16.5" width="7" height="5" rx="1.5" />
      <path class="glass" d="M53 16.5H57C60 16.5 63 18.5 64.5 21.5H53Z" />
      <ellipse class="jet" cx="8" cy="23" rx="3.2" ry="3" />
    </template>
    <template v-else-if="type === 'premium'">
      <path class="body" d="M4 26.5C4 22.5 8 20.5 14 19.5C20 13.5 30 10.5 42 10.5C54 10.5 63 15.5 68 22.5C68.5 24.5 67.5 26.5 65 26.5C65 26.5 4.8 26.5 4 26.5Z" />
      <path class="glass" d="M23 19C28 14.5 35 13 42 13.2L43 18.6C36 19 29 19.2 23 19Z" />
      <ellipse class="jet" cx="4.8" cy="24.5" rx="3.6" ry="2" />
    </template>
    <template v-else-if="type === 'lux'">
      <path class="body" d="M3 26.5C3 22.5 6 20.8 11 20.2L19 19C25 13.5 35 11 47 11C57 11 65 15 69.5 22V24.5C69.5 25.8 68.7 26.5 67.2 26.5C67.2 26.5 4 26.5 3 26.5Z" />
      <path class="glass" d="M24 18.3C28 15 34 13.6 40 13.6L41 18.3Z" />
      <path class="glass" d="M43.5 13.7C50 13.8 56 15.6 60.5 18.6L43.5 18.3Z" />
      <ellipse class="jet" cx="3.8" cy="24" rx="3.6" ry="2" />
    </template>
    <template v-else>
      <path class="body" d="M6 28.5V16C6 12.3 8.3 10.5 12 10.5H46C54 10.5 60 14 63 19L65 23V25.5C65 27.5 64 28.5 62 28.5H6Z" />
      <rect class="glass" x="12" y="14.5" width="8" height="5.5" rx="1.5" />
      <rect class="glass" x="23" y="14.5" width="8" height="5.5" rx="1.5" />
      <rect class="glass" x="34" y="14.5" width="8" height="5.5" rx="1.5" />
      <path class="glass" d="M47 14.5H49C53 14.5 57 16.5 59.5 20H47Z" />
      <ellipse class="jet" cx="6.5" cy="22" rx="3" ry="3.2" />
    </template>
  </svg>
</template>

<style scoped>
.body {
  fill: currentColor;
}

.glass {
  fill: var(--glass, rgba(61, 139, 255, 0.55));
}

.jet {
  fill: #7ad9ff;
  filter: drop-shadow(0 0 3px rgba(122, 217, 255, 0.95));
}
</style>
