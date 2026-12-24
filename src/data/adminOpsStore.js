import { getFeedbackEvents, getTeacherReviews } from '../analytics/siteAnalytics'
import { getRegisteredUsers } from '../auth/userRegistry'
import { summarizeCollaboration } from './collaborationStore'

const MOD_KEY = 'stratalgo_admin_moderation_v1'
const LOG_KEY = 'stratalgo_admin_ops_logs_v1'
const EVENT = 'stratalgo-admin-ops-changed'

const SENSITIVE_WORDS = ['攻击', '作弊', '辱骂', '崩溃', '卡死', '垃圾', '差评', '投诉', '漏洞']

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

function emitChanged() {
  try {
    window.dispatchEvent(new CustomEvent(EVENT))
    window.dispatchEvent(new CustomEvent('stratalgo-analytics-changed'))
  } catch {
    /* ignore */
  }
}

export function getAdminOpsEventName() {
  return EVENT
}

export function listModerationMap() {
  const map = readJson(MOD_KEY, {})
  if (!map || typeof map !== 'object' || Array.isArray(map)) return {}
  return map
}

export function getModerationKey(kind, id) {
  return `${kind}:${id}`
}

export function upsertModeration(kind, id, status, reason = '') {
  const key = getModerationKey(kind, id)
  const map = listModerationMap()
  map[key] = {
    status: String(status || 'pending'),
    reason: String(reason || ''),
    updatedAt: Date.now(),
  }
  writeJson(MOD_KEY, map)
  emitChanged()
  return map[key]
}

export function listAdminLogs() {
  const list = readJson(LOG_KEY, [])
  return Array.isArray(list) ? list : []
}

export function appendAdminLog(action, target, detail = '') {
  const rows = listAdminLogs()
  rows.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ts: Date.now(),
    action: String(action || 'unknown'),
    target: String(target || '-'),
    detail: String(detail || ''),
  })
  while (rows.length > 500) rows.pop()
  writeJson(LOG_KEY, rows)
  emitChanged()
}

function csvEscape(v) {
  const s = String(v ?? '')
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function downloadCsv(filename, columns, rows) {
  const header = columns.map((c) => csvEscape(c.label)).join(',')
  const body = rows
    .map((row) => columns.map((c) => csvEscape(typeof c.getter === 'function' ? c.getter(row) : row[c.key])).join(','))
    .join('\n')
  const text = `\ufeff${header}\n${body}`
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function collectRiskHits(text) {
  const src = String(text || '')
  return SENSITIVE_WORDS.filter((w) => src.includes(w))
}

export function summarizeAdminKpis() {
  const users = getRegisteredUsers()
  const feedback = getFeedbackEvents()
  const reviews = getTeacherReviews()
  const modMap = listModerationMap()
  const pendingModeration = Object.values(modMap).filter((x) => (x?.status || 'pending') === 'pending').length
  const riskCount =
    feedback.filter((e) => collectRiskHits(e.summary).length > 0).length +
    reviews.filter((r) => collectRiskHits(r.body).length > 0).length

  const dayAgo = Date.now() - 24 * 60 * 60 * 1000
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const newUsersToday = users.filter((u) => new Date(u.createdAt).getTime() >= dayAgo).length
  const activeEventsWeek = feedback.filter((e) => Number(e.ts) >= weekAgo).length
  const collab = summarizeCollaboration()
  return {
    users: users.length,
    comments: feedback.filter((e) => e.type === 'comment').length,
    reviews: reviews.length,
    pendingModeration,
    riskCount,
    newUsersToday,
    activeEventsWeek,
    classrooms: collab.classroomCount,
    assignments: collab.assignmentCount,
    homeworkSubmissions: collab.submissionCount,
    pendingGrade: collab.pendingGradeCount,
  }
}

export function resetDemoSiteData() {
  const keys = [
    'stratalgo_views_v1',
    'stratalgo_feedback_events_v1',
    'stratalgo_teacher_reviews_v1',
    'stratalgo_users_v1',
    'stratalgo_teacher_assignments_v1',
    'stratalgo_teacher_reviews_by_student_v1',
    'stratalgo_classrooms_v1',
    'stratalgo_classroom_enrollments_v1',
    'stratalgo_homework_submissions_v1',
    MOD_KEY,
    LOG_KEY,
  ]
  keys.forEach((k) => localStorage.removeItem(k))
  appendAdminLog('数据重置', '全站演示数据', '管理员执行了清空并重置。')
  emitChanged()
}

export function injectDemoSiteData() {
  const now = Date.now()
  const demoViews = [
    { ts: now - 1000 * 60 * 5, courseId: 'tj-horse', page: 'video' },
    { ts: now - 1000 * 60 * 4, courseId: 'tj-horse', page: 'simulation' },
    { ts: now - 1000 * 60 * 3, courseId: 'tj-horse', page: 'exercise' },
    { ts: now - 1000 * 60 * 2, courseId: 'tj-horse', page: 'feedback' },
    { ts: now - 1000 * 60 * 1, courseId: 'tj-horse', page: 'materials' },
  ]
  const demoFeedback = [
    {
      id: `fb-${now}-1`,
      ts: now - 1000 * 60 * 20,
      courseId: 'tj-horse',
      type: 'comment',
      summary: '仿真很好，但有时会卡死，希望优化一下。',
      sentiment: '中立',
      tags: ['仿真', '卡顿'],
      issueType: '',
    },
    {
      id: `fb-${now}-2`,
      ts: now - 1000 * 60 * 18,
      courseId: 'tj-horse',
      type: 'comment',
      summary: '讲解清晰，练习难度循序渐进，体验不错。',
      sentiment: '积极',
      tags: ['清晰', '练习'],
      issueType: '',
    },
  ]
  writeJson('stratalgo_views_v1', demoViews)
  writeJson('stratalgo_feedback_events_v1', demoFeedback)
  appendAdminLog('样例注入', '学情数据', '注入了访问/反馈演示样例。')
  emitChanged()
}
