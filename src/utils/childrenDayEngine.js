import {
  CHILDREN_DAY_ACTIVITIES,
  CHILDREN_DAY_ENTRANCE,
  CHILDREN_DAY_SLOTS,
  canAttendBothInSlot,
  slotQueueTotal,
  formatEventClock,
} from '../data/childrenDayActivities.js'

function dist(a, b) {
  const dx = a.x - b.x
  const dz = a.z - b.z
  return Math.hypot(dx, dz)
}

/** 场景坐标平面距离（步） */
export function sceneDistance(a, b) {
  return dist(a, b)
}

/** 与仿真引擎一致的路程耗时（分钟） */
export function estimateTravelMinutes(from, to, walkSpeed) {
  const d = dist(from, to)
  return (d / Math.max(1, walkSpeed)) * 3.2
}

function travelMinutes(from, to, walkSpeed) {
  return estimateTravelMinutes(from, to, walkSpeed)
}

function activityById(id) {
  return CHILDREN_DAY_ACTIVITIES.find((a) => a.id === id)
}

function groupBySlot(activities) {
  const map = new Map()
  for (const slot of CHILDREN_DAY_SLOTS) {
    map.set(
      slot.id,
      activities.filter((a) => a.slot === slot.id),
    )
  }
  return map
}

/** 同档只能择一时，按策略选一项 */
function pickInSlot(candidates, config, pos) {
  if (!candidates.length) return null
  if (config.priorityStrategy === 'popular') {
    return [...candidates].sort((a, b) => b.popularity - a.popularity)[0]
  }
  if (config.priorityStrategy === 'short') {
    return [...candidates].sort(
      (a, b) => a.queueMinutes + a.stay - (b.queueMinutes + b.stay),
    )[0]
  }
  return [...candidates].sort((a, b) => dist(pos, a) - dist(pos, b))[0]
}

/** 同档可两项都参加时，按策略决定先后顺序 */
function orderSlotActivities(options, config, pos) {
  if (config.priorityStrategy === 'popular') {
    return [...options].sort((a, b) => b.popularity - a.popularity)
  }
  if (config.priorityStrategy === 'short') {
    return [...options].sort(
      (a, b) => a.queueMinutes + a.stay - (b.queueMinutes + b.stay),
    )
  }
  const remaining = [...options]
  const ordered = []
  let p = { ...pos }
  while (remaining.length) {
    remaining.sort((a, b) => dist(p, a) - dist(p, b))
    const next = remaining.shift()
    ordered.push(next)
    p = { x: next.x, z: next.z }
  }
  return ordered
}

function pickCategoryForSingleStrategy(activities, config) {
  const categories = [...new Set(activities.map((a) => a.category))]
  let bestCat = categories[0]
  let bestScore = -1
  for (const cat of categories) {
    const subset = activities.filter((a) => a.category === cat)
    const trial = runSlotSchedule(subset, config)
    if (trial.attendedCount > bestScore) {
      bestScore = trial.attendedCount
      bestCat = cat
    }
  }
  return bestCat
}

function tryAttend(act, pos, clock, config) {
  const travel = travelMinutes(pos, act, config.walkSpeed)
  const arriveRaw = clock + travel
  const arrive = Math.max(arriveRaw, act.start)
  const slotWait = Math.max(0, arrive - arriveRaw)
  const queue = act.queueMinutes ?? 0
  const stay = Math.round(act.stay * config.stayScale)
  const begin = arrive + queue
  const leave = begin + stay

  if (arrive >= act.end) {
    return {
      ok: false,
      status: 'travel_miss',
      reason: `到达时已超过时段 ${act.timeLabel}`,
      travel,
      arrive,
      slotWait,
      queue,
      stay,
      leave,
    }
  }
  if (begin >= act.end) {
    return {
      ok: false,
      status: 'queue_miss',
      reason: `排队 ${queue} 分钟，进入活动时时段已结束`,
      travel,
      arrive,
      slotWait,
      queue,
      stay,
      leave,
    }
  }

  const maxLeave = Math.min(act.end, config.totalDuration)
  if (begin >= maxLeave) {
    return {
      ok: false,
      status: 'time_miss',
      reason: `排队 ${queue} 分钟后已无可参与时间（截止 ${formatEventClock(config.totalDuration)}）`,
      travel,
      arrive,
      slotWait,
      queue,
      stay,
      leave: begin,
    }
  }

  const effectiveStay = Math.min(stay, maxLeave - begin)
  const effectiveLeave = begin + effectiveStay
  const truncated = effectiveStay < stay

  if (clock + travel > config.totalDuration) {
    return {
      ok: false,
      status: 'travel_miss',
      reason: '总可用时间不足，无法赶到',
      travel,
      arrive,
      slotWait,
      queue,
      stay,
      leave: effectiveLeave,
    }
  }

  return {
    ok: true,
    status: 'attended',
    travel,
    arrive,
    slotWait,
    queue,
    stay: effectiveStay,
    begin,
    leave: effectiveLeave,
    truncated,
    rushed: false,
    note: truncated
      ? `参与 ${effectiveStay} 分钟（原计划 ${stay} 分钟，受离场时间限制）`
      : undefined,
  }
}

