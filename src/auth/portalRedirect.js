/** 各角色登录后的默认首页路径 */
export function portalPathForRole(r) {
  if (r === 'teacher') return '/teacher'
  if (r === 'admin') return '/admin'
  return '/'
}
