<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import HomeAiAssistant from './HomeAiAssistant.vue'
import { useAuth } from '../composables/useAuth'
import { schoolLabelById } from '../data/schools'

const route = useRoute()
const router = useRouter()
const { role, username, schoolId, logout } = useAuth()

const schoolLabel = computed(() => (schoolId.value ? schoolLabelById(schoolId.value) : ''))

const active = computed(() => route.name ?? '')
const coursesNavActive = computed(() => route.name === 'courses' || String(route.path).startsWith('/course/'))
const adminOverviewActive = computed(() => route.name === 'admin-home')
const adminAnalyticsActive = computed(() =>
  [
    'admin-analytics',
    'admin-analytics-feedback-stats',
    'admin-analytics-feedback-organize',
    'admin-analytics-views',
    'admin-analytics-personas',
  ].includes(route.name),
)
const adminUsersActive = computed(() => route.name === 'admin-registered-users')
const adminModerationActive = computed(() => route.name === 'admin-moderation')

const teacherWorkbenchActive = computed(
  () =>
    route.name === 'teacher-home' ||
    route.name === 'teacher-reviews' ||
    (typeof route.path === 'string' && route.path.startsWith('/teacher/workspace')),
)
const teacherClassroomActive = computed(() =>
  ['teacher-classroom', 'teacher-classroom-prep', 'teacher-classroom-live'].includes(route.name),
)
const teacherHomeworkActive = computed(() =>
  ['teacher-homework', 'teacher-homework-actions', 'teacher-assign-work', 'teacher-check-work'].includes(route.name),
)

const isStudent = computed(() => role.value === 'student')
const isTeacher = computed(() => role.value === 'teacher')
const isAdmin = computed(() => role.value === 'admin')

const brandTo = computed(() => {
  if (isTeacher.value) return '/teacher'
  if (isAdmin.value) return '/admin'
  return '/'
})

const roleLabel = computed(() => {
  if (isTeacher.value) return '教师端'
  if (isAdmin.value) return '管理端'
  return '学生端'
})

const menuOpen = ref(false)
const aiOpenSignal = ref(0)

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
  }
)

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function openAiNow() {
  aiOpenSignal.value++
}

function doLogout() {
  logout()
  router.push({ path: '/login' })
}
</script>

