/** 可选学校（演示数据，可继续扩展） */
export const SCHOOL_OPTIONS = [{ id: 'gdut', name: '广东工业大学' }]

export const DEFAULT_SCHOOL_ID = 'gdut'

export function schoolLabelById(id) {
  const hit = SCHOOL_OPTIONS.find((s) => s.id === id)
  return hit?.name ?? (id ? String(id) : '—')
}

export function isValidSchoolId(id) {
  return SCHOOL_OPTIONS.some((s) => s.id === id)
}