function attendOneInSlot(options, slot, pos, clock, config, pushRecord, attended, travelTotalRef) {
  const primary = pickInSlot(options, config, pos)
  const siblings = options.filter((a) => a.id !== primary.id)
  const queueSum = slotQueueTotal(options)
  const attempt = tryAttend(primary, pos, clock, config)

  if (attempt.ok) {
    pushRecord(primary, 'attended', {
      travel: attempt.travel,
      arrive: attempt.arrive,
      stay: attempt.stay,
      queue: attempt.queue,
      slotWait: attempt.slotWait,
      slot: slot.label,
      ...(attempt.note ? { note: attempt.note } : {}),
    })
    attended.push({ ...primary, ...attempt })
    travelTotalRef.v += attempt.travel
    let nextClock = attempt.leave
    let nextPos = { x: primary.x, z: primary.z }

    for (const sib of siblings) {
      pushRecord(sib, 'conflict_skip', {
        reason: `同档排队合计 ${queueSum} 分钟（>60），已选「${primary.name}」`,
        conflictWith: primary.name,
      })
    }
    return { clock: nextClock, pos: nextPos, done: true }
  }

  if (config.conflictStrategy === 'rush') {
    for (const alt of [primary, ...siblings]) {
      const altAttempt = tryAttend(alt, pos, clock, config)
      if (altAttempt.ok) {
        pushRecord(alt, 'attended', {
          note: alt.id === primary.id ? '赶场参加' : '改选同档另一项',
          slot: slot.label,
          ...altAttempt,
        })
        attended.push({ ...alt, ...altAttempt })
        travelTotalRef.v += altAttempt.travel
        for (const other of options) {
          if (other.id !== alt.id) {
            pushRecord(other, 'conflict_skip', {
              reason: `同档排队合计 ${queueSum} 分钟（>60），已选「${alt.name}」`,
              conflictWith: alt.name,
            })
          }
        }
        return { clock: altAttempt.leave, pos: { x: alt.x, z: alt.z }, done: true }
      }
    }
  }

  pushRecord(primary, attempt.status, {
    reason: attempt.reason,
    travel: attempt.travel,
    arrive: attempt.arrive,
    queue: attempt.queue,
  })
  for (const sib of siblings) {
    pushRecord(sib, 'not_selected', {
      reason: `同档 ${slot.label} 未能安排（排队合计 ${queueSum} 分钟，仅能择一）`,
    })
  }
  return { clock, pos, done: true }
}

function attendBothInSlot(options, slot, pos, clock, config, pushRecord, attended, travelTotalRef) {
  const queueSum = slotQueueTotal(options)
  const ordered = orderSlotActivities(options, config, pos)
  let curPos = { ...pos }
  let curClock = clock

  for (const act of ordered) {
    const attempt = tryAttend(act, curPos, curClock, config)
    if (attempt.ok) {
      pushRecord(act, 'attended', {
        travel: attempt.travel,
        arrive: attempt.arrive,
        stay: attempt.stay,
        queue: attempt.queue,
        slotWait: attempt.slotWait,
        slot: slot.label,
        note: attempt.note ?? `同档排队合计 ${queueSum} 分钟（≤60），可多项参加`,
      })
      attended.push({ ...act, ...attempt })
      travelTotalRef.v += attempt.travel
      curPos = { x: act.x, z: act.z }
      curClock = attempt.leave
    } else {
      pushRecord(act, attempt.status, {
        reason: attempt.reason,
        travel: attempt.travel,
        queue: attempt.queue,
      })
    }
  }

  return { clock: curClock, pos: curPos, done: true }
}

