<script setup>
import * as echarts from 'echarts'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import courses from '../data/courses.json'
import {
  aggregateViewsMerged,
  getFeedbackEvents,
  getStudentCommentDonutSeriesData,
  getTeacherReviewDonutSeriesData,
  getTeacherReviews,
  getViewEvents,
  keywordFreqFromCardsAndEvents,
} from '../analytics/siteAnalytics'
import { collectRiskHits } from '../data/adminOpsStore'

const PAGE_LABEL = {
  video: '微课视频',
  simulation: '虚拟仿真',
  materials: '资料讲义',
  exercise: '练习测试',
  feedback: '反思反馈',
  other: '其他',
}
const route = useRoute()
const router = useRouter()

const viewBarRef = ref(null)
const studentRingRef = ref(null)
const teacherRingRef = ref(null)
const personaRadarRef = ref(null)
const chartInstances = ref([])

const feedbackEvents = ref([])
const teacherReviews = ref([])
const viewEvents = ref([])
const selectedCourse = ref('all')
const compareDays = ref(7)
const sectionMap = {
  'admin-analytics-feedback-stats': 'feedback-stats',
  'admin-analytics-feedback-organize': 'feedback-organize',
  'admin-analytics-views': 'views',
  'admin-analytics-personas': 'personas',
}
const singleSection = computed(() => sectionMap[route.name] || '')
const isSingleSectionPage = computed(() => Boolean(singleSection.value))

function refreshData() {
  feedbackEvents.value = getFeedbackEvents()
  teacherReviews.value = getTeacherReviews()
  viewEvents.value = getViewEvents()
}

const staticCardCount = computed(() => {
  const picked = selectedCourse.value === 'all' ? courses : courses.filter((c) => c.id === selectedCourse.value)
  return picked.reduce((n, c) => n + (c.studentFeedback?.cards?.length ?? 0), 0)
})

const courseOptions = computed(() => [{ id: 'all', title: '全部课程' }, ...courses.map((c) => ({ id: c.id, title: c.title }))])

const filteredFeedbackEvents = computed(() =>
  selectedCourse.value === 'all' ? feedbackEvents.value : feedbackEvents.value.filter((e) => e.courseId === selectedCourse.value),
)

const filteredTeacherReviews = computed(() =>
  selectedCourse.value === 'all'
    ? teacherReviews.value
    : teacherReviews.value.filter((r) => r.courseId === selectedCourse.value),
)

const studentCommentCount = computed(() => filteredFeedbackEvents.value.filter((e) => e.type === 'comment').length)

const teacherReviewCount = computed(() => filteredTeacherReviews.value.length)

const keywordRows = computed(() => {
  const pickedCourses = selectedCourse.value === 'all' ? courses : courses.filter((c) => c.id === selectedCourse.value)
  return keywordFreqFromCardsAndEvents(pickedCourses, filteredFeedbackEvents.value, 30)
})

const riskRows = computed(() => {
  const rows = []
  for (const e of filteredFeedbackEvents.value) {
    const hits = collectRiskHits(e.summary)
    if (hits.length) rows.push({ kind: '学生留言', courseId: e.courseId || '—', ts: e.ts, text: e.summary || '', hits })
  }
  for (const r of filteredTeacherReviews.value) {
    const hits = collectRiskHits(r.body)
    if (hits.length) rows.push({ kind: '教师点评', courseId: r.courseId || '—', ts: r.ts, text: r.body || '', hits })
  }
  return rows.sort((a, b) => Number(new Date(b.ts).getTime() || b.ts || 0) - Number(new Date(a.ts).getTime() || a.ts || 0))
})

const periodCompare = computed(() => {
  const days = Number(compareDays.value) || 7
  const ms = days * 24 * 60 * 60 * 1000
  const now = Date.now()
  const startCurrent = now - ms
  const startPrev = now - ms * 2
  const rows = filteredFeedbackEvents.value.filter((e) => Number(e.ts) > 0)
  const current = rows.filter((e) => Number(e.ts) >= startCurrent).length
  const previous = rows.filter((e) => Number(e.ts) >= startPrev && Number(e.ts) < startCurrent).length
  const delta = current - previous
  return { current, previous, delta, days }
})

