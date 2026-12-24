<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { DEMO_ACCOUNTS } from '../auth/demoAccounts'
import { portalPathForRole } from '../auth/portalRedirect'
import { login } from '../composables/useAuth'
import { DEFAULT_SCHOOL_ID, SCHOOL_OPTIONS } from '../data/schools'
import { REGISTER_FROM_KEYS, REGISTER_FROM_LABEL, normalizeRegisterFrom } from '../auth/registerFrom'

const router = useRouter()
const route = useRoute()

/** @type {import('vue').Ref<'student'|'teacher'|'admin'>} */
const portal = ref('student')
const schoolId = ref(DEFAULT_SCHOOL_ID)
const username = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)
const registeredOk = ref(false)

watch(
  () => route.query.registered,
  (v) => {
    registeredOk.value = v === '1'
  },
  { immediate: true },
)

/** 注册成功跳转或直达登录时带 ?from=teacher 等，自动选中对应入口，避免用错入口登录失败 */
watch(
  () => route.query.from,
  (v) => {
    if (typeof v !== 'string' || !REGISTER_FROM_KEYS.includes(v)) return
    portal.value = /** @type {'student'|'teacher'|'admin'} */ (v)
  },
  { immediate: true },
)

const demoHint = computed(() =>
  DEMO_ACCOUNTS.map((a) => `${a.label}：${a.username} / ${a.password}`).join(' · '),
)

const registerFrom = computed(() => normalizeRegisterFrom(route.query.from))

const registerMainLine = computed(() => {
  if (!registeredOk.value) return ''
  const end = REGISTER_FROM_LABEL[registerFrom.value]
  return `注册成功，请使用新账号在「${end}」登录。`
})

const registerTo = computed(() => ({
  path: '/register',
  query: { from: portal.value },
}))

async function onSubmit() {
  error.value = ''
  busy.value = true
  try {
    const res = login(portal.value, username.value, password.value, schoolId.value)
    if (!res.ok) {
      error.value = res.message
      return
    }
    const redir = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    const home = portalPathForRole(portal.value)
    const safeStudentReturn =
      redir.startsWith('/') &&
      !redir.startsWith('//') &&
      redir !== '/login' &&
      !redir.startsWith('/teacher') &&
      !redir.startsWith('/admin')
    if (portal.value === 'student' && safeStudentReturn) {
      router.replace(redir)
      return
    }
    router.replace(home)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-brand">
        <span class="mark">策</span>
        <div>
          <h1 class="title">策算学堂</h1>
          <p class="sub">请先选择入口并登录</p>
        </div>
      </div>

      <div class="portal-grid" role="radiogroup" aria-label="选择入口">
        <button
          type="button"
          class="portal-tile"
          :class="{ active: portal === 'student' }"
          @click="portal = 'student'"
        >
          <span class="portal-icon" aria-hidden="true">📘</span>
          <span class="portal-name">学生端</span>
          <span class="portal-desc">微课学习、练习与仿真</span>
        </button>
        <button
          type="button"
          class="portal-tile"
          :class="{ active: portal === 'teacher' }"
          @click="portal = 'teacher'"
        >
          <span class="portal-icon" aria-hidden="true">👩‍🏫</span>
          <span class="portal-name">教师端</span>
          <span class="portal-desc">点评、班级与作业批改</span>
        </button>
        <button
          type="button"
          class="portal-tile"
          :class="{ active: portal === 'admin' }"
          @click="portal = 'admin'"
        >
          <span class="portal-icon" aria-hidden="true">📊</span>
          <span class="portal-name">管理端</span>
          <span class="portal-desc">数据统计与运营看板</span>
        </button>
      </div>

      <p v-if="portal === 'teacher' || portal === 'admin'" class="portal-staff-hint muted small">
        教师端 / 管理端<strong>不再提供固定演示密码</strong>：请先点下方「没有账号？点击注册」在本入口创建账号，再于当前入口登录。学生端仍可选用底部 <span class="mono">student</span> 演示账号快速体验。
      </p>

      <template v-if="registeredOk">
        <p class="ok-banner" role="status">{{ registerMainLine }}</p>
        <p v-if="registeredOk && registerFrom === 'student'" class="ok-sub muted small">
          学生端也可使用底部演示账号 <span class="mono">student</span> / <span class="mono">student123</span> 快速体验。
        </p>
        <p class="ok-persist muted small">
          您刚才注册的信息仍保存在本机浏览器；在未清除本站数据、未整站卸载缓存、未更换浏览器或设备的情况下不会丢失，可在管理端「注册统计」按注册来源查看对应分栏。
        </p>
      </template>

      <form class="login-form" @submit.prevent="onSubmit">
        <label class="field">
          <span class="lbl">学校</span>
          <select v-model="schoolId" class="field-select" required>
            <option v-for="s in SCHOOL_OPTIONS" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </label>
        <label class="field">
          <span class="lbl">账号</span>
          <input v-model.trim="username" type="text" autocomplete="username" required placeholder="请输入账号" />
        </label>
        <label class="field">
          <span class="lbl">密码</span>
          <input
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
            placeholder="请输入密码"
          />
        </label>
        <p v-if="error" class="err" role="alert">{{ error }}</p>
        <button type="submit" class="btn-submit" :disabled="busy">
          {{ busy ? '登录中…' : '登录' }}
        </button>
      </form>

      <div class="auth-links">
        <router-link :to="registerTo">没有账号？点击注册</router-link>
      </div>

      <p class="demo-hint muted small">{{ demoHint }}</p>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100svh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px 40px;
  background:
    radial-gradient(1200px 600px at 10% -10%, rgba(245, 166, 35, 0.18), transparent 55%),
    radial-gradient(900px 500px at 100% 20%, rgba(26, 47, 90, 0.12), transparent 50%),
    var(--bg);
}

.login-card {
  width: min(440px, 100%);
  padding: 28px 26px 22px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-strong);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-lg);
}

