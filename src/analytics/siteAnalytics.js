/**
 * 站点行为与反馈的本地埋点（演示）：写入 localStorage，供管理端统计。
 * 正式环境应上报服务端或埋点平台。
 */
const VIEW_KEY = 'stratalgo_views_v1'
const FB_KEY = 'stratalgo_feedback_events_v1'
const TEACHER_REVIEWS_KEY = 'stratalgo_teacher_reviews_v1'

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const p = JSON.parse(raw)
    return Array.isArray(p) ? p : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, val) {
  localStorage.setItem(key, JSON.stringify(val))
  try {
    window.dispatchEvent(new CustomEvent('stratalgo-analytics-changed'))
  } catch {
    /* ignore */
  }
}

/** 页面访问：微课各 Tab 进入时调用 */
export function recordPageView({ courseId, page }) {
  const arr = readJson(VIEW_KEY, [])
  arr.push({
    ts: Date.now(),
    courseId: String(courseId ?? ''),
    page: String(page ?? 'unknown'),
  })
  while (arr.length > 8000) arr.shift()
  writeJson(VIEW_KEY, arr)
}

/**
 * @param {{ courseId: string, type: 'comment'|'reflection'|'issue', text?: string, summary?: string, sentiment?: string, tags?: string[], issueType?: string }} payload
 */
export function recordFeedbackSubmit(payload) {
  const arr = readJson(FB_KEY, [])
  arr.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    ts: Date.now(),
    courseId: String(payload.courseId ?? ''),
    type: payload.type,
    summary: payload.summary ?? payload.text ?? '',
    sentiment: payload.sentiment ?? '',
    tags: Array.isArray(payload.tags) ? payload.tags : [],
    issueType: payload.issueType ?? '',
  })
  while (arr.length > 800) arr.pop()
  writeJson(FB_KEY, arr)
}

export function getViewEvents() {
  return readJson(VIEW_KEY, [])
}

export function getFeedbackEvents() {
  return readJson(FB_KEY, [])
}

/** 教师端「发布点评」写入的列表（与 TeacherReviews 一致） */
export function getTeacherReviews() {
  const arr = readJson(TEACHER_REVIEWS_KEY, [])
  return Array.isArray(arr) ? arr.filter((x) => x && typeof x.body === 'string') : []
}

/** 教师点评按关联微课标题聚合（环形图） */
export function countTeacherReviewsByCourse(reviews) {
  const map = {}
  for (const r of reviews ?? []) {
    const k = String(r.courseTitle ?? r.courseId ?? '未分类').trim() || '未分类'
    map[k] = (map[k] ?? 0) + 1
  }
  return map
}

/** 供 ECharts 环形图：教师点评按微课条数（与学情分析页一致） */
export function getTeacherReviewDonutSeriesData(reviews) {
  const map = countTeacherReviewsByCourse(reviews)
  const pairs = Object.entries(map).filter(([, v]) => (v ?? 0) > 0)
  if (!pairs.length) {
    return [{ name: '暂无教师点评', value: 1, itemStyle: { color: 'rgba(148, 163, 184, 0.55)' } }]
  }
  return pairs.map(([name, value]) => ({ name, value }))
}

/** 供 ECharts：学生留言情感分布（与学情分析一致） */
export function getStudentCommentDonutSeriesData(events) {
  const map = countSentimentFromFeedbackEvents(events)
  const pairs = Object.entries(map).filter(([, v]) => (v ?? 0) > 0)
  if (!pairs.length) {
    return [{ name: '暂无留言提交', value: 1, itemStyle: { color: 'rgba(148, 163, 184, 0.55)' } }]
  }
  return pairs.map(([name, value]) => ({ name, value }))
}

/** 演示基线 + 本机实时访问合并（便于空数据时仍可展示趋势） */
export function aggregateViewsMerged() {
  const SEED = {
    video: 118,
    simulation: 76,
    materials: 44,
    exercise: 36,
    feedback: 51,
  }
  const live = {}
  for (const v of getViewEvents()) {
    const p = v.page || 'other'
    live[p] = (live[p] ?? 0) + 1
  }
  const keys = new Set([...Object.keys(SEED), ...Object.keys(live)])
  const merged = {}
  for (const k of keys) merged[k] = (SEED[k] ?? 0) + (live[k] ?? 0)
  return { merged, seed: SEED, live }
}

export function countSentimentFromCourseCards(courses) {
  const map = {}
  for (const c of courses) {
    for (const card of c.studentFeedback?.cards ?? []) {
      const s = String(card.sentiment ?? '未标注').trim() || '未标注'
      map[s] = (map[s] ?? 0) + 1
    }
  }
  return map
}

export function countSentimentFromFeedbackEvents(events) {
  const map = {}
  for (const e of events) {
    if (e.type !== 'comment') continue
    const s = String(e.sentiment ?? '反馈').trim() || '反馈'
    map[s] = (map[s] ?? 0) + 1
  }
  return map
}

export function mergeSentimentCounts(a, b) {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) {
    out[k] = (out[k] ?? 0) + v
  }
  return out
}

export function keywordFreqFromCardsAndEvents(courses, events, topN = 24) {
  const map = new Map()
  const add = (s, w = 1) => {
    const k = String(s ?? '').trim()
    if (!k || k.length < 2) return
    map.set(k, (map.get(k) ?? 0) + w)
  }
  for (const c of courses) {
    for (const card of c.studentFeedback?.cards ?? []) {
      for (const t of card.tags ?? []) add(t, 2)
      const sum = String(card.summary ?? '')
      sum
        .split(/[，。；、,.!?！？\s]+/)
        .map((x) => x.trim())
        .filter((x) => x.length >= 2 && x.length <= 10)
        .forEach((x) => add(x, 1))
    }
  }
  for (const e of events) {
    for (const t of e.tags ?? []) add(t, 2)
    const sum = String(e.summary ?? '')
    sum
      .split(/[，。；、,.!?！？\s]+/)
      .map((x) => x.trim())
      .filter((x) => x.length >= 2 && x.length <= 10)
      .forEach((x) => add(x, 1))
  }
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([word, count]) => ({ word, count }))
}