const viewMerged = computed(() => {
  if (selectedCourse.value === 'all') return aggregateViewsMerged()
  const live = {}
  for (const v of viewEvents.value) {
    if (v.courseId !== selectedCourse.value) continue
    const p = v.page || 'other'
    live[p] = (live[p] ?? 0) + 1
  }
  return { merged: live, seed: {}, live }
})

function disposeCharts() {
  chartInstances.value.forEach((c) => c.dispose())
  chartInstances.value = []
}

function buildViewBarOption() {
  const { merged } = viewMerged.value
  const keys = ['video', 'simulation', 'materials', 'exercise', 'feedback'].filter((k) => merged[k] != null)
  const cats = keys.map((k) => PAGE_LABEL[k] ?? k)
  const vals = keys.map((k) => merged[k] ?? 0)
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 48, right: 24, top: 32, bottom: 40 },
    xAxis: { type: 'category', data: cats, axisLabel: { interval: 0, rotate: 22 } },
    yAxis: { type: 'value', name: '次数' },
    series: [
      {
        type: 'bar',
        data: vals,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#f5a623' },
            { offset: 1, color: '#1a2f5a' },
          ]),
        },
        barMaxWidth: 48,
      },
    ],
  }
}

function buildStudentCommentRingOption() {
  const data = getStudentCommentDonutSeriesData(filteredFeedbackEvents.value)
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0, type: 'scroll', textStyle: { fontSize: 11 } },
    series: [
      {
        name: '学生留言',
        type: 'pie',
        radius: ['42%', '70%'],
        center: ['50%', '46%'],
        data,
        label: { formatter: '{b}\n{d}%', fontSize: 11 },
        emphasis: { itemStyle: { shadowBlur: 10 } },
      },
    ],
  }
}

function buildTeacherReviewRingOption() {
  const data = getTeacherReviewDonutSeriesData(filteredTeacherReviews.value)
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0, type: 'scroll', textStyle: { fontSize: 11 } },
    series: [
      {
        name: '教师点评',
        type: 'pie',
        radius: ['42%', '70%'],
        center: ['50%', '46%'],
        data,
        label: { formatter: '{b}\n{d}%', fontSize: 11 },
        emphasis: { itemStyle: { shadowBlur: 10 } },
      },
    ],
  }
}

/** 根据各 Tab 访问量构造三类「观看人物」画像（演示加权，非真实分群） */
function buildPersonaRadarOption() {
  const { merged } = viewMerged.value
  const dims = ['video', 'simulation', 'materials', 'exercise', 'feedback']
  const labels = dims.map((k) => PAGE_LABEL[k])
  const raw = dims.map((k) => Math.log10(10 + (merged[k] ?? 0)))
  const maxR = Math.max(...raw, 0.1)
  const base = raw.map((x) => Number(((x / maxR) * 5).toFixed(2)))
  const mul = (factors) => base.map((v, i) => Number(Math.min(5, v * factors[i]).toFixed(2)))

  const indicator = labels.map((name) => ({ name, max: 5 }))
  return {
    tooltip: {},
    legend: { bottom: 0, data: ['修读主力（偏视频/练习）', '仿真探索型', '资料与反馈型'] },
    radar: { indicator, radius: '58%', center: ['50%', '48%'] },
    series: [
      {
        type: 'radar',
        data: [
          { value: mul([1.05, 0.88, 0.92, 1.02, 0.85]), name: '修读主力（偏视频/练习）', areaStyle: { opacity: 0.12 } },
          { value: mul([0.82, 1.08, 0.78, 0.9, 0.8]), name: '仿真探索型', areaStyle: { opacity: 0.12 } },
          { value: mul([0.9, 0.75, 1.05, 0.82, 0.95]), name: '资料与反馈型', areaStyle: { opacity: 0.12 } },
        ],
      },
    ],
  }
}

