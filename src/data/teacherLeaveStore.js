const EVENT_NAME = 'stratalgo-teacher-leave-changed'

const leaveRows = [
  { id: 'lv-001', name: '林浩然', cls: '23计科国际12班', range: '2026-04-22 13:00-17:00', reason: '病假', detail: '发热就诊，申请半天病假。', status: '待审批' },
  { id: 'lv-002', name: '周雨桐', cls: '23计科国际12班', range: '2026-04-23 08:00-12:00', reason: '事假', detail: '参加学院竞赛培训，需请假半天。', status: '待审批' },
  { id: 'lv-003', name: '陈思远', cls: '23计科国际12班', range: '2026-04-18 全天', reason: '病假', detail: '门诊复查，已提交请假证明。', status: '已通过' },
  { id: 'lv-004', name: '郑可心', cls: '23计科国际12班', range: '2026-04-19 14:00-18:00', reason: '事假', detail: '家中事务处理，申请下午请假。', status: '已通过' },
  { id: 'lv-005', name: '方子墨', cls: '24计科国际34班', range: '2026-04-22 08:00-10:00', reason: '病假', detail: '急性肠胃不适，上午请假两节课。', status: '待审批' },
  { id: 'lv-006', name: '罗俊熙', cls: '24计科国际34班', range: '2026-04-20 15:00-17:00', reason: '事假', detail: '办理证件手续，申请下午请假。', status: '待审批' },
  { id: 'lv-007', name: '姚芷晴', cls: '24计科国际34班', range: '2026-04-17 全天', reason: '病假', detail: '流感休息一天，已补交医院凭证。', status: '已通过' },
  { id: 'lv-008', name: '曹知夏', cls: '24计科国际34班', range: '2026-04-16 09:00-11:00', reason: '事假', detail: '家庭活动，申请上午两节课请假。', status: '已通过' },
]

function emitChanged() {
  try {
    window.dispatchEvent(new CustomEvent(EVENT_NAME))
  } catch {
    /* ignore */
  }
}

export function getTeacherLeaveEventName() {
  return EVENT_NAME
}

export function listTeacherLeaveRows() {
  return leaveRows.map((x) => ({ ...x }))
}

export function findTeacherLeaveById(id) {
  const row = leaveRows.find((x) => x.id === id)
  return row ? { ...row } : null
}

export function reviewTeacherLeave(id, passed) {
  const row = leaveRows.find((x) => x.id === id)
  if (!row) return false
  row.status = passed ? '已通过' : '已驳回'
  emitChanged()
  return true
}
