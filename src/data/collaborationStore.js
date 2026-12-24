/**
 * 三端协同：课堂 / 作业 / 提交（本机 localStorage，同一浏览器三端账号可联调）
 */
import { DEMO_CLASSROOM_CODE } from './teacherDemoCodes'

const CLASSROOMS_KEY = 'stratalgo_classrooms_v1'
const ASSIGNMENTS_KEY = 'stratalgo_teacher_assignments_v1'
const ENROLLMENTS_KEY = 'stratalgo_classroom_enrollments_v1'
const SUBMISSIONS_KEY = 'stratalgo_homework_submissions_v1'
export const COLLABORATION_EVENT = 'stratalgo-collaboration-changed'

const DEFAULT_CLASSROOMS = [
  {
    id: 'c-demo',
    code: DEMO_CLASSROOM_CODE,
    name: '田忌赛马演示课堂',
    courseId: 'tianji-qiwei',
    courseTitle: '田忌赛马的算法密码',
    teacherName: '演示教师',
    studentRoster: [
      { studentId: '2023210001', name: '陈晓明' },
      { studentId: '2023210002', name: '刘思琪' },
      { studentId: '2023210003', name: '赵俊杰' },
    ],
  },
  {
    id: 'c23',
    code: 'TJSM-23CS12',
    name: '23计科国际12班',
    courseId: 'tianji-qiwei',
    courseTitle: '田忌赛马的算法密码',
    teacherName: '演示教师',
    studentRoster: [
      { studentId: '2023231201', name: '林浩然' },
      { studentId: '2023231202', name: '周雨桐' },
      { studentId: '2023231203', name: '陈思远' },
    ],
  },
  {
    id: 'c24',
    code: 'TJSM-24CS34',
    name: '24计科国际34班',
    courseId: 'tianji-qiwei',
    courseTitle: '田忌赛马的算法密码',
    teacherName: '演示教师',
    studentRoster: [
      { studentId: '2024243401', name: '方子墨' },
      { studentId: '2024243402', name: '邓舒雅' },
    ],
  },
]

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
    window.dispatchEvent(new CustomEvent(COLLABORATION_EVENT))
    window.dispatchEvent(new CustomEvent('stratalgo-teacher-workspace-changed'))
  } catch {
    /* ignore */
  }
}

function ensureSeedClassrooms() {
  const existing = loadJson(CLASSROOMS_KEY, null)
  if (Array.isArray(existing) && existing.length) return existing
  saveJson(CLASSROOMS_KEY, DEFAULT_CLASSROOMS)
  return DEFAULT_CLASSROOMS
}

export function getCollaborationEventName() {
  return COLLABORATION_EVENT
}

export function listClassrooms() {
  return ensureSeedClassrooms()
}

export function getClassroomByCode(code) {
  const c = String(code ?? '').trim()
  if (!c) return null
  return listClassrooms().find((x) => x.code === c) ?? null
}

export function getClassroomByName(name) {
  const n = String(name ?? '').trim()
  if (!n) return null
  return listClassrooms().find((x) => x.name === n) ?? null
}

export function resolveRoomCode(roomQuery) {
  const q = String(roomQuery ?? '').trim()
  if (!q) return DEMO_CLASSROOM_CODE
  const byCode = getClassroomByCode(q)
  if (byCode) return byCode.code
  const byName = getClassroomByName(q)
  if (byName) return byName.code
  return q
}

export function listEnrollments() {
  const rows = loadJson(ENROLLMENTS_KEY, [])
  return Array.isArray(rows) ? rows : []
}

export function enrollStudent({ roomCode, studentId, studentName }) {
  const code = String(roomCode ?? '').trim()
  const sid = String(studentId ?? '').trim()
  if (!code || !sid) return null
  const rows = listEnrollments()
  const existing = rows.find((x) => x.roomCode === code && x.studentId === sid)
  if (existing) return existing
  const row = {
    roomCode: code,
    studentId: sid,
    studentName: String(studentName ?? sid),
    joinedAt: new Date().toISOString(),
  }
  rows.push(row)
  saveJson(ENROLLMENTS_KEY, rows)
  emitChanged()
  return row
}

export function listRosterForRoom(roomCode) {
  const code = resolveRoomCode(roomCode)
  const room = getClassroomByCode(code)
  const roster = room?.studentRoster ?? []
  const enrolled = listEnrollments().filter((x) => x.roomCode === code)
  const map = new Map()
  roster.forEach((s) => map.set(s.studentId, s))
  enrolled.forEach((e) => {
    if (!map.has(e.studentId)) {
      map.set(e.studentId, { studentId: e.studentId, name: e.studentName })
    }
  })
  return [...map.values()]
}