function mountChart(el, option) {
  if (!el) return null
  const c = echarts.init(el)
  c.setOption(option)
  chartInstances.value = [...chartInstances.value, c]
  return c
}

function renderAllCharts() {
  disposeCharts()
  nextTick(() => {
    mountChart(viewBarRef.value, buildViewBarOption())
    mountChart(studentRingRef.value, buildStudentCommentRingOption())
    mountChart(teacherRingRef.value, buildTeacherReviewRingOption())
    mountChart(personaRadarRef.value, buildPersonaRadarOption())
  })
}

function onResize() {
  chartInstances.value.forEach((c) => c.resize())
}

function onAnalyticsChanged() {
  refreshData()
  renderAllCharts()
}

onMounted(() => {
  refreshData()
  renderAllCharts()
  window.addEventListener('resize', onResize)
  window.addEventListener('stratalgo-analytics-changed', onAnalyticsChanged)
  window.addEventListener('stratalgo-teacher-reviews-changed', onAnalyticsChanged)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  window.removeEventListener('stratalgo-analytics-changed', onAnalyticsChanged)
  window.removeEventListener('stratalgo-teacher-reviews-changed', onAnalyticsChanged)
  disposeCharts()
})

watch(selectedCourse, () => {
  renderAllCharts()
})

function formatTs(ts) {
  if (!ts) return '—'
  try {
    return new Date(ts).toLocaleString('zh-CN')
  } catch {
    return String(ts)
  }
}

function typeLabel(t) {
  if (t === 'comment') return '留言'
  if (t === 'reflection') return '反思'
  if (t === 'issue') return '问题'
  return String(t ?? '—')
}
</script>

