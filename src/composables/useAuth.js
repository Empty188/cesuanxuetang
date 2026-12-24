import { computed, ref } from 'vue'
import { clearSession, getSession, setSession } from '../auth/session'
import { verifyDemoLogin } from '../auth/demoAccounts'
import { findRegisteredLogin } from '../auth/userRegistry'
import { REGISTER_ROLE_LABEL } from '../auth/registerFrom'
import { DEFAULT_SCHOOL_ID, isValidSchoolId } from '../data/schools'

const role = ref(/** @type {'student'|'teacher'|'admin'|null} */ (null))
const username = ref(/** @type {string|null} */ (null))
const schoolId = ref(/** @type {string|null} */ (null))

let hydrated = false

function hydrateFromStorage() {
  if (hydrated) return
  hydrated = true
  const s = getSession()
  if (s) {
    role.value = s.role
    username.value = s.username
    schoolId.value = isValidSchoolId(s.schoolId) ? s.schoolId : DEFAULT_SCHOOL_ID
  }
}

function effectiveAccountRole(reg) {
  const r = reg?.role
  if (r === 'teacher' || r === 'admin') return r
  return 'student'
}

/**
 * @param {'student'|'teacher'|'admin'} r
 * @param {string} user
 * @param {string} pass
 * @param {string} [school]
 * @returns {{ ok: true } | { ok: false, message: string }}
 */
export function login(r, user, pass, school) {
  hydrateFromStorage()
  const u = String(user ?? '').trim()
  const sid = isValidSchoolId(school) ? school : DEFAULT_SCHOOL_ID

  if (r === 'student' && verifyDemoLogin('student', u, pass)) {
    role.value = 'student'
    username.value = u
    schoolId.value = sid
    setSession({ role: 'student', username: username.value, schoolId: sid })
    return { ok: true }
  }

  const reg = findRegisteredLogin(u, pass)
  if (reg) {
    const accRole = effectiveAccountRole(reg)
    if (accRole !== r) {
      const label = REGISTER_ROLE_LABEL[accRole]
      return {
        ok: false,
        message: `该账号为「${label}」注册用户，请在上方入口选择「${label}」后再登录。`,
      }
    }
    role.value = accRole
    username.value = reg.username
    schoolId.value = isValidSchoolId(reg.schoolId) ? reg.schoolId : sid
    setSession({
      role: accRole,
      username: reg.username,
      schoolId: schoolId.value,
    })
    return { ok: true }
  }

  return {
    ok: false,
    message:
      '账号或密码错误，或尚未注册。请先点击「没有账号？点击注册」在本入口完成注册；学生端可选用底部演示账号 student。',
  }
}

export function logout() {
  hydrateFromStorage()
  role.value = null
  username.value = null
  schoolId.value = null
  clearSession()
}

export function useAuth() {
  hydrateFromStorage()
  const isLoggedIn = computed(() => !!role.value)
  return {
    role,
    username,
    schoolId,
    isLoggedIn,
    login,
    logout,
  }
}