export function listSubmissions() {
  const rows = loadJson(SUBMISSIONS_KEY, [])
  return Array.isArray(rows) ? rows : []
}

export function submitHomework({ assignmentId, roomCode, studentId, studentName, body }) {
  const aid = String(assignmentId ?? '').trim()
  const code = resolveRoomCode(roomCode)
  const sid = String(studentId ?? '').trim()
  const text = String(body ?? '').trim()
  if (!aid || !sid || !text) return null

  const rows = listSubmissions()
  const preview = text.length > 120 ? `${text.slice(0, 120)}…` : text
  const row = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    assignmentId: aid,
    roomCode: code,
    studentId: sid,
    studentName: String(studentName ?? sid),
    body: text,
    preview,
    submittedAt: new Date().toISOString(),
  }
  const next = [row, ...rows.filter((x) => !(x.assignmentId === aid && x.studentId === sid))]
  saveJson(SUBMISSIONS_KEY, next)
  emitChanged()
  return row
}

export function getSubmissionForStudent(assignmentId, studentId) {
  const aid = String(assignmentId ?? '').trim()
  const sid = String(studentId ?? '').trim()
  return listSubmissions().find((x) => x.assignmentId === aid && x.studentId === sid) ?? null
}

function listAllAssignments() {
  const rows = loadJson(ASSIGNMENTS_KEY, [])
  return Array.isArray(rows) ? rows : []
}

export function listAssignmentsForRoom(roomCode) {
  const code = resolveRoomCode(roomCode)
  return listAllAssignments().filter((a) => {
    const rc = String(a.roomCode ?? '').trim()
    if (!rc || rc === '—') return code === DEMO_CLASSROOM_CODE
    return rc === code || rc === roomCode
  })
}

export function getLatestAssignmentForRoom(roomCode) {
  const rows = listAssignmentsForRoom(roomCode)
  return rows[0] ?? null
}

export function listSubmissionsForAssignment(assignmentId) {
  const aid = String(assignmentId ?? '').trim()
  return listSubmissions().filter((x) => x.assignmentId === aid)
}

export function buildGradingRows(roomCode, assignmentId) {
  const code = resolveRoomCode(roomCode)
  const aid = assignmentId
    ? String(assignmentId).trim()
    : getLatestAssignmentForRoom(code)?.id ?? ''
  const roster = listRosterForRoom(code)
  const subs = aid ? listSubmissionsForAssignment(aid) : []

  return roster.map((s) => {
    const sub = subs.find((x) => x.studentId === s.studentId)
    const submittedAt = sub?.submittedAt
      ? new Date(sub.submittedAt).toLocaleString('zh-CN', { hour12: false })
      : ''
    return {
      studentId: s.studentId,
      name: s.name,
      submittedAt,
      preview: sub?.preview ?? '（尚未提交）',
      body: sub?.body ?? '',
      assignmentId: aid,
      roomCode: code,
    }
  })
}

export function summarizeCollaboration() {
  const classrooms = listClassrooms()
  const assignments = listAllAssignments()
  const submissions = listSubmissions()
  const enrollments = listEnrollments()
  const pendingGrade = submissions.filter((s) => {
    const map = loadJson('stratalgo_teacher_reviews_by_student_v1', {})
    const rv = map?.[s.studentId]
    return !rv || rv.status !== 'graded'
  }).length

  return {
    classroomCount: classrooms.length,
    assignmentCount: assignments.length,
    submissionCount: submissions.length,
    enrollmentCount: enrollments.length,
    pendingGradeCount: pendingGrade,
    demoCode: DEMO_CLASSROOM_CODE,
  }
}

export function summarizeRoomForStudent(roomCode, studentId) {
  const code = resolveRoomCode(roomCode)
  const sid = String(studentId ?? '').trim()
  const assignments = listAssignmentsForRoom(code)
  const total = assignments.length
  let pending = 0
  let graded = 0
  assignments.forEach((a) => {
    const sub = getSubmissionForStudent(a.id, sid)
    if (!sub) {
      pending += 1
      return
    }
    const reviewMap = loadJson('stratalgo_teacher_reviews_by_student_v1', {})
    const rv = reviewMap?.[sid]
    if (rv?.status === 'graded') graded += 1
    else pending += 1
  })
  if (!total) pending = 1
  return { total: Math.max(total, 1), pending, graded, assignments }
}
