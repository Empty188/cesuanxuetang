/** 六一活动：时间以 14:00 为 0 分钟，18:00 为 240 分钟 */
export const CHILDREN_DAY_EVENT_START_HOUR = 14
export const CHILDREN_DAY_EVENT_TOTAL_MIN = 240

export const CHILDREN_DAY_SLOTS = [
  { id: 'slot1', label: '14:00–15:00', start: 0, end: 60 },
  { id: 'slot2', label: '15:00–16:00', start: 60, end: 120 },
  { id: 'slot3', label: '17:00–18:00', start: 180, end: 240 },
]

export const CHILDREN_DAY_ENTRANCE = { x: 0, z: -14, label: '入口' }

export const CHILDREN_DAY_ACTIVITIES = [
  {
    id: 'craft',
    name: '手工区',
    category: 'create',
    categoryLabel: '手工创作',
    slot: 'slot1',
    timeLabel: '14:00–15:00',
    start: 0,
    end: 60,
    stay: 20,
    popularity: 7,
    queueMinutes: 18,
    x: -9,
    z: -4,
    color: 0xff9966,
  },
  {
    id: 'blocks',
    name: '积木乐园',
    category: 'game',
    categoryLabel: '趣味游戏',
    slot: 'slot1',
    timeLabel: '14:00–15:00',
    start: 0,
    end: 60,
    stay: 18,
    popularity: 5,
    queueMinutes: 12,
    x: 5,
    z: -9,
    color: 0xff77aa,
  },
  {
    id: 'ring',
    name: '套圈游戏',
    category: 'game',
    categoryLabel: '趣味游戏',
    slot: 'slot2',
    timeLabel: '15:00–16:00',
    start: 60,
    end: 120,
    stay: 22,
    popularity: 9,
    queueMinutes: 37,
    x: 8,
    z: -2,
    color: 0x66bbff,
  },
  {
    id: 'paint',
    name: '绘画比赛',
    category: 'create',
    categoryLabel: '手工创作',
    slot: 'slot2',
    timeLabel: '15:00–16:00',
    start: 60,
    end: 120,
    stay: 20,
    popularity: 7,
    queueMinutes: 28,
    x: -7,
    z: 7,
    color: 0x77dd99,
  },
  {
    id: 'show',
    name: '文艺表演',
    category: 'show',
    categoryLabel: '舞台观赏',
    slot: 'slot3',
    timeLabel: '17:00–18:00',
    start: 180,
    end: 240,
    stay: 25,
    popularity: 8,
    queueMinutes: 22,
    x: 0,
    z: 9,
    color: 0xcc77ff,
  },
  {
    id: 'snack',
    name: '零食兑换',
    category: 'redeem',
    categoryLabel: '兑换领取',
    slot: 'slot3',
    timeLabel: '17:00–18:00',
    start: 180,
    end: 240,
    stay: 12,
    popularity: 6,
    queueMinutes: 45,
    x: 10,
    z: 5,
    color: 0xffcc44,
  },
]

/** 相对分钟 → 时钟字符串，如 75 → "15:15" */
export function formatEventClock(relativeMin) {
  const total = CHILDREN_DAY_EVENT_START_HOUR * 60 + Math.max(0, Math.round(relativeMin))
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** 同档活动排队时长合计 */
export function slotQueueTotal(activitiesInSlot) {
  return activitiesInSlot.reduce((sum, a) => sum + (a.queueMinutes ?? 0), 0)
}

/** 排队合计不超过 60 分钟时，同档两项均可尝试参加 */
export function canAttendBothInSlot(activitiesInSlot) {
  return slotQueueTotal(activitiesInSlot) <= 60
}

/** 返回必须二选一的 activity id（同档排队合计 > 60） */
export function getExclusiveSlotActivityIds(activities = CHILDREN_DAY_ACTIVITIES) {
  const ids = new Set()
  for (const slot of CHILDREN_DAY_SLOTS) {
    const inSlot = activities.filter((a) => a.slot === slot.id)
    if (inSlot.length >= 2 && !canAttendBothInSlot(inSlot)) {
      inSlot.forEach((a) => ids.add(a.id))
    }
  }
  return ids
}

/** 返回两两时间重叠的活动对（用于兼容旧逻辑） */
export function findTimeConflicts(activities = CHILDREN_DAY_ACTIVITIES) {
  const pairs = []
  for (let i = 0; i < activities.length; i++) {
    for (let j = i + 1; j < activities.length; j++) {
      const a = activities[i]
      const b = activities[j]
      if (a.start < b.end && b.start < a.end) {
        pairs.push([a.id, b.id])
      }
    }
  }
  return pairs
}

export const DEFAULT_CHILDREN_DAY_CONFIG = {
  priorityStrategy: 'popular',
  conflictStrategy: 'skip-one',
  totalDuration: 210,
  stayScale: 1,
  walkSpeed: 5,
}
