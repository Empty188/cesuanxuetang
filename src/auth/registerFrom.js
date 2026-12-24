/** 记录用户从哪个入口打开注册页，用于统计与登录成功提示 */

export const REGISTER_FROM_KEYS = ['student', 'teacher', 'admin']

/** @param {unknown} q */
export function normalizeRegisterFrom(q) {
  const s = typeof q === 'string' ? q : ''
  return REGISTER_FROM_KEYS.includes(s) ? s : 'student'
}

export const REGISTER_FROM_LABEL = {
  student: '学生端',
  teacher: '教师端',
  admin: '管理端',
}

/** 与账号 role 对应，用于登录失败提示 */
export const REGISTER_ROLE_LABEL = REGISTER_FROM_LABEL

/** 注册入口对应的账号角色 */
export function accountRoleFromPortal(from) {
  const f = normalizeRegisterFrom(from)
  if (f === 'teacher') return 'teacher'
  if (f === 'admin') return 'admin'
  return 'student'
}