function runSlotSchedule(activities, config) {
  const bySlot = groupBySlot(activities)
  const records = []
  const attended = []
  let pos = { ...CHILDREN_DAY_ENTRANCE }
  let clock = 0
  const travelTotalRef = { v: 0 }

  const pushRecord = (act, status, extra = {}) => {
    records.push({ id: act.id, name: act.name, status, ...extra })
  }

  for (const slot of CHILDREN_DAY_SLOTS) {
    const options = bySlot.get(slot.id) ?? []
    if (!options.length) continue

    const result = canAttendBothInSlot(options)
      ? attendBothInSlot(options, slot, pos, clock, config, pushRecord, attended, travelTotalRef)
      : attendOneInSlot(options, slot, pos, clock, config, pushRecord, attended, travelTotalRef)

    clock = result.clock
    pos = result.pos
  }

  const attendedCount = records.filter((r) => r.status === 'attended').length

  const path = [
    { ...CHILDREN_DAY_ENTRANCE, t: 0, label: '入口' },
    ...attended.map((a, idx) => ({
      x: a.x,
      z: a.z,
      t: a.arrive,
      label: a.name,
      stop: true,
      index: idx,
    })),
  ]

  const attendedNames = attended.map((a) => a.name).join(' → ')

  const travelSegments = attended.map((a, idx) => ({
    from: idx === 0 ? '活动入口' : attended[idx - 1].name,
    to: a.name,
    minutes: Math.round(a.travel),
  }))

  const timeline = buildDetailedTimeline(attended, clock, config.totalDuration)

  return {
    records,
    attended,
    attendedCount,
    attendedNames,
    missed: records.filter((r) => r.status !== 'attended').length,
    travelTotal: Math.round(travelTotalRef.v),
    travelSegments,
    timeline,
    remainingTime: Math.max(0, Math.round(config.totalDuration - clock)),
    clockEnd: clock,
    path,
  }
}

function buildDetailedTimeline(attended, clockEnd, totalDuration) {
  const rows = []
  rows.push({
    clock: 0,
    time: formatEventClock(0),
    text: '从活动入口出发',
    detail: '行程开始',
  })

  for (const a of attended) {
    if (a.travel > 0) {
      rows.push({
        clock: Math.max(0, a.arrive - a.queue - (a.slotWait ?? 0) - a.travel),
        time: `${formatEventClock(a.arrive - a.queue - a.travel)} → ${formatEventClock(a.arrive - a.queue)}`,
        text: `赶路前往「${a.name}」`,
        detail: `路程 ${Math.round(a.travel)} 分钟`,
        kind: 'travel',
      })
    }
    if (a.slotWait > 0) {
      rows.push({
        clock: a.arrive - a.queue - a.slotWait,
        time: formatEventClock(a.arrive - a.queue - a.slotWait),
        text: `抵达「${a.name}」，等待开场`,
        detail: `等待 ${Math.round(a.slotWait)} 分钟`,
        kind: 'wait',
      })
    }
    if (a.queue > 0) {
      rows.push({
        clock: a.arrive,
        time: `${formatEventClock(a.arrive)} → ${formatEventClock(a.begin)}`,
        text: `「${a.name}」排队`,
        detail: `排队 ${Math.round(a.queue)} 分钟`,
        kind: 'queue',
      })
    }
    rows.push({
      clock: a.begin,
      time: `${formatEventClock(a.begin)} → ${formatEventClock(a.leave)}`,
      text: `「${a.name}」参与活动`,
      detail: `参与 ${Math.round(a.stay)} 分钟`,
      kind: 'stay',
    })
  }

  const remaining = Math.max(0, Math.round(totalDuration - clockEnd))
  rows.push({
    clock: clockEnd,
    time: formatEventClock(clockEnd),
    text: '行程结束',
    detail: `剩余可用 ${remaining} 分钟（活动截止 ${formatEventClock(totalDuration)}）`,
    kind: 'remaining',
  })

  return rows
}

export function runChildrenDaySimulation(config) {
  let activities = [...CHILDREN_DAY_ACTIVITIES]

  if (config.conflictStrategy === 'single-category') {
    const cat = pickCategoryForSingleStrategy(activities, config)
    activities = activities.filter((a) => a.category === cat)
  }

  const result = runSlotSchedule(activities, config)

  const statusLabels = {
    attended: '已参加',
    conflict_skip: '同档未选',
    rush_fail: '赶场错过',
    travel_miss: '赶路错过',
    queue_miss: '排队过长',
    time_miss: '时间不足',
    not_selected: '未参加',
  }

  const deduped = []
  const seen = new Set()
  for (const r of result.records) {
    if (seen.has(r.id)) continue
    seen.add(r.id)
    deduped.push(r)
  }
  result.records = deduped

  return {
    ...result,
    config: { ...config },
    statusLabels,
    chartData: CHILDREN_DAY_ACTIVITIES.map((act) => {
      const rec = result.records.find((r) => r.id === act.id)
      return {
        name: act.name,
        status: rec?.status ?? 'not_selected',
        label: statusLabels[rec?.status ?? 'not_selected'],
      }
    }),
  }
}