.login-brand {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 22px;
}

.mark {
  flex-shrink: 0;
  font-weight: 900;
  font-size: 1.35rem;
  color: var(--gold);
  border: 1px solid rgba(245, 166, 35, 0.4);
  border-radius: 14px;
  padding: 10px 12px;
  line-height: 1;
  background: rgba(245, 166, 35, 0.12);
}

.title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 900;
  color: var(--text-h);
  letter-spacing: 0.02em;
}

.sub {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--text-muted);
}

.portal-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  margin-bottom: 22px;
}

.portal-staff-hint {
  margin: -8px 0 16px;
  padding: 10px 12px;
  line-height: 1.55;
  border-radius: 12px;
  border: 1px dashed var(--border-strong);
  background: rgba(26, 47, 90, 0.05);
}

.portal-staff-hint .mono {
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 13px;
}

@media (min-width: 520px) {
  .login-card {
    width: min(520px, 100%);
    padding: 30px 28px 24px;
  }
  .portal-grid {
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
  }
}

.portal-tile {
  text-align: left;
  padding: 12px 12px 12px 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.35);
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s,
    background 0.2s;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font: inherit;
  color: inherit;
}

:global(.dark) .portal-tile {
  background: rgba(22, 24, 32, 0.55);
}

.portal-tile:hover {
  border-color: rgba(245, 166, 35, 0.45);
}

.portal-tile.active {
  border-color: rgba(245, 166, 35, 0.65);
  box-shadow: 0 0 0 2px rgba(245, 166, 35, 0.2);
  background: rgba(245, 166, 35, 0.1);
}

.portal-icon {
  font-size: 1.25rem;
  line-height: 1;
  margin-bottom: 2px;
}

.portal-name {
  font-weight: 800;
  font-size: 15px;
  color: var(--text-h);
}

.portal-desc {
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.4;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lbl {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-h);
}

.field input {
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font: inherit;
}

.field input:focus {
  outline: none;
  border-color: rgba(245, 166, 35, 0.55);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.15);
}

.field-select {
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font: inherit;
  cursor: pointer;
}

.field-select:focus {
  outline: none;
  border-color: rgba(245, 166, 35, 0.55);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.15);
}

.err {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #b91c1c;
}

.btn-submit {
  margin-top: 4px;
  height: 46px;
  border: none;
  border-radius: 999px;
  font-weight: 800;
  font-size: 15px;
  cursor: pointer;
  color: #fff;
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%);
  box-shadow: 0 4px 14px rgba(26, 47, 90, 0.28);
}

.btn-submit:hover:not(:disabled) {
  filter: brightness(1.05);
}

.btn-submit:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.ok-sub,
.ok-persist {
  margin: 0 0 10px;
  line-height: 1.55;
}

.ok-persist {
  margin-bottom: 14px;
}

.ok-banner {
  margin: 0 0 10px;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 700;
  color: #15803d;
  background: rgba(21, 128, 61, 0.12);
  border: 1px solid rgba(21, 128, 61, 0.35);
}

:global(.dark) .ok-banner {
  color: #4ade80;
  background: rgba(34, 197, 94, 0.14);
  border-color: rgba(34, 197, 94, 0.4);
}

.auth-links {
  margin: 16px 0 0;
  text-align: center;
}

.auth-links a {
  font-weight: 700;
  font-size: 14px;
  color: var(--brand);
  text-decoration: none;
}

.auth-links a:hover {
  text-decoration: underline;
}

.demo-hint {
  margin: 18px 0 0;
  line-height: 1.5;
  word-break: break-word;
}
</style>
