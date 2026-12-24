<script setup>
import TopNav from './components/TopNav.vue'
import { ref, onMounted, onBeforeUnmount, computed, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const showTopNav = computed(() => !route.meta.public)

const showLoading = ref(true)

function syncLandscapeMode() {
  const root = document.documentElement
  const w = window.innerWidth
  const h = window.innerHeight
  const portraitViewport = w < h
  const path = route.path || ''

  /** 需要竖向自适应的仿真实验（禁止整页旋转） */
  const allowPortraitLayout =
    path.includes('/simulation/course-schedule') ||
    path.includes('/simulation/snack-shop') ||
    path.includes('/simulation/children-day')

  root.classList.toggle('allow-portrait-layout', allowPortraitLayout)

  const isPhoneLike = window.matchMedia('(max-width: 768px) and (pointer: coarse)').matches
  const forceRotate = portraitViewport && isPhoneLike && !allowPortraitLayout

  root.classList.toggle('is-portrait', forceRotate)
  root.classList.toggle('is-landscape', !forceRotate)
}

function tryLockLandscape() {
  const path = route.path || ''
  if (
    path.includes('/simulation/course-schedule') ||
    path.includes('/simulation/snack-shop') ||
    path.includes('/simulation/children-day')
  ) {
    return
  }
  try {
    screen.orientation?.lock?.('landscape')?.catch?.(() => {})
  } catch {
    /* 多数浏览器需全屏才允许锁定，失败时依赖 CSS 旋转 */
  }
}

onMounted(() => {
  syncLandscapeMode()
  tryLockLandscape()
  window.addEventListener('resize', syncLandscapeMode)
  window.addEventListener('orientationchange', syncLandscapeMode)

  window.setTimeout(() => {
    showLoading.value = false
  }, 600)
})

watch(() => route.path, () => {
  syncLandscapeMode()
  tryLockLandscape()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', syncLandscapeMode)
  window.removeEventListener('orientationchange', syncLandscapeMode)
})
</script>

<template>
  <div class="app-shell">
    <TopNav v-if="showTopNav" />
    <main class="app-main" :class="{ 'app-main--full': !showTopNav }">
      <router-view />
    </main>

    <div v-if="showLoading" class="loading-overlay" aria-live="polite">
      <div class="brand-mark-loading" aria-hidden="true">策</div>
      <div class="spinner" aria-hidden="true"></div>
      <div class="loading-text">加载中…</div>
    </div>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
}
.app-main {
  flex: 1;
  min-width: 0;
  overflow-x: hidden;
}
.app-main--full {
  display: flex;
  flex-direction: column;
}

.loading-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(248, 249, 252, 0.72);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  backdrop-filter: blur(14px);
}

:global(.dark) .loading-overlay {
  background: rgba(13, 17, 23, 0.72);
}

.brand-mark-loading {
  font-weight: 900;
  font-size: 1.75rem;
  color: #f5a623;
  width: 52px;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md, 14px);
  border: 1px solid rgba(245, 166, 35, 0.35);
  background: rgba(245, 166, 35, 0.12);
  margin-bottom: 4px;
}

.spinner {
  width: 44px;
  height: 44px;
  border-radius: 999px;
  border: 3px solid rgba(26, 47, 90, 0.12);
  border-top-color: #f5a623;
  animation: spin 0.85s linear infinite;
}

.loading-text {
  font-weight: 900;
  color: var(--text-h);
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