export { activityById, canAttendBothInSlot, slotQueueTotal }

/**
 * 模拟学生手动选择方案的结果：
 * 按时段顺序依次尝试参加 selectedIds 中的活动
 */
export function simulateStudentPlan(selectedIds, config) {
  const selected = CHILDREN_DAY_ACTIVITIES.filter((a) => selectedIds.includes(a.id))
  const sorted = [...selected].sort((a, b) => a.start - b.start)

  let pos = { ...CHILDREN_DAY_ENTRANCE }
  let clock = 0
  const attended = []
  const failed = []

  for (const act of sorted) {
    const travel = travelMinutes(pos, act, config.walkSpeed)
    const arrive = Math.max(clock + travel, act.start)
    const queue = act.queueMinutes ?? 0
    const begin = arrive + queue
    const stay = Math.round(act.stay * (config.stayScale ?? 1))
    const maxLeave = Math.min(act.end, config.totalDuration ?? 240)
    const leave = Math.min(begin + stay, maxLeave)

    const canAttend =
      arrive < act.end &&
      begin < act.end &&
      begin < maxLeave &&
      clock + travel <= (config.totalDuration ?? 240)

    if (canAttend) {
      attended.push({ ...act, travel, arrive, begin, leave })
      clock = leave
      pos = { x: act.x, z: act.z }
    } else {
      failed.push(act)
    }
  }

  return {
    ids: selectedIds,
    attendedCount: attended.length,
    attended,
    failed,
    attendedNames: attended.map((a) => a.name).join(' → '),
  }
}

/**
 * 贪心最优方案：每个时段优先选排队时间最短的活动
 * 若同档排队合计 ≤60 分钟则两项都选
 */
export function getGreedyOptimal(config) {
  const greedyIds = []
  for (const slot of CHILDREN_DAY_SLOTS) {
    const inSlot = CHILDREN_DAY_ACTIVITIES.filter((a) => a.slot === slot.id)
    if (canAttendBothInSlot(inSlot)) {
      inSlot.forEach((a) => greedyIds.push(a.id))
    } else {
      const best = [...inSlot].sort((a, b) => a.queueMinutes - b.queueMinutes)[0]
      if (best) greedyIds.push(best.id)
    }
  }
  return greedyIds
}

/**
 * 枚举全部能参加最多活动数的方案（最优路径集合）
 * 用暴力枚举 2^6=64 子集，返回达到最大数量的所有方案，按总排队时间升序排列
 */
export function getAllOptimalPaths(config) {
  const n = CHILDREN_DAY_ACTIVITIES.length
  let maxCount = 0
  const candidates = []

  for (let mask = 0; mask < (1 << n); mask++) {
    const ids = CHILDREN_DAY_ACTIVITIES.filter((_, i) => mask & (1 << i)).map((a) => a.id)
    if (!ids.length) continue
    const plan = simulateStudentPlan(ids, config)
    if (plan.attendedCount > maxCount) maxCount = plan.attendedCount
    candidates.push({ ids, plan })
  }

  return candidates
    .filter((c) => c.plan.attendedCount === maxCount && c.ids.length === c.plan.attendedCount)
    .sort((a, b) => {
      const qA = a.plan.attended.reduce((s, x) => s + (x.queueMinutes ?? 0), 0)
      const qB = b.plan.attended.reduce((s, x) => s + (x.queueMinutes ?? 0), 0)
      return qA - qB
    })
    .map((c, i) => ({
      label: String.fromCharCode(65 + i),
      ids: c.ids,
      plan: c.plan,
      totalQueue: c.plan.attended.reduce((s, x) => s + (x.queueMinutes ?? 0), 0),
      isGreedy: i === 0,
    }))
}

/**
 * 对比学生方案与贪心最优方案
 */
export function compareWithGreedy(studentSelectedIds, config) {
  const greedyIds = getGreedyOptimal(config)
  const greedyPlan = simulateStudentPlan(greedyIds, config)
  const studentPlan = simulateStudentPlan(studentSelectedIds, config)
  const isOptimal = studentPlan.attendedCount >= greedyPlan.attendedCount

  let explanation = ''
  if (isOptimal) {
    explanation = '你的选择和贪心算法一样优秀！'
  } else {
    const diff = greedyPlan.attendedCount - studentPlan.attendedCount
    explanation = `贪心算法每个时段优先选排队时间最短的活动，共能参加 ${greedyPlan.attendedCount} 项，比你的方案多 ${diff} 项。`
  }

  return {
    student: studentPlan,
    greedy: { ...greedyPlan, ids: greedyIds },
    isOptimal,
    explanation,
  }
}
