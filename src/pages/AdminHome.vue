<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useAuth } from '../composables/useAuth'
import {
  appendAdminLog,
  getAdminOpsEventName,
  injectDemoSiteData,
  resetDemoSiteData,
  summarizeAdminKpis,
} from '../data/adminOpsStore'
import { DEMO_ACCOUNTS } from '../auth/demoAccounts'
import courses from '../data/courses.json'

const { username } = useAuth()
const EVENT = getAdminOpsEventName()
const kpis = ref({
  users: 0,
  comments: 0,
  reviews: 0,
  pendingModeration: 0,
  riskCount: 0,
  newUsersToday: 0,
  activeEventsWeek: 0,
  classrooms: 0,
  assignments: 0,
  homeworkSubmissions: 0,
  pendingGrade: 0,
})

const microApps = [
  { to: '/admin/registered-users', label: '注册用户统计', icon: 'users', bg: '#2d8cf0' },
  { to: '/admin/analytics/feedback-stats', label: '反馈数据统计', icon: 'chart', bg: '#4f46e5' },
  { to: '/admin/analytics/feedback-organize', label: '反馈整理', icon: 'doc', bg: '#7c3aed' },
  { to: '/admin/analytics/views', label: '观看次数统计', icon: 'play', bg: '#0ea5e9' },
  { to: '/admin/analytics/personas', label: '观看人物画像', icon: 'persona', bg: '#f59e0b' },
  { to: '/admin/moderation', label: '审核日志中心', icon: 'audit', bg: '#22c55e' },
  { to: '/admin/collaboration', label: '三端协同看板', icon: 'collab', bg: '#0891b2' },
]

function refreshKpis() {
  kpis.value = summarizeAdminKpis()
}

function resetData() {
  resetDemoSiteData()
  refreshKpis()
}

function injectData() {
  injectDemoSiteData()
  refreshKpis()
}

function csvEscape(v) {
  const s = String(v ?? '')
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

// courseId → 中文课程名
const COURSE_TITLE_MAP = Object.fromEntries(courses.map((c) => [c.id, c.title]))
function courseLabel(id) {
  return COURSE_TITLE_MAP[id] || id || ''
}

// 页面模块英文 → 中文
const PAGE_LABEL_MAP = {
  video: '微课视频',
  simulation: '虚拟仿真',
  materials: '资料讲义',
  exercise: '练习测试',
  feedback: '反思反馈',
}
function pageLabel(p) {
  return PAGE_LABEL_MAP[p] || p || ''
}

// 时间戳 → "2026年06月12日 15:30:00"（Excel 不会自动识别为日期数值，避免 ##### 问题）
function fmtTime(ts) {
  if (!ts) return ''
  try {
    const d = new Date(typeof ts === 'number' ? ts : isNaN(Number(ts)) ? ts : Number(ts))
    if (isNaN(d.getTime())) return String(ts)
    const pad = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}年${pad(d.getMonth() + 1)}月${pad(d.getDate())}日 ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  } catch {
    return String(ts)
  }
}