<template>
  <header class="top-nav">
    <div class="top-nav-inner">
      <router-link class="brand" :to="brandTo">
        <span class="brand-mark">策</span>
        <span class="brand-text-wrap">
          <span class="brand-text">策算学堂</span>
          <span class="brand-sub">StratAlgo Academy · {{ roleLabel }}</span>
        </span>
      </router-link>

      <nav v-if="isStudent" class="nav-links" aria-label="主导航">
        <router-link :class="{ active: active === 'home' }" to="/" @click="openAiNow">首页</router-link>
        <router-link :class="{ active: coursesNavActive }" to="/courses">微课列表</router-link>
        <router-link :class="{ active: active === 'about' }" to="/about">关于我们</router-link>
        <HomeAiAssistant :force-open-signal="aiOpenSignal" />
      </nav>

      <nav v-else-if="isTeacher" class="nav-links teacher-nav-links" aria-label="教师导航">
        <div class="teacher-core-nav">
          <router-link :class="{ active: teacherWorkbenchActive }" to="/teacher">工作台</router-link>
          <router-link :class="{ active: teacherClassroomActive }" to="/teacher/classroom">课堂</router-link>
          <router-link :class="{ active: teacherHomeworkActive }" to="/teacher/homework">作业</router-link>
        </div>
        <HomeAiAssistant :force-open-signal="aiOpenSignal" variant="teacher" />
      </nav>

      <nav v-else-if="isAdmin" class="nav-links" aria-label="管理导航">
        <router-link :class="{ active: adminOverviewActive }" to="/admin">数据概览</router-link>
        <router-link :class="{ active: adminUsersActive }" to="/admin/registered-users">注册统计</router-link>
        <router-link :class="{ active: adminAnalyticsActive }" to="/admin/analytics">学情分析</router-link>
        <router-link :class="{ active: adminModerationActive }" to="/admin/moderation">审核日志</router-link>
      </nav>

      <div class="nav-right">
        <span class="user-chip" :title="[roleLabel, schoolLabel, username].filter(Boolean).join(' · ')">{{
          schoolLabel ? `${roleLabel} · ${schoolLabel} · ${username || '—'}` : `${roleLabel} · ${username || '—'}`
        }}</span>
        <button type="button" class="logout-btn" @click="doLogout">切换账号</button>
        <router-link v-if="isStudent" class="cta-button" to="/courses">开始学习</router-link>
        <button
          type="button"
          class="menu-toggle"
          :aria-expanded="menuOpen"
          aria-controls="mobile-nav"
          aria-label="打开菜单"
          @click="toggleMenu"
        >
          <span class="burger" :class="{ open: menuOpen }" />
        </button>
      </div>
    </div>

    <div id="mobile-nav" class="mobile-drawer" :class="{ open: menuOpen }">
      <template v-if="isStudent">
        <router-link :class="{ active: active === 'home' }" to="/" @click="openAiNow">首页</router-link>
        <router-link :class="{ active: coursesNavActive }" to="/courses">微课列表</router-link>
        <router-link :class="{ active: active === 'about' }" to="/about">关于我们</router-link>
        <div class="mobile-ai"><HomeAiAssistant :force-open-signal="aiOpenSignal" /></div>
        <router-link class="mobile-cta" to="/courses">开始学习</router-link>
      </template>
      <template v-else-if="isTeacher">
        <router-link :class="{ active: teacherWorkbenchActive }" to="/teacher">工作台</router-link>
        <router-link :class="{ active: teacherClassroomActive }" to="/teacher/classroom">课堂</router-link>
        <router-link :class="{ active: teacherHomeworkActive }" to="/teacher/homework">作业</router-link>
        <div class="mobile-ai"><HomeAiAssistant :force-open-signal="aiOpenSignal" variant="teacher" /></div>
      </template>
      <template v-else-if="isAdmin">
        <router-link :class="{ active: adminOverviewActive }" to="/admin">数据概览</router-link>
        <router-link :class="{ active: adminUsersActive }" to="/admin/registered-users">注册统计</router-link>
        <router-link :class="{ active: adminAnalyticsActive }" to="/admin/analytics">学情分析</router-link>
        <router-link :class="{ active: adminModerationActive }" to="/admin/moderation">审核日志</router-link>
      </template>
      <div class="mobile-user">
        {{
          schoolLabel ? `${roleLabel} · ${schoolLabel} · ${username || '—'}` : `${roleLabel} · ${username || '—'}`
        }}
      </div>
      <button type="button" class="mobile-logout" @click="doLogout">切换账号</button>
    </div>
  </header>
</template>

<style scoped>
.top-nav {
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border);
  backdrop-filter: blur(16px) saturate(1.2);
  box-shadow: var(--shadow-sm);
}

.top-nav-inner {
  width: min(1180px, calc(100% - 40px));
  margin: 0 auto;
  height: 68px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  text-decoration: none;
  min-width: 0;
}

.brand-mark {
  flex-shrink: 0;
  font-weight: 900;
  font-size: 1.15rem;
  color: var(--gold);
  background: linear-gradient(145deg, rgba(245, 166, 35, 0.2), rgba(26, 47, 90, 0.08));
  border: 1px solid rgba(245, 166, 35, 0.35);
  border-radius: 12px;
  padding: 8px 11px;
  line-height: 1;
}

.brand-text-wrap {
  display: flex;
  flex-direction: column;
  gap: 0;
  line-height: 1.15;
  min-width: 0;
}

.brand-text {
  font-weight: 800;
  font-size: 1.05rem;
  color: var(--text-h);
  letter-spacing: 0.02em;
}

