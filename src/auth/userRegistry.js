/**
 * 本地注册用户（演示）：明文存浏览器 localStorage。
 * 正式环境必须由服务端保存密码摘要（如 bcrypt），切勿明文落库或回显。
 */
import { DEFAULT_SCHOOL_ID, isValidSchoolId } from '../data/schools'
import { accountRoleFromPortal, normalizeRegisterFrom } from './registerFrom'

const STORAGE_KEY = 'stratalgo_users_v1'

/** 与演示账号冲突的保留名，不可注册 */
const RESERVED_USERNAMES = new Set(['student', 'teacher', 'admin'])

export function getRegisteredUsers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return arr.filter((x) => x && typeof x.username === 'string')
  } catch {
    return []
  }
}

function saveUsers(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  try {
    window.dispatchEvent(new CustomEvent('stratalgo-users-changed'))
  } catch {
    /* ignore */
  }
}

/**
 * @param {string} username
 * @param {string} password
 * @param {string} [schoolId]
 * @param {string} [registeredFrom] student | teacher | admin
 * @returns {{ ok: true } | { ok: false, message: string }}
 */
export function registerUser(username, password, schoolId, registeredFrom) {
  const u = String(username ?? '').trim()
  const p = String(password ?? '')
  const sid = isValidSchoolId(schoolId) ? schoolId : DEFAULT_SCHOOL_ID
  if (!u || !p) return { ok: false, message: '账号和密码不能为空。' }
  if (u.length < 2 || u.length > 32) return { ok: false, message: '账号长度应为 2～32 个字符。' }
  if (p.length < 6) return { ok: false, message: '密码至少 6 位。' }
  if (RESERVED_USERNAMES.has(u.toLowerCase())) return { ok: false, message: '该账号名为系统保留，请更换。' }
  const list = getRegisteredUsers()
  if (list.some((x) => String(x.username).toLowerCase() === u.toLowerCase())) {
    return { ok: false, message: '该账号已被注册。' }
  }
  const from = normalizeRegisterFrom(registeredFrom)
  const role = accountRoleFromPortal(from)
  list.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    username: u,
    password: p,
    role,
    schoolId: sid,
    registeredFrom: from,
    createdAt: new Date().toISOString(),
  })
  saveUsers(list)
  return { ok: true }
}

/**
 * @returns {{ id: string, username: string, password: string, role: string, createdAt: string } | null}
 */
export function findRegisteredLogin(username, password) {
  const u = String(username ?? '').trim()
  const p = String(password ?? '')
  const list = getRegisteredUsers()
  return list.find((x) => x.username === u && x.password === p) ?? null
}

/**
 * 管理端删除注册用户（学生 / 教师 / 管理员）。
 * 删除管理员时：系统中必须仍至少保留一名管理员（删后不少于 1 人）。
 * @param {{ id?: string, username?: string }} user
 * @returns {{ ok: true, username: string, role: string } | { ok: false, message: string }}
 */
export function deleteRegisteredUser(user) {
  const list = getRegisteredUsers()
  const id = typeof user?.id === 'string' ? user.id : ''
  const uname = typeof user?.username === 'string' ? user.username.trim() : ''
  let idx = -1
  if (id) idx = list.findIndex((x) => x.id === id)
  if (idx === -1 && uname) idx = list.findIndex((x) => x.username === uname)
  if (idx === -1) return { ok: false, message: '未找到该用户。' }
  const row = list[idx]
  if (row.role === 'admin') {
    const adminCount = list.filter((x) => x.role === 'admin').length
    if (adminCount <= 1) {
      return { ok: false, message: '至少需要保留一名管理员，无法删除。' }
    }
  }
  const next = list.filter((_, i) => i !== idx)
  saveUsers(next)
  return { ok: true, username: row.username, role: row.role }
}
