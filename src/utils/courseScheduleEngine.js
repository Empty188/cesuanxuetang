import {
  COURSE_DEFS,
  buildRooms,
  buildTimeSlots,
  flattenClassRequirements,
  getActiveClasses,
  getActiveTeachers,
  normalizeScheduleConfig,
  teachersForCourse,
} from '../data/courseScheduleData.js'
import { REFERENCE_SCHEDULE_PRESETS } from '../data/courseScheduleReferences.js'

export function cellKey(slotId, roomId) {
  return `${slotId}|${roomId}`
}

export function parseCellKey(key) {
  const [slotId, roomId] = key.split('|')
  return { slotId, roomId }
}

/** 将 cells 对象转为 assignment 数组 */
export function cellsToAssignments(cells) {
  const list = []
  for (const [key, cell] of Object.entries(cells ?? {})) {
    if (!cell?.classId || !cell?.courseId || !cell?.teacherId) continue
    const { slotId, roomId } = parseCellKey(key)
    list.push({ key, slotId, roomId, ...cell })
  }
  return list
}

export function getCellConflicts(cells, key, config) {
  const cell = cells[key]
  if (!cell?.classId || !cell?.courseId || !cell?.teacherId) return []

  const { slotId } = parseCellKey(key)
  const conflicts = []
  const slots = buildTimeSlots(config.days, config.periodsPerDay)
  const slot = slots.find((s) => s.id === slotId)

  if (config.peOnlyAfternoon && COURSE_DEFS[cell.courseId]?.isPE && slot && !slot.isAfternoon) {
    conflicts.push('pe_time')
  }

  for (const [otherKey, other] of Object.entries(cells)) {
    if (otherKey === key || !other?.classId) continue
    const { slotId: otherSlot } = parseCellKey(otherKey)
    if (otherSlot !== slotId) continue

    if (other.classId === cell.classId) conflicts.push('class')
    if (other.teacherId === cell.teacherId) conflicts.push('teacher')
    const { roomId: otherRoom } = parseCellKey(otherKey)
    const { roomId } = parseCellKey(key)
    if (otherRoom === roomId && other.classId) conflicts.push('room')
  }

  if (config.noMainConsecutive && slot && COURSE_DEFS[cell.courseId]?.isMain) {
    const prev = slots.find((s) => s.day === slot.day && s.period === slot.period - 1)
    const next = slots.find((s) => s.day === slot.day && s.period === slot.period + 1)
    for (const [otherKey, other] of Object.entries(cells)) {
      if (otherKey === key || other.classId !== cell.classId) continue
      const { slotId: os } = parseCellKey(otherKey)
      if (!COURSE_DEFS[other.courseId]?.isMain) continue
      if (prev && os === prev.id) conflicts.push('main_consecutive')
      if (next && os === next.id) conflicts.push('main_consecutive')
    }
  }

  return [...new Set(conflicts)]
}

export function conflictLabel(type) {
  const map = {
    class: '班级课程冲突',
    teacher: '教师时间冲突',
    room: '教室被占用',
    pe_time: '体育课仅限下午',
    main_consecutive: '主课不能连排',
  }
  return map[type] ?? type
}

export function countScheduledRequirements(cells, classes) {
  const required = flattenClassRequirements(classes)
  const assignments = cellsToAssignments(cells)
  let matched = 0
  const remaining = [...required]

  for (const a of assignments) {
    const idx = remaining.findIndex((r) => r.classId === a.classId && r.courseId === a.courseId)
    if (idx >= 0) {
      matched++
      remaining.splice(idx, 1)
    }
  }

  return { matched, total: required.length, remaining }
}

export function validateSchedule(cells, config) {
  const classes = getActiveClasses(config)
  const teachers = getActiveTeachers(config)
  const assignments = cellsToAssignments(cells)
  const conflicts = []

  for (const key of Object.keys(cells)) {
    const types = getCellConflicts(cells, key, config)
    if (types.length) {
      const { slotId, roomId } = parseCellKey(key)
      conflicts.push({ key, slotId, roomId, types, labels: types.map(conflictLabel) })
    }
  }

  const { matched, total, remaining } = countScheduledRequirements(cells, classes)
  const invalidTeacher = assignments.filter((a) => !teachers.some((t) => t.id === a.teacherId))
  const invalidSubject = assignments.filter((a) => {
    const t = teachers.find((x) => x.id === a.teacherId)
    return !t?.subjects.includes(a.courseId)
  })

  const ok = conflicts.length === 0 && matched === total && invalidTeacher.length === 0 && invalidSubject.length === 0

  const roomUsage = {}
  for (const a of assignments) {
    roomUsage[a.roomId] = (roomUsage[a.roomId] ?? 0) + 1
  }

  const teacherLoad = {}
  for (const a of assignments) {
    teacherLoad[a.teacherId] = (teacherLoad[a.teacherId] ?? 0) + 1
  }

  return {
    ok,
    conflicts,
    matched,
    total,
    remaining,
    assignments,
    roomUsage,
    teacherLoad,
    invalidTeacher,
    invalidSubject,
    knowledge: '贪心排课：先紧后松、先主后副，每步检查冲突。',
  }
}

