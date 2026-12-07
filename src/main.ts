import { createApp } from 'vue'
import App from './App.vue'
import './styles.css'

if (import.meta.env.DEV) {
  // collect runtime and WebGL shader errors so they can be read from devtools or automation
  const errors: string[] = []
  ;(window as unknown as { __starErrors: string[] }).__starErrors = errors
  window.addEventListener('error', (e) => errors.push(`error: ${e.message}`))
  window.addEventListener('unhandledrejection', (e) => errors.push(`rejection: ${String(e.reason)}`))
  for (const level of ['error', 'warn'] as const) {
    const original = console[level].bind(console)
    console[level] = (...args: unknown[]) => {
      errors.push(`${level}: ${args.map(String).join(' ').slice(0, 1500)}`)
      original(...args)
    }
  }
}

createApp(App).mount('#app')