.brand-sub {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
}

.nav-links a {
  color: var(--text);
  text-decoration: none;
  padding: 8px 14px;
  border-radius: 999px;
  transition:
    background 0.2s,
    color 0.2s;
}

.nav-links a:hover {
  color: var(--text-h);
  background: var(--brand-bg-subtle);
}

.nav-links a.active {
  color: var(--brand);
  background: rgba(245, 166, 35, 0.16);
  border: 1px solid rgba(245, 166, 35, 0.35);
  padding: 7px 13px;
}

@media (prefers-color-scheme: dark) {
  .nav-links a.active {
    color: var(--gold-hover);
  }
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-chip {
  display: none;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-muted);
}

@media (min-width: 900px) {
  .user-chip {
    display: inline-block;
  }
}

.logout-btn {
  height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg-elevated);
  color: var(--text-h);
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.logout-btn:hover {
  border-color: rgba(245, 166, 35, 0.45);
  color: var(--brand);
}

.mobile-user {
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-muted);
}

.mobile-logout {
  margin-top: 4px;
  text-align: center;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: transparent;
  color: var(--text-h);
  font-weight: 700;
  cursor: pointer;
}

.cta-button {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 40px;
  padding: 0 18px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%);
  color: #fff;
  font-weight: 700;
  font-size: 14px;
  box-shadow: 0 4px 14px rgba(26, 47, 90, 0.25);
  transition:
    transform 0.15s,
    box-shadow 0.2s;
}
.cta-button:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(26, 47, 90, 0.32);
}

.menu-toggle {
  display: none;
  width: 44px;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg-elevated);
  cursor: pointer;
  align-items: center;
  justify-content: center;
  padding: 0;
}

.burger {
  width: 18px;
  height: 2px;
  background: var(--text-h);
  border-radius: 1px;
  position: relative;
  transition: background 0.2s;
}
.burger::before,
.burger::after {
  content: '';
  position: absolute;
  left: 0;
  width: 18px;
  height: 2px;
  background: var(--text-h);
  border-radius: 1px;
  transition: transform 0.2s;
}
.burger::before {
  top: -6px;
}
.burger::after {
  top: 6px;
}
.burger.open {
  background: transparent;
}
.burger.open::before {
  transform: translateY(6px) rotate(45deg);
}
.burger.open::after {
  transform: translateY(-6px) rotate(-45deg);
}

.mobile-drawer {
  display: none;
  flex-direction: column;
  gap: 4px;
  padding: 8px 20px 16px;
  border-top: 1px solid var(--border);
  background: var(--bg-elevated);
  backdrop-filter: blur(12px);
}

.mobile-drawer a {
  text-decoration: none;
  color: var(--text-h);
  font-weight: 600;
  padding: 12px 14px;
  border-radius: 12px;
}

.mobile-drawer a.active {
  background: rgba(245, 166, 35, 0.14);
  border: 1px solid rgba(245, 166, 35, 0.3);
}

.mobile-ai {
  padding: 6px 4px;
}

.mobile-drawer.open {
  display: flex;
}

.mobile-cta {
  margin-top: 6px;
  text-align: center;
  background: linear-gradient(135deg, var(--brand), var(--brand-soft)) !important;
  color: #fff !important;
}

@media (max-width: 820px) {
  .nav-links {
    display: none;
  }
  .nav-right .cta-button {
    display: none;
  }
  .menu-toggle {
    display: inline-flex;
  }
  .mobile-drawer.open {
    display: flex;
  }
}

@media (min-width: 821px) {
  .mobile-drawer {
    display: none !important;
  }
}

.teacher-nav-links {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.teacher-core-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-right: auto;
}

.teacher-core-nav a {
  font-size: 14px;
  padding: 8px 10px;
}

@media (max-width: 960px) {
  .teacher-core-nav a {
    font-size: 13px;
    padding: 8px 8px;
  }
}
</style>
