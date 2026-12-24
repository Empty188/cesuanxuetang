import { DEFAULT_SCHOOL_ID, isValidSchoolId } from '../data/schools'

/** 本地会话（演示用，正式环境应接服务端鉴权与 HttpOnly Cookie） */
const STORAGE_KEY = 'stratalgo_auth_v1'

/**
 * @returns {{ role: 'student'|'teacher'|'admin', username: string, schoolId: string } | null}
 */
export function getSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const p = JSON.parse(raw)
    if (!p?.role || !p?.username) return null
    const schoolId = isValidSchoolId(p.schoolId) ? p.schoolId : DEFAULT_SCHOOL_ID
    return { role: p.role, username: p.username, schoolId }
  } catch {
    return null
  }
}

export function setSession(payload) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY)
}
