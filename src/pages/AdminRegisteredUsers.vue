<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { deleteRegisteredUser, getRegisteredUsers, registerUser } from '../auth/userRegistry'
import { normalizeRegisterFrom } from '../auth/registerFrom'
import { useAuth } from '../composables/useAuth'
import { DEFAULT_SCHOOL_ID, schoolLabelById, SCHOOL_OPTIONS } from '../data/schools'
import { appendAdminLog, downloadCsv } from '../data/adminOpsStore'

const router = useRouter()
const { username, logout } = useAuth()

const registeredList = ref([])
const roleFilter = ref('all')
const keyword = ref('')

const addRole = ref(/** @type {'student'|'teacher'|'admin'} */ ('student'))
const addSchoolId = ref(DEFAULT_SCHOOL_ID)
const addUsername = ref('')
const addPassword = ref('')
const addPassword2 = ref('')
const addError = ref('')
const addBusy = ref(false)

const filteredList = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return registeredList.value.filter((u) => {
    if (roleFilter.value !== 'all' && u.role !== roleFilter.value) return false
    if (!kw) return true
    return `${u.username} ${u.schoolId} ${u.role}`.toLowerCase().includes(kw)
  })
})

const registerBlocks = computed(() => {
  const defs = [
    { key: 'student', title: '从「学生端」入口注册' },
    { key: 'teacher', title: '从「教师端」入口注册' },
    { key: 'admin', title: '从「管理端」入口注册' },
  ]
  const all = filteredList.value
  return defs.map(({ key, title }) => ({
    key,
    title,
    items: all.filter((u) => normalizeRegisterFrom(u.registeredFrom) === key),
  }))
})

function refreshList() {
  registeredList.value = getRegisteredUsers()
}

function onAddUser() {
  addError.value = ''
  if (addPassword.value !== addPassword2.value) {
    addError.value = '两次输入的密码不一致。'
    return
  }
  const from =
    addRole.value === 'teacher' ? 'teacher' : addRole.value === 'admin' ? 'admin' : 'student'
  addBusy.value = true
  try {
    const res = registerUser(addUsername.value, addPassword.value, addSchoolId.value, from)
    if (!res.ok) {
      addError.value = res.message
      return
    }
    const roleLabel = addRole.value === 'teacher' ? '教师' : addRole.value === 'admin' ? '管理员' : '学生'
    appendAdminLog('手动添加用户', addUsername.value.trim(), roleLabel)
    addUsername.value = ''
    addPassword.value = ''
    addPassword2.value = ''
    refreshList()
  } finally {
    addBusy.value = false
  }
}

function onDeleteUser(u) {
  const name = u.username
  const extra =
    u.role === 'admin'
      ? '\n\n注意：系统内须始终至少保留一名管理员；若删除的是当前登录账号，删除后将跳转登录页。'
      : ''
  if (!window.confirm(`确定删除账号「${name}」？删除后将无法使用该账号登录（本机演示数据）。${extra}`)) return
  const res = deleteRegisteredUser(u)
  if (!res.ok) {
    window.alert(res.message)
    return
  }
  appendAdminLog('删除注册用户', name, roleDisplay(u))
  refreshList()
  if (res.role === 'admin' && username.value === name) {
    logout()
    router.replace({ path: '/login', query: { from: 'admin' } })
  }
}

function exportUsers() {
  downloadCsv(
    `registered_users_${Date.now()}.csv`,
    [
      { label: '来源入口', getter: (u) => normalizeRegisterFrom(u.registeredFrom) },
      { label: '学校', getter: (u) => schoolName(u) },
      { label: '账号', getter: (u) => u.username },
      { label: '密码(演示)', getter: (u) => u.password },
      { label: '角色', getter: (u) => roleDisplay(u) },
      { label: '注册时间', getter: (u) => formatTime(u.createdAt) },
    ],
    filteredList.value,
  )
  appendAdminLog('导出 CSV', '注册用户统计', `导出 ${filteredList.value.length} 条`)
}

function onUsersChanged() {
  refreshList()
}

function onStorage(e) {
  if (e.key === 'stratalgo_users_v1') refreshList()
}

onMounted(() => {
  refreshList()
  window.addEventListener('stratalgo-users-changed', onUsersChanged)
  window.addEventListener('storage', onStorage)
})

onUnmounted(() => {
  window.removeEventListener('stratalgo-users-changed', onUsersChanged)
  window.removeEventListener('storage', onStorage)
})

function formatTime(iso) {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString('zh-CN')
  } catch {
    return String(iso)
  }
}

function schoolName(u) {
  return schoolLabelById(u.schoolId)
}

function roleDisplay(u) {
  if (u.role === 'teacher') return '教师'
  if (u.role === 'admin') return '管理员'
  return '学生'
}
</script>

