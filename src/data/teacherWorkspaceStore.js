import { COLLABORATION_EVENT, buildGradingRows, resolveRoomCode } from './collaborationStore'

const ASSIGNMENTS_KEY = 'stratalgo_teacher_assignments_v1'
const REVIEWS_KEY = 'stratalgo_teacher_reviews_by_student_v1'
const EVENT_NAME = 'stratalgo-teacher-workspace-changed'

function loadJson(key, fallback) {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

function saveJson(key, value) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(key, JSON.stringify(value))
}

function emitChanged() {
  if (typeof window === 'undefined') return
  try {
    window.dispatchEvent(new CustomEvent(EVENT_NAME))
    window.dispatchEvent(new CustomEvent(COLLABORATION_EVENT))
  } catch {
    /* ignore */
  }
}

export function getTeacherWorkspaceEventName() {
  return EVENT_NAME
}

export function listAssignments() {
  const rows = loadJson(ASSIGNMENTS_KEY, [])
  return Array.isArray(rows) ? rows : []
}

export function publishAssignment(payload) {
  const rows = listAssignments()
  const roomCode = resolveRoomCode(payload?.roomCode)
  const row = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: String(payload?.title ?? '未命名作业'),
    scopeLabel: String(payload?.scopeLabel ?? '班级/课堂'),
    roomCode,
    content: String(payload?.content ?? ''),
    templateName: String(payload?.templateName ?? '自定义'),
    deadline: String(payload?.deadline ?? ''),
    author: String(payload?.author ?? '教师'),
    publishedAt: new Date().toISOString(),
  }
  const next = [row, ...rows]
  saveJson(ASSIGNMENTS_KEY, next)
  emitChanged()
  return row
}

export function listStudentReviewMap() {
  const map = loadJson(REVIEWS_KEY, {})
  if (!map || typeof map !== 'object' || Array.isArray(map)) return {}
  return map
}

export function upsertStudentReview(studentId, payload) {
  const sid = String(studentId || '').trim()
  if (!sid) return
  const map = listStudentReviewMap()
  map[sid] = {
    status: String(payload?.status ?? 'graded'),
    score: Number(payload?.score ?? 0),
    comment: String(payload?.comment ?? ''),
    updatedAt: new Date().toISOString(),
  }
  saveJson(REVIEWS_KEY, map)
  emitChanged()
}

export function listSubmissionRowsWithReview(opts = {}) {
  const roomCode = resolveRoomCode(opts?.roomCode)
  const assignmentId = opts?.assignmentId
  const reviewMap = listStudentReviewMap()
  const base = buildGradingRows(roomCode, assignmentId)
  return base.map((s) => {
    const rv = reviewMap[s.studentId]
    const hasSubmission = Boolean(s.submittedAt)
    if (!hasSubmission) {
      return {
        ...s,
        status: '待提交',
        statusClass: 'pending',
        score: null,
        comment: '',
        reviewedAt: '',
      }
    }
    if (!rv) {
      return {
        ...s,
        status: '待批改',
        statusClass: 'pending',
        score: null,
        comment: '',
        reviewedAt: '',
      }
    }
    const score = Number(rv.score)
    return {
      ...s,
      status: rv.status === 'graded' ? '已批改' : '待批改',
      statusClass: rv.status === 'graded' ? 'ok' : 'pending',
      score: Number.isFinite(score) ? score : null,
      comment: String(rv.comment ?? ''),
      reviewedAt: String(rv.updatedAt ?? ''),
    }
  })
}

export function buildTeacherDashboardStats(roomCode) {
  const code = roomCode ? resolveRoomCode(roomCode) : undefined
  const assignments = code ? listAssignments().filter((a) => a.roomCode === code) : listAssignments()
  const rows = listSubmissionRowsWithReview({ roomCode: code })
  const submitted = rows.filter((x) => Boolean(x.submittedAt))
  const graded = submitted.filter((x) => x.status === '已批改')
  const pending = submitted.filter((x) => x.status !== '已批改')
  const warning = graded.filter((x) => Number.isFinite(x.score) && x.score < 60)
  const completionRate = submitted.length ? Math.round((graded.length / submitted.length) * 100) : 0
  const avgScore = graded.length
    ? Math.round(graded.reduce((sum, x) => sum + (Number.isFinite(x.score) ? x.score : 0), 0) / graded.length)
    : 0
  return {
    pendingCount: pending.length,
    publishedCount: assignments.length,
    completionRate,
    warningCount: warning.length,
    avgScore,
    latestAssignment: assignments[0] ?? null,
  }
}
