<script setup lang="ts">
const props = defineProps<{ body: string }>()

/** Highlight, mid-tone and shadow colours per body, used as a lit sphere. */
const COLORS: Record<string, [string, string, string]> = {
  earth: ['#8fd8ff', '#1f6fe0', '#0a2a6b'],
  moon: ['#eeeeef', '#9a9aa0', '#4d4d55'],
  venus: ['#fff3cf', '#e5b96a', '#8a5a1e'],
  mars: ['#ffb996', '#d9502a', '#5e1a0c'],
  jupiter: ['#f5e0c6', '#c08a5e', '#5a3420'],
  saturn: ['#faeac4', '#d2ab6c', '#6a4a22'],
  mercury: ['#ded7cd', '#8f857a', '#403a33'],
  uranus: ['#d9fcff', '#6fd3dc', '#1d6a78'],
  neptune: ['#b0c9ff', '#3a6be8', '#102a80'],
  star: ['#ffffff', '#9fc2ff', '#3358c8'],
}

const uid = Math.random().toString(36).slice(2, 7)
const ringed = props.body === 'saturn' || props.body === 'uranus'
const band = props.body === 'jupiter' || props.body === 'saturn'
</script>

<template>
  <svg class="dot" viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
    <defs>
      <radialGradient :id="`pg-${uid}`" cx="0.36" cy="0.32" r="0.8">
        <stop offset="0" :stop-color="COLORS[body]?.[0] ?? '#fff'" />
        <stop offset="0.55" :stop-color="COLORS[body]?.[1] ?? '#888'" />
        <stop offset="1" :stop-color="COLORS[body]?.[2] ?? '#222'" />
      </radialGradient>
      <clipPath :id="`cut-${uid}`"><circle cx="20" cy="20" r="13" /></clipPath>
    </defs>

    <template v-if="body === 'star'">
      <path d="M20 4l3.2 12.8L36 20l-12.8 3.2L20 36l-3.2-12.8L4 20l12.8-3.2z" :fill="`url(#pg-${uid})`" />
      <circle cx="20" cy="20" r="4" fill="#fff" />
    </template>

    <template v-else>
      <ellipse v-if="ringed" cx="20" cy="20" rx="19" :ry="body === 'saturn' ? 6 : 4" fill="none" stroke="#e2c98f" stroke-width="2" :transform="body === 'saturn' ? 'rotate(-18 20 20)' : 'rotate(68 20 20)'" />
      <circle cx="20" cy="20" r="13" :fill="`url(#pg-${uid})`" />
      <path
        v-if="band"
        d="M7.6 15.5h24.8M7.2 21h25.6M9.2 26h21.6"
        stroke="rgba(255,255,255,0.22)"
        stroke-width="2"
        fill="none"
        :clip-path="`url(#cut-${uid})`"
      />
    </template>
  </svg>
</template>

<style scoped>
.dot {
  display: block;
  flex: none;
  border-radius: 50%;
  box-shadow: 0 0 12px -2px rgba(160, 190, 255, 0.55);
}
</style>