function exportAllData() {
  const cols = ['数据类型', '用户名/姓名', '角色', '学校/班级', '时间', '课程名称', '内容摘要', '情感/标签', '模块/备注']
  const rows = []

  // ① 演示账号（写死在代码里，不在 localStorage）
  for (const a of DEMO_ACCOUNTS) {
    rows.push({ 数据类型: '演示账号', 'u': a.username, r: a.role, sc: '', t: '', co: '', body: '', sent: a.label, mod: '' })
  }

  // ② 注册用户（localStorage stratalgo_users_v1）
  // 字段：username / role / schoolId / registeredFrom / createdAt
  try {
    for (const u of JSON.parse(localStorage.getItem('stratalgo_users_v1') || '[]')) {
      rows.push({ 数据类型: '注册用户', u: u.username || '', r: u.role || '', sc: u.schoolId || '', t: fmtTime(u.createdAt), co: '', body: '', sent: '', mod: u.registeredFrom || '' })
    }
  } catch { /**/ }

  // ③ 学生反馈（stratalgo_feedback_events_v1）
  // 字段：ts / courseId / type / summary / sentiment / tags（无 username）
  const TYPE_LABEL = { comment: '学生留言', reflection: '学生反思', issue: '学生问题' }
  try {
    for (const f of JSON.parse(localStorage.getItem('stratalgo_feedback_events_v1') || '[]')) {
      rows.push({ 数据类型: TYPE_LABEL[f.type] || '学生反馈', u: '', r: '学生', sc: '', t: fmtTime(f.ts), co: courseLabel(f.courseId), body: (f.summary || '').slice(0, 150), sent: f.sentiment || '', mod: (f.tags || []).join('、') })
    }
  } catch { /**/ }

  // ④ 页面访问（stratalgo_views_v1）
  // 字段：ts / courseId / page
  try {
    for (const v of JSON.parse(localStorage.getItem('stratalgo_views_v1') || '[]')) {
      rows.push({ 数据类型: '页面访问', u: '', r: '', sc: '', t: fmtTime(v.ts), co: courseLabel(v.courseId), body: '', sent: '', mod: pageLabel(v.page) })
    }
  } catch { /**/ }

  // ⑤ 教师点评（stratalgo_teacher_reviews_v1）
  // 字段：author / ts / courseId / courseTitle / body
  try {
    for (const r of JSON.parse(localStorage.getItem('stratalgo_teacher_reviews_v1') || '[]')) {
      rows.push({ 数据类型: '教师点评', u: r.author || '', r: '教师', sc: '', t: fmtTime(r.ts), co: r.courseTitle || courseLabel(r.courseId), body: (r.body || '').slice(0, 150), sent: '', mod: '' })
    }
  } catch { /**/ }

  // ⑥ 作业提交（stratalgo_homework_submissions_v1）
  // 字段：studentName / studentId / submittedAt / assignmentId / roomCode / body
  try {
    for (const s of JSON.parse(localStorage.getItem('stratalgo_homework_submissions_v1') || '[]')) {
      rows.push({ 数据类型: '作业提交', u: s.studentName || s.studentId || '', r: '学生', sc: s.roomCode || '', t: fmtTime(s.submittedAt), co: s.assignmentId || '', body: (s.body || '').slice(0, 150), sent: '', mod: '' })
    }
  } catch { /**/ }

  // ⑦ 课堂（stratalgo_classrooms_v1）
  // 字段：code / name / courseTitle / courseId / teacherName / studentRoster
  try {
    for (const c of JSON.parse(localStorage.getItem('stratalgo_classrooms_v1') || '[]')) {
      rows.push({ 数据类型: '课堂', u: c.teacherName || '', r: '教师', sc: c.code || '', t: '', co: c.courseTitle || courseLabel(c.courseId), body: c.name || '', sent: '', mod: `共${(c.studentRoster || []).length}名学生` })
    }
  } catch { /**/ }

  // ⑧ 审核日志（stratalgo_admin_ops_logs_v1）
  // 字段：ts / action / target / detail
  try {
    for (const l of JSON.parse(localStorage.getItem('stratalgo_admin_ops_logs_v1') || '[]')) {
      rows.push({ 数据类型: '审核日志', u: '', r: '管理员', sc: '', t: fmtTime(l.ts), co: '', body: l.action || '', sent: l.target || '', mod: l.detail || '' })
    }
  } catch { /**/ }

  const keyMap = ['数据类型', 'u', 'r', 'sc', 't', 'co', 'body', 'sent', 'mod']
  const header = cols.join(',')
  const body = rows.map((row) => keyMap.map((k) => csvEscape(row[k] ?? '')).join(',')).join('\n')
  const text = `﻿${header}\n${body}`
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `stratalgo_数据导出_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  appendAdminLog('导出全量数据', '全站', `导出 CSV，共 ${rows.length} 条记录`)
}

onMounted(() => {
  refreshKpis()
  window.addEventListener(EVENT, refreshKpis)
  window.addEventListener('stratalgo-users-changed', refreshKpis)
  window.addEventListener('stratalgo-analytics-changed', refreshKpis)
  window.addEventListener('stratalgo-teacher-reviews-changed', refreshKpis)
  window.addEventListener('stratalgo-collaboration-changed', refreshKpis)
})

onBeforeUnmount(() => {
  window.removeEventListener(EVENT, refreshKpis)
  window.removeEventListener('stratalgo-users-changed', refreshKpis)
  window.removeEventListener('stratalgo-analytics-changed', refreshKpis)
  window.removeEventListener('stratalgo-teacher-reviews-changed', refreshKpis)
  window.removeEventListener('stratalgo-collaboration-changed', refreshKpis)
})
</script>

<template>
  <div class="portal-page">
    <header class="portal-hero">
      <p class="eyebrow">管理端数据看板</p>
      <h1>你好，{{ username || '管理员' }}</h1>
      <p class="lead">
        汇总全站学习行为与反馈，支撑运营决策；学情与图表为演示级本机埋点，正式环境可对接服务端统计。
      </p>
      <div class="portal-actions">
        <router-link class="register-entry" :to="{ path: '/register', query: { from: 'admin' } }"
          >没有账号？点击注册</router-link
        >
        <span class="portal-actions-hint muted small">注册完成的学生账号请在顶部导航「注册统计」或下方入口进入专页查看。</span>
      </div>
    </header>

    <section class="kpi-grid">
      <article class="kpi"><span>今日新增用户</span><strong>{{ kpis.newUsersToday }}</strong></article>
      <article class="kpi"><span>近7天活跃提交</span><strong>{{ kpis.activeEventsWeek }}</strong></article>
      <article class="kpi"><span>待审核条数</span><strong>{{ kpis.pendingModeration }}</strong></article>
      <article class="kpi"><span>风险词命中</span><strong>{{ kpis.riskCount }}</strong></article>
      <article class="kpi"><span>注册用户总数</span><strong>{{ kpis.users }}</strong></article>
      <article class="kpi"><span>学生留言</span><strong>{{ kpis.comments }}</strong></article>
      <article class="kpi"><span>教师点评</span><strong>{{ kpis.reviews }}</strong></article>
      <article class="kpi"><span>课堂数</span><strong>{{ kpis.classrooms }}</strong></article>
      <article class="kpi"><span>作业提交</span><strong>{{ kpis.homeworkSubmissions }}</strong></article>
      <article class="kpi"><span>待批改</span><strong>{{ kpis.pendingGrade }}</strong></article>
    </section>

    <section class="ops-box">
      <span class="ops-label">演示数据工具</span>
      <div class="ops-actions">
        <button type="button" class="btn-op" @click="injectData">注入样例数据</button>
        <button type="button" class="btn-op export" @click="exportAllData">导出全部数据</button>
        <button type="button" class="btn-op danger" @click="resetData">重置全部演示数据</button>
      </div>
    </section>

    <section class="micro-apps">
      <h2 class="apps-title">微应用</h2>
      <div class="app-grid" role="list">
        <router-link v-for="app in microApps" :key="app.to" class="app-tile" :to="app.to" role="listitem">
          <div class="app-icon" :style="{ background: app.bg }" aria-hidden="true">
            <svg v-if="app.icon === 'users'" class="glyph" viewBox="0 0 24 24" fill="none">
              <circle cx="9" cy="9" r="3" stroke="currentColor" stroke-width="1.6" />
              <circle cx="16" cy="10" r="2.5" stroke="currentColor" stroke-width="1.6" />
              <path d="M4.5 18a4.5 4.5 0 019 0M13 18a3 3 0 016 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
            <svg v-else-if="app.icon === 'chart'" class="glyph" viewBox="0 0 24 24" fill="none">
              <path d="M5 19V6m7 13V10m7 9V4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
            </svg>
            <svg v-else-if="app.icon === 'doc'" class="glyph" viewBox="0 0 24 24" fill="none">
              <path d="M7 4h8l3 3v13H7V4z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
              <path d="M10 11h6M10 14h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
            <svg v-else-if="app.icon === 'play'" class="glyph" viewBox="0 0 24 24" fill="none">
              <rect x="3.5" y="5" width="17" height="14" rx="2" stroke="currentColor" stroke-width="1.6" />
              <path d="M10 9v6l5-3-5-3z" fill="currentColor" />
            </svg>
            <svg v-else-if="app.icon === 'collab'" class="glyph" viewBox="0 0 24 24" fill="none">
              <circle cx="7" cy="9" r="2.5" stroke="currentColor" stroke-width="1.6" />
              <circle cx="17" cy="9" r="2.5" stroke="currentColor" stroke-width="1.6" />
              <path d="M3 18a4 4 0 018 0M13 18a4 4 0 018 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
            <svg v-else-if="app.icon === 'persona'" class="glyph" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="8.5" r="3.2" stroke="currentColor" stroke-width="1.6" />
              <path d="M6 18.5a6 6 0 0112 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
            <svg v-else class="glyph" viewBox="0 0 24 24" fill="none">
              <path d="M12 3l8 3v6c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10V6l8-3z" stroke="currentColor" stroke-width="1.6" />
              <path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
          <span class="app-label">{{ app.label }}</span>
        </router-link>
      </div>
    </section>

    <p class="muted small foot">
      可扩展：内容审核流、版本发布记录、灰度开关与告警订阅等运维能力。
    </p>
  </div>
</template>

<style scoped>
.portal-page {
  width: min(1100px, calc(100% - 40px));
  margin: 0 auto;
  padding: 28px 0 48px;
}

.portal-hero {
  margin-bottom: 28px;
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
  font-size: clamp(1.5rem, 3vw, 2rem);
  color: var(--text-h);
}

.lead {
  margin: 0;
  max-width: 52rem;
  color: var(--text-muted);
  line-height: 1.65;
}

.portal-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  margin-top: 16px;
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
  max-width: 32rem;
  line-height: 1.5;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}

.kpi {
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  padding: 10px 12px;
}

.kpi span {
  display: block;
  color: var(--text-muted);
  font-size: 12px;
}

.kpi strong {
  display: block;
  margin-top: 5px;
  color: var(--text-h);
  font-size: 22px;
  line-height: 1.1;
}

.ops-box {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  align-items: center;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  padding: 12px 16px;
  margin-bottom: 16px;
}

.ops-label {
  font-size: 14px;
  font-weight: 800;
  color: var(--text-h);
  white-space: nowrap;
  margin-right: auto;
}

.ops-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
}

.btn-op {
  height: 38px;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  padding: 0 14px;
  background: var(--bg);
  color: var(--text-h);
  font-weight: 700;
  cursor: pointer;
}

.btn-op.danger {
  border-color: rgba(185, 28, 28, 0.35);
  color: #b91c1c;
}

.btn-op.export {
  border-color: rgba(245, 166, 35, 0.5);
  color: var(--gold, #f5a623);
  font-weight: 800;
}

.micro-apps {
  margin-top: 12px;
}

.apps-title {
  margin: 0 0 14px;
  font-size: 1.35rem;
  color: var(--text-h);
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 22px 16px;
  justify-items: center;
}

.app-tile {
  width: 100%;
  max-width: 112px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: inherit;
  border-radius: var(--radius-md);
  padding: 4px 2px;
  transition: transform 0.15s;
}

.app-tile:hover {
  transform: translateY(-2px);
}

.app-icon {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  box-shadow: 0 4px 14px rgba(15, 23, 41, 0.18);
}

.glyph {
  width: 28px;
  height: 28px;
}

.app-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-h);
  text-align: center;
  line-height: 1.35;
}

.foot {
  margin-top: 28px;
  max-width: 48rem;
}
</style>