<template>
  <div class="portal-page">
    <nav class="breadcrumb muted small">
      <router-link to="/admin">管理首页</router-link>
      <span aria-hidden="true"> / </span>
      <span>注册用户统计</span>
    </nav>

    <header class="portal-hero">
      <p class="eyebrow">管理端</p>
      <h1>注册用户统计</h1>
      <p class="lead">
        按注册时所处入口分为三栏统计；每条记录的「角色」为学生 / 教师 / 管理员，与注册时所选入口一致。管理员可在下方<strong>手动添加</strong>学生、教师或<strong>管理员</strong>账号，并对任意角色执行<strong>删除</strong>（须至少保留<strong>一名</strong>管理员）。数据保存在本机
        <code class="mono-inline">localStorage</code>；请固定使用同一端口（如
        <code class="mono-inline">http://localhost:5177</code>）访问，否则浏览器会视为不同站点、数据不互通。
      </p>
      <p class="persist-faq muted small">
        <strong>刚刚注册的信息还在吗？</strong>
        只要没有清除本站点数据、没有换浏览器或电脑、没有使用退出后自动清理的无痕模式，记录会一直保留；点下方「刷新」即可重新读取。历史未带来源字段的旧数据会归入「学生端」一栏。
      </p>
      <div class="portal-actions">
        <router-link class="register-entry" :to="{ path: '/register', query: { from: 'admin' } }"
          >没有账号？点击注册</router-link
        >
        <span class="portal-actions-hint muted small">教师或管理员无需退出即可打开注册页代学生录入。</span>
      </div>
      <div class="total-bar">
        <span class="count-badge">全部共 {{ registeredList.length }} 人（当前筛选 {{ filteredList.length }} 人）</span>
        <button type="button" class="btn-refresh" @click="refreshList">刷新</button>
        <button type="button" class="btn-refresh" @click="exportUsers">导出 CSV</button>
      </div>
    </header>

    <section class="filters">
      <label>
        角色
        <select v-model="roleFilter">
          <option value="all">全部</option>
          <option value="student">学生</option>
          <option value="teacher">教师</option>
          <option value="admin">管理员</option>
        </select>
      </label>
      <label class="grow">
        搜索
        <input v-model.trim="keyword" type="text" placeholder="账号 / 学校 / 角色" />
      </label>
    </section>

    <section class="add-panel" aria-labelledby="add-user-title">
      <h2 id="add-user-title" class="add-title">手动添加学生 / 教师 / 管理员</h2>
      <p class="add-hint muted small">
        与自助注册使用同一校验规则；学生、教师、管理员分别归入对应分栏。账号名不可为保留字 student / teacher / admin。
      </p>
      <form class="add-form" @submit.prevent="onAddUser">
        <label class="add-field">
          <span>身份</span>
          <select v-model="addRole" class="add-input">
            <option value="student">学生</option>
            <option value="teacher">教师</option>
            <option value="admin">管理员</option>
          </select>
        </label>
        <label class="add-field">
          <span>学校</span>
          <select v-model="addSchoolId" class="add-input">
            <option v-for="s in SCHOOL_OPTIONS" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </label>
        <label class="add-field grow">
          <span>账号</span>
          <input v-model.trim="addUsername" class="add-input" type="text" autocomplete="off" placeholder="2～32 个字符" />
        </label>
        <label class="add-field">
          <span>密码</span>
          <input
            v-model="addPassword"
            class="add-input"
            type="password"
            autocomplete="new-password"
            placeholder="至少 6 位"
          />
        </label>
        <label class="add-field">
          <span>确认密码</span>
          <input
            v-model="addPassword2"
            class="add-input"
            type="password"
            autocomplete="new-password"
            placeholder="再次输入"
          />
        </label>
        <button type="submit" class="btn-add" :disabled="addBusy">{{ addBusy ? '提交中…' : '添加账号' }}</button>
      </form>
      <p v-if="addError" class="add-err" role="alert">{{ addError }}</p>
    </section>

    <p class="security-note">
      演示环境：密码以明文保存在浏览器（键名 <code class="mono-inline">stratalgo_users_v1</code>）并在此展示；正式上线须服务端哈希存储且禁止回显密码。
    </p>

    <section v-for="block in registerBlocks" :key="block.key" class="reg-block">
      <div class="reg-block-head">
        <h2 class="reg-block-title">{{ block.title }}</h2>
        <span class="block-count">{{ block.items.length }} 人</span>
      </div>
      <div v-if="!block.items.length" class="empty-box muted">该入口下暂无注册记录。</div>
      <div v-else class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">学校</th>
              <th scope="col">账号</th>
              <th scope="col">密码</th>
              <th scope="col">角色</th>
              <th scope="col">注册时间</th>
              <th scope="col">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(u, i) in block.items" :key="u.id || `${block.key}-${i}`">
              <td>{{ i + 1 }}</td>
              <td>{{ schoolName(u) }}</td>
              <td class="mono-cell">{{ u.username }}</td>
              <td class="mono-cell pwd-cell">{{ u.password }}</td>
              <td>{{ roleDisplay(u) }}</td>
              <td class="time-cell">{{ formatTime(u.createdAt) }}</td>
              <td class="actions-cell">
                <button type="button" class="btn-del" @click="onDeleteUser(u)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.portal-page {
  width: min(1100px, calc(100% - 40px));
  margin: 0 auto;
  padding: 16px 0 48px;
}