/** 贪心算法生成参考排课方案 */
export function greedySchedule(config, options = {}) {
  const classes = getActiveClasses(config)
  const teachers = getActiveTeachers(config)
  const slots = buildTimeSlots(config.days, config.periodsPerDay)
  const rooms = buildRooms(config.roomCount)
  const cells = {}

  const requirements = [...flattenClassRequirements(classes)]
  const mainFirst = options.mainFirst !== false
  requirements.sort((a, b) => {
    const ca = classes.find((c) => c.id === a.classId)
    const cb = classes.find((c) => c.id === b.classId)
    const sumA = ca.courses.reduce((s, x) => s + x.count, 0)
    const sumB = cb.courses.reduce((s, x) => s + x.count, 0)
    if (sumB !== sumA) return sumB - sumA
    if (mainFirst && COURSE_DEFS[b.courseId]?.isMain !== COURSE_DEFS[a.courseId]?.isMain) {
      return COURSE_DEFS[b.courseId]?.isMain ? 1 : -1
    }
    const tcA = teachersForCourse(teachers, a.courseId).length
    const tcB = teachersForCourse(teachers, b.courseId).length
    return tcA - tcB
  })

  const slotOrder = options.slotOrder ?? slots
  const roomOrder = options.roomOrder ?? [...rooms].sort((a, b) => a.id.localeCompare(b.id))

  for (const req of requirements) {
    const candidates = teachersForCourse(teachers, req.courseId)
    candidates.sort((a, b) => a.subjects.length - b.subjects.length)

    let placed = false
    for (const slot of slotOrder) {
      if (config.peOnlyAfternoon && COURSE_DEFS[req.courseId]?.isPE && !slot.isAfternoon) continue

      for (const room of roomOrder) {
        const key = cellKey(slot.id, room.id)
        if (cells[key]?.classId) continue

        for (const teacher of candidates) {
          const trial = {
            ...cells,
            [key]: {
              classId: req.classId,
              courseId: req.courseId,
              teacherId: teacher.id,
            },
          }
          if (getCellConflicts(trial, key, config).length === 0) {
            cells[key] = trial[key]
            placed = true
            break
          }
        }
        if (placed) break
      }
      if (placed) break
    }
  }

  return cells
}

