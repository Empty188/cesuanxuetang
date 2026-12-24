/**
 * 可选演示账号：三端答辩联调（同一浏览器 localStorage 可贯通作业流）
 */
export const DEMO_ACCOUNTS = [
  { role: 'student', username: 'student', password: 'student123', label: '学生演示' },
  { role: 'teacher', username: 'teacher', password: 'teacher123', label: '教师演示' },
  { role: 'admin', username: 'admin', password: 'admin123', label: '管理员演示' },
]

export function verifyDemoLogin(role, username, password) {
  const u = String(username ?? '').trim()
  const p = String(password ?? '')
  return DEMO_ACCOUNTS.some((a) => a.role === role && a.username === u && a.password === p)
}