.breadcrumb {
  margin-bottom: 16px;
}

.breadcrumb a {
  color: var(--brand);
  font-weight: 700;
  text-decoration: none;
}

.breadcrumb a:hover {
  text-decoration: underline;
}

.portal-hero {
  margin-bottom: 16px;
}

.eyebrow {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gold);
}

.portal-hero h1 {
  margin: 0 0 10px;
  font-size: clamp(1.35rem, 2.5vw, 1.75rem);
  color: var(--text-h);
}

.lead {
  margin: 0 0 12px;
  max-width: 52rem;
  color: var(--text-muted);
  line-height: 1.65;
}

.persist-faq {
  margin: 0 0 16px;
  max-width: 52rem;
  line-height: 1.6;
}

.mono-inline {
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 12px;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--code-bg, rgba(0, 0, 0, 0.06));
}

.portal-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  margin-bottom: 14px;
}

.register-entry {
  font-weight: 800;
  font-size: 15px;
  color: var(--brand);
  text-decoration: none;
}

.register-entry:hover {
  text-decoration: underline;
}

.portal-actions-hint {
  margin: 0;
  max-width: 28rem;
  line-height: 1.5;
}

.total-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.filters {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: flex-end;
  margin: 0 0 14px;
}

.filters label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--text-muted);
}

.filters label.grow {
  flex: 1;
  min-width: 240px;
}

.filters select,
.filters input {
  height: 34px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text-h);
  padding: 0 10px;
  font: inherit;
}

.count-badge {
  font-size: 13px;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(245, 166, 35, 0.16);
  border: 1px solid rgba(245, 166, 35, 0.35);
  color: var(--text-h);
}

.btn-refresh {
  height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
  color: var(--text-h);
}

.btn-refresh:hover {
  border-color: rgba(245, 166, 35, 0.45);
}

.security-note {
  margin: 0 0 20px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-muted);
}

.reg-block {
  margin-bottom: 22px;
  padding: 16px 18px 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
}

.reg-block-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px 14px;
  margin-bottom: 10px;
}

.reg-block-title {
  margin: 0;
  font-size: 1.05rem;
  color: var(--text-h);
}

.block-count {
  font-size: 13px;
  font-weight: 800;
  color: var(--text-muted);
}

.empty-box {
  padding: 16px;
  text-align: center;
  border-radius: 12px;
  border: 1px dashed var(--border-strong);
}

.table-wrap {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.data-table th,
.data-table td {
  padding: 10px 12px;
  text-align: left;
  border-bottom: 1px solid var(--border);
}

.data-table th {
  font-weight: 800;
  color: var(--text-h);
  background: rgba(26, 47, 90, 0.06);
}

:global(.dark) .data-table th {
  background: rgba(255, 255, 255, 0.05);
}

.mono-cell {
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 13px;
}

.pwd-cell {
  color: #b45309;
  font-weight: 700;
}

:global(.dark) .pwd-cell {
  color: #fbbf24;
}

.time-cell {
  white-space: nowrap;
  color: var(--text-muted);
  font-size: 13px;
}

.add-panel {
  margin: 0 0 22px;
  padding: 18px 20px 16px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(46, 125, 50, 0.28);
  background: rgba(46, 125, 50, 0.06);
}

.add-title {
  margin: 0 0 6px;
  font-size: 1.05rem;
  color: var(--text-h);
}

.add-hint {
  margin: 0 0 14px;
  line-height: 1.55;
}

.add-form {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-end;
}

.add-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  font-weight: 700;
  color: var(--text-muted);
}

.add-field.grow {
  flex: 1 1 160px;
  min-width: 140px;
}

.add-input {
  height: 36px;
  padding: 0 10px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text-h);
  font: inherit;
  min-width: 0;
}

.add-input:focus {
  outline: none;
  border-color: rgba(245, 166, 35, 0.55);
}

.btn-add {
  height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  border: none;
  font-weight: 800;
  font-size: 13px;
  cursor: pointer;
  color: #fff;
  background: linear-gradient(135deg, #2e7d32, #1b5e20);
  box-shadow: 0 2px 10px rgba(46, 125, 50, 0.25);
}

.btn-add:hover:not(:disabled) {
  filter: brightness(1.06);
}

.btn-add:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.add-err {
  margin: 10px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: #b91c1c;
}

.actions-cell {
  white-space: nowrap;
}

.btn-del {
  height: 30px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid rgba(220, 38, 38, 0.35);
  background: rgba(254, 226, 226, 0.45);
  color: #b91c1c;
  font-weight: 700;
  font-size: 12px;
  cursor: pointer;
}

.btn-del:hover {
  background: rgba(254, 202, 202, 0.65);
}
</style>