<template>
  <div class="analytics-page">
    <button v-if="isSingleSectionPage" type="button" class="back-btn" @click="router.push('/admin')">← 返回</button>
    <nav class="breadcrumb muted small">
      <router-link to="/admin">管理首页</router-link>
      <span aria-hidden="true"> / </span>
      <span>学情与反馈分析</span>
    </nav>

    <header class="hero">
      <p class="eyebrow">管理端</p>
      <h1>学情与反馈分析</h1>
      <p class="lead muted">
        统计反馈数据、整理关键词、汇总各 Tab 观看次数，并基于访问结构生成演示用「观看人物」雷达画像。数据来自课程 JSON
        内置反馈与本机访问/提交埋点（<code class="mono">stratalgo_views_v1</code>、<code class="mono">stratalgo_feedback_events_v1</code>）。
      </p>
      <div class="filter-row">
        <label>
          课程
          <select v-model="selectedCourse">
            <option v-for="c in courseOptions" :key="c.id" :value="c.id">{{ c.title }}</option>
          </select>
        </label>
        <label>
          周期对比
          <select v-model.number="compareDays">
            <option :value="7">近 7 天</option>
            <option :value="14">近 14 天</option>
            <option :value="30">近 30 天</option>
          </select>
        </label>
      </div>
      <div class="compare-cards">
        <div class="cc"><span>当前周期提交</span><strong>{{ periodCompare.current }}</strong></div>
        <div class="cc"><span>上一周期提交</span><strong>{{ periodCompare.previous }}</strong></div>
        <div class="cc"><span>变化</span><strong :class="periodCompare.delta >= 0 ? 'up' : 'down'">{{ periodCompare.delta >= 0 ? '+' : '' }}{{ periodCompare.delta }}</strong></div>
      </div>
    </header>

    <section v-if="!isSingleSectionPage || singleSection === 'feedback-stats'" id="feedback-stats" class="panel">
      <h2 class="panel-title">反馈数据统计</h2>
      <p class="panel-desc muted small">
        内置反馈卡片共 <strong>{{ staticCardCount }}</strong> 条（仍参与下方「关键词」合并统计）；学生端<strong>留言类</strong>事件
        <strong>{{ studentCommentCount }}</strong> 条；教师端已发布点评 <strong>{{ teacherReviewCount }}</strong> 条（本机
        <code class="mono">stratalgo_feedback_events_v1</code> /
        <code class="mono">stratalgo_teacher_reviews_v1</code>）。下方为两个环形图：左为学生留言情感分布，右为教师点评按微课条数分布；左侧卡片下「查看详情」打开学生留言列表专页，右侧卡片下打开教师点评全文专页。
      </p>
      <div class="ring-grid">
        <div class="ring-cell">
          <h3 class="ring-heading">学生端留言统计</h3>
          <p class="ring-hint muted small">仅统计「反思 &amp; 反馈」中提交的留言（<code class="mono">type=comment</code>）及情感字段。</p>
          <div ref="studentRingRef" class="chart-box chart-ring" />
          <div class="ring-detail-row">
            <router-link class="btn-detail" to="/admin/student-comments">查看详情</router-link>
            <span class="detail-hint muted small">学生留言全文、课程与同款环形图</span>
          </div>
        </div>
        <div class="ring-cell">
          <h3 class="ring-heading">教师端点评统计</h3>
          <p class="ring-hint muted small">按教师工作台「教师点评」中关联微课的发布条数聚合。</p>
          <div ref="teacherRingRef" class="chart-box chart-ring" />
          <div class="ring-detail-row">
            <router-link class="btn-detail" to="/admin/teacher-reviews">查看详情</router-link>
            <span class="detail-hint muted small">教师点评条数、正文与同款环形图</span>
          </div>
        </div>
      </div>
    </section>

    <section v-if="!isSingleSectionPage || singleSection === 'feedback-organize'" id="feedback-organize" class="panel">
      <h2 class="panel-title">反馈整理（关键词）</h2>
      <p class="panel-desc muted small">合并内置卡片与学生提交文本、标签的高频词，便于快速把握改进方向。</p>
      <div class="kw-table-wrap">
        <table class="kw-table">
          <thead>
            <tr>
              <th>关键词</th>
              <th>频次</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in keywordRows" :key="row.word">
              <td>{{ row.word }}</td>
              <td class="mono">{{ row.count }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h3 class="sub-title">近期提交明细</h3>
      <div class="kw-table-wrap">
        <table class="kw-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>类型</th>
              <th>课程</th>
              <th>摘要</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in filteredFeedbackEvents.slice(0, 25)" :key="e.id">
              <td class="nowrap">{{ formatTs(e.ts) }}</td>
              <td>{{ typeLabel(e.type) }}</td>
              <td class="mono">{{ e.courseId || '—' }}</td>
              <td class="clip">{{ e.summary || '—' }}</td>
            </tr>
            <tr v-if="!filteredFeedbackEvents.length">
              <td colspan="4" class="muted">暂无学生端提交记录；在课程「反思 &amp; 反馈」页提交后会出现在此。</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h3 class="sub-title">风险词命中（演示）</h3>
      <div class="kw-table-wrap">
        <table class="kw-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>来源</th>
              <th>课程</th>
              <th>命中词</th>
              <th>摘要</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in riskRows.slice(0, 20)" :key="`${r.kind}-${r.ts}-${r.text}`">
              <td class="nowrap">{{ formatTs(r.ts) }}</td>
              <td>{{ r.kind }}</td>
              <td class="mono">{{ r.courseId }}</td>
              <td>{{ r.hits.join('、') }}</td>
              <td class="clip">{{ r.text || '—' }}</td>
            </tr>
            <tr v-if="!riskRows.length">
              <td colspan="5" class="muted">当前筛选范围下暂无风险词命中。</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="!isSingleSectionPage || singleSection === 'views'" id="views" class="panel">
      <h2 class="panel-title">观看次数统计</h2>
      <p class="panel-desc muted small">
        柱状图为「演示基线 + 本机实时访问」合并。当前本机记录访问事件 <strong>{{ viewEvents.length }}</strong> 条。
      </p>
      <div ref="viewBarRef" class="chart-box chart-tall" />
    </section>

    <section v-if="!isSingleSectionPage || singleSection === 'personas'" id="personas" class="panel">
      <h2 class="panel-title">观看人物画像（演示）</h2>
      <p class="panel-desc muted small">
        按各 Tab 访问量归一化后，用三组权重合成「修读主力 / 仿真探索 / 资料与反馈」画像，用于答辩展示；非真实用户分群。
      </p>
      <div ref="personaRadarRef" class="chart-box chart-tall" />
    </section>
  </div>
</template>

<style scoped>
.analytics-page {
  width: min(1100px, calc(100% - 40px));
  margin: 0 auto;
  padding: 28px 0 48px;
}

.back-btn {
  height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
  margin-bottom: 12px;
}

.breadcrumb {
  margin-bottom: 16px;
}

.breadcrumb a {
  color: var(--brand);
  font-weight: 700;
  text-decoration: none;
}

.eyebrow {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gold);
}