function shuffleCopy(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 有限深度回溯，尽量在容量足够时排满全部课时 */
function backtrackReference(config, maxNodes = 120000) {
  const classes = getActiveClasses(config)
  const teachers = getActiveTeachers(config)
  const slots = buildTimeSlots(config.days, config.periodsPerDay)
  const rooms = buildRooms(config.roomCount)
  const requirements = [...flattenClassRequirements(classes)].sort((a, b) => {
    const ta = teachersForCourse(teachers, a.courseId).length
    const tb = teachersForCourse(teachers, b.courseId).length
    if (ta !== tb) return ta - tb
    if (COURSE_DEFS[b.courseId]?.isPE !== COURSE_DEFS[a.courseId]?.isPE) {
      return COURSE_DEFS[b.courseId]?.isPE ? 1 : -1
    }
    return 0
  })

  const cells = {}
  let nodes = 0
  let best = {}
  let bestMatched = 0

  function snapshot() {
    const v = validateSchedule(cells, config)
    if (v.matched > bestMatched) {
      bestMatched = v.matched
      best = Object.fromEntries(Object.entries(cells).map(([k, val]) => [k, { ...val }]))
      if (v.ok) return true
    }
    return v.ok
  }

  function dfs(i) {
    if (nodes++ > maxNodes) return false
    if (snapshot()) return true
    if (i >= requirements.length) return bestMatched === requirements.length

    const req = requirements[i]
    const candidates = teachersForCourse(teachers, req.courseId)
    candidates.sort((a, b) => a.subjects.length - b.subjects.length)

    for (const slot of slots) {
      if (config.peOnlyAfternoon && COURSE_DEFS[req.courseId]?.isPE && !slot.isAfternoon) continue
      for (const room of rooms) {
        const key = cellKey(slot.id, room.id)
        if (cells[key]?.classId) continue
        for (const teacher of candidates) {
          cells[key] = { classId: req.classId, courseId: req.courseId, teacherId: teacher.id }
          if (getCellConflicts(cells, key, config).length === 0) {
            if (dfs(i + 1)) return true
          }
          delete cells[key]
        }
      }
    }
    return false
  }

  dfs(0)
  return best
}

/**
 * 生成尽量排满的参考答案：先贪心，再多轮随机顺序贪心，仍不足则有限回溯。
 */
export function buildReferenceSchedule(config) {
  const d = describeConfig(config)
  if (d.required > d.capacity) {
    return greedySchedule(config)
  }

  let best = greedySchedule(config)
  let bestValidation = validateSchedule(best, config)
  if (bestValidation.ok) return best

  const slots = buildTimeSlots(config.days, config.periodsPerDay)
  const rooms = buildRooms(config.roomCount)

  for (let attempt = 0; attempt < 24; attempt++) {
    const trial = greedySchedule(config, {
      slotOrder: shuffleCopy(slots),
      roomOrder: shuffleCopy(rooms),
      mainFirst: attempt % 2 === 0,
    })
    const v = validateSchedule(trial, config)
    if (v.matched > bestValidation.matched) {
      best = trial
      bestValidation = v
      if (v.ok) return best
    }
  }

  if (!bestValidation.ok && d.required <= 28) {
    const bt = backtrackReference(config)
    const bv = validateSchedule(bt, config)
    if (bv.matched > bestValidation.matched) {
      best = bt
      bestValidation = bv
    }
  }

  return best
}

export const GREEDY_HINT_STEPS = [
  '统计各班级待排课时，优先安排总课时多的班级',
  '对每门课，优先选择「能教该课的老师」人数最少的组合',
  '优先使用已有排课的教室，提高场地利用率',
  '先排语文/数学/英语等主课，再排体育、美术',
  '每排入一格，立刻检查班级/教师/教室是否冲突',
]

/** 方案 B：两种可调参数 → 四种预设参考答案键名 */
export function referenceConfigKey(config) {
  const c = normalizeScheduleConfig(config)
  return `pe${c.peOnlyAfternoon ? 1 : 0}-tc${c.teacherCount}`
}

export function getPresetReferenceSchedule(config) {
  const key = referenceConfigKey(config)
  const preset = REFERENCE_SCHEDULE_PRESETS[key]
  if (!preset?.cells) return null
  return Object.fromEntries(
    Object.entries(preset.cells).map(([k, val]) => [k, { ...val }]),
  )
}

export function getPresetReferenceLabel(config) {
  const key = referenceConfigKey(config)
  return REFERENCE_SCHEDULE_PRESETS[key]?.label ?? ''
}

/** 当前参数下的规模摘要（用于提示与校验） */
export function describeConfig(config) {
  const classes = getActiveClasses(config)
  const teachers = getActiveTeachers(config)
  const slots = buildTimeSlots(config.days, config.periodsPerDay)
  const rooms = buildRooms(config.roomCount)
  const required = flattenClassRequirements(classes).length
  const capacity = slots.length * rooms.length
  return {
    classCount: classes.length,
    teacherCount: teachers.length,
    slotCount: slots.length,
    roomCount: rooms.length,
    required,
    capacity,
    days: config.days,
    periodsPerDay: config.periodsPerDay,
  }
}

/** 生成当前配置的参考答案元信息 */
export function getReferenceMeta(config) {
  const c = normalizeScheduleConfig(config)
  const d = describeConfig(c)
  const ref = getPresetReferenceSchedule(c) ?? buildReferenceSchedule(c)
  const validation = validateSchedule(ref, c)
  const usedCells = Object.keys(ref).filter((k) => ref[k]?.classId && ref[k]?.courseId && ref[k]?.teacherId).length
  const emptySlots = Math.max(0, d.capacity - usedCells)
  const lessonFull = validation.matched === validation.total
  const physicallyPossible = d.required <= d.capacity

  let statusText = ''
  if (!physicallyPossible) {
    statusText = `课表只有 ${d.capacity} 格，待排 ${d.required} 节，无法全部排入。请增加天数或节数。`
  } else if (lessonFull && validation.ok) {
    statusText =
      emptySlots > 0
        ? `已排满全部 ${validation.total} 节待排课程（课表 ${d.capacity} 格中使用 ${usedCells} 格，余 ${emptySlots} 空堂）。`
        : `已排满全部 ${validation.total} 节，课表每格均已使用。`
  } else {
    statusText = `在当前约束下参考答案排入 ${validation.matched}/${validation.total} 节，可尝试增加教师/天数或关闭额外约束。`
  }

  return {
    cells: ref,
    ok: validation.ok,
    matched: validation.matched,
    total: validation.total,
    conflictCount: validation.conflicts.length,
    usedCells,
    emptySlots,
    capacity: d.capacity,
    lessonFull,
    physicallyPossible,
    statusText,
  }
}