.hero h1 {
  margin: 0 0 10px;
  font-size: clamp(1.35rem, 2.5vw, 1.75rem);
  color: var(--text-h);
}

.lead {
  margin: 0 0 20px;
  line-height: 1.65;
  max-width: 52rem;
}

.filter-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: flex-end;
  margin-bottom: 8px;
}

.filter-row label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--text-muted);
}

.filter-row select {
  height: 34px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text-h);
  padding: 0 10px;
  font: inherit;
}

.compare-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 10px;
}

.cc {
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  border-radius: 10px;
  padding: 10px 12px;
}

.cc span { display: block; font-size: 12px; color: var(--text-muted); }
.cc strong { display: block; margin-top: 6px; font-size: 22px; line-height: 1.1; color: var(--text-h); }
.cc strong.up { color: #2e7d32; }
.cc strong.down { color: #b91c1c; }

.mono {
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 12px;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--code-bg, rgba(0, 0, 0, 0.06));
}

.panel {
  margin-bottom: 28px;
  padding: 18px 18px 16px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
}

.panel-title {
  margin: 0 0 8px;
  font-size: 1.15rem;
  color: var(--text-h);
}

.panel-desc {
  margin: 0 0 14px;
  line-height: 1.55;
}

.sub-title {
  margin: 20px 0 10px;
  font-size: 1rem;
  color: var(--text-h);
}

.chart-box {
  width: 100%;
  height: 320px;
}

.chart-tall {
  height: 380px;
}

.ring-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: stretch;
}

@media (max-width: 820px) {
  .ring-grid {
    grid-template-columns: 1fr;
  }
}

.ring-cell {
  padding: 12px 12px 4px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: rgba(26, 47, 90, 0.03);
}

:global(.dark) .ring-cell {
  background: rgba(255, 255, 255, 0.03);
}

.ring-heading {
  margin: 0 0 6px;
  font-size: 1rem;
  font-weight: 800;
  color: var(--text-h);
  text-align: center;
}

.ring-hint {
  margin: 0 0 8px;
  text-align: center;
  line-height: 1.45;
  font-size: 12px;
  padding: 0 6px;
}

.chart-ring {
  height: 300px;
}

.ring-detail-row {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  padding-bottom: 8px;
}

.btn-detail {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  font-weight: 800;
  font-size: 14px;
  text-decoration: none;
  color: #fff;
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%);
  box-shadow: 0 2px 10px rgba(26, 47, 90, 0.2);
}

.btn-detail:hover {
  filter: brightness(1.06);
}

.detail-hint {
  text-align: center;
  line-height: 1.4;
  max-width: 16rem;
}

.kw-table-wrap {
  overflow-x: auto;
  margin-bottom: 8px;
}

.kw-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.kw-table th,
.kw-table td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
  text-align: left;
}

.kw-table th {
  font-weight: 800;
  background: rgba(26, 47, 90, 0.06);
}

:global(.dark) .kw-table th {
  background: rgba(255, 255, 255, 0.05);
}

.nowrap {
  white-space: nowrap;
  font-size: 13px;
}

.clip {
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
