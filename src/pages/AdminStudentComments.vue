<script setup>
import * as echarts from 'echarts'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { getFeedbackEvents, getStudentCommentDonutSeriesData } from '../analytics/siteAnalytics'
import {
  appendAdminLog,
  collectRiskHits,
  downloadCsv,
  getAdminOpsEventName,
  getModerationKey,
  listModerationMap,
  upsertModeration,
} from '../data/adminOpsStore'

const chartRef = ref(null)
let chart = null

const commentEvents = ref([])
const moderationMap = ref({})
const statusFilter = ref('all')
const keyword = ref('')
const EVENT = getAdminOpsEventName()

function loadComments() {
  commentEvents.value = getFeedbackEvents().filter((e) => e.type === 'comment')
  moderationMap.value = listModerationMap()
}

const rows = computed(() =>
  commentEvents.value.map((e) => {
    const key = getModerationKey('comment', e.id)
    const mod = moderationMap.value[key] || { status: 'pending', reason: '' }
    return { ...e, moderation: mod, risks: collectRiskHits(e.summary) }
  }),
)

const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return rows.value.filter((r) => {
    if (statusFilter.value !== 'all' && (r.moderation?.status || 'pending') !== statusFilter.value) return false
    if (!kw) return true
    return `${r.courseId} ${r.summary} ${(r.tags || []).join(' ')}`.toLowerCase().includes(kw)
  })
})

function buildDonutOption() {
  const data = getStudentCommentDonutSeriesData(commentEvents.value)
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0, type: 'scroll', textStyle: { fontSize: 11 } },
    series: [
      {
        name: '学生留言',
        type: 'pie',
        radius: ['40%', '68%'],
        center: ['50%', '44%'],
        data,
        label: { formatter: '{b}\n{d}%', fontSize: 11 },
        emphasis: { itemStyle: { shadowBlur: 10 } },
      },
    ],
  }
}

function renderChart() {
  if (chart) {
    chart.dispose()
    chart = null
  }
  nextTick(() => {
    const el = chartRef.value
    if (!el) return
    chart = echarts.init(el)
    chart.setOption(buildDonutOption())
  })
}

function onResize() {
  chart?.resize()
}

function refresh() {
  loadComments()
  renderChart()
}

function setStatus(row, status) {
  upsertModeration('comment', row.id, status, '')
  appendAdminLog('审核学生留言', row.id, status)
  refresh()
}

function exportComments() {
  downloadCsv(
    `student_comments_${Date.now()}.csv`,
    [
      { label: '时间', getter: (r) => formatTs(r.ts) },
      { label: '课程', getter: (r) => r.courseId || '—' },
      { label: '情感', getter: (r) => r.sentiment || '反馈' },
      { label: '审核状态', getter: (r) => r.moderation?.status || 'pending' },
      { label: '风险词', getter: (r) => r.risks.join('|') },
      { label: '内容', getter: (r) => r.summary || '—' },
    ],
    filteredRows.value,
  )
  appendAdminLog('导出 CSV', '学生留言详情', `导出 ${filteredRows.value.length} 条`)
}

onMounted(() => {
  refresh()
  window.addEventListener('resize', onResize)
  window.addEventListener('stratalgo-analytics-changed', refresh)
  window.addEventListener(EVENT, refresh)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  window.removeEventListener('stratalgo-analytics-changed', refresh)
  window.removeEventListener(EVENT, refresh)
  if (chart) {
    chart.dispose()
    chart = null
  }
})

function formatTs(ts) {
  if (!ts) return '—'
  try {
    return new Date(ts).toLocaleString('zh-CN')
  } catch {
    return String(ts)
  }
}
</script>

<template>
  <div class="page">
    <nav class="breadcrumb muted small">
      <router-link to="/admin">管理首页</router-link>
      <span aria-hidden="true"> / </span>
      <router-link to="/admin/analytics#feedback-stats">学情分析</router-link>
      <span aria-hidden="true"> / </span>
      <span>学生留言详情</span>
    </nav>

    <header class="hero">
      <p class="eyebrow">管理端</p>
      <h1>学生留言详情</h1>
      <p class="lead muted">
        共 <strong>{{ commentEvents.length }}</strong> 条留言类提交（<code class="mono">type=comment</code>，本机
        <code class="mono">stratalgo_feedback_events_v1</code>）。环形图与学情分析「学生端留言统计」一致。
      </p>
    </header>

    <section class="panel">
      <h2 class="panel-title">情感分布</h2>
      <div ref="chartRef" class="chart-ring" />
    </section>

    <section class="panel">
      <h2 class="panel-title">留言内容</h2>
      <div class="tools">
        <label>
          审核状态
          <select v-model="statusFilter">
            <option value="all">全部</option>
            <option value="pending">待审核</option>
            <option value="approved">已通过</option>
            <option value="rejected">已驳回</option>
          </select>
        </label>
        <label class="grow">
          搜索
          <input v-model.trim="keyword" type="text" placeholder="课程/关键词/标签" />
        </label>
        <button type="button" class="btn-export" @click="exportComments">导出 CSV</button>
      </div>
      <p v-if="!commentEvents.length" class="muted empty">暂无留言；学生在微课「反思 &amp; 反馈」提交评论后出现在此。</p>
      <ul v-else class="list">
        <li v-for="e in filteredRows" :key="e.id" class="card">
          <div class="row">
            <span class="pill">{{ e.sentiment || '反馈' }}</span>
            <span class="pill status" :class="e.moderation?.status || 'pending'">{{ e.moderation?.status || 'pending' }}</span>
            <span class="meta muted small">{{ formatTs(e.ts) }} · 课程 {{ e.courseId || '—' }}</span>
          </div>
          <p class="body">{{ e.summary || '—' }}</p>
          <div v-if="e.tags?.length" class="tags">
            <span v-for="t in e.tags" :key="t" class="tag">{{ t }}</span>
            <span v-for="r in e.risks" :key="`risk-${e.id}-${r}`" class="tag risk">风险：{{ r }}</span>
          </div>
          <div class="actions">
            <button type="button" class="btn-mini pass" @click="setStatus(e, 'approved')">通过</button>
            <button type="button" class="btn-mini wait" @click="setStatus(e, 'pending')">待审核</button>
            <button type="button" class="btn-mini reject" @click="setStatus(e, 'rejected')">驳回</button>
          </div>
        </li>
      </ul>
      <p v-if="commentEvents.length && !filteredRows.length" class="muted small">当前筛选下暂无记录。</p>
    </section>
  </div>
</template>

<style scoped>
.page {
  width: min(900px, calc(100% - 40px));
  margin: 0 auto;
  padding: 28px 0 48px;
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
  font-size: clamp(1.35rem, 2.5vw, 1.65rem);
  color: var(--text-h);
}

.lead {
  margin: 0 0 22px;
  line-height: 1.65;
  max-width: 48rem;
}

.mono {
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 12px;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--code-bg, rgba(0, 0, 0, 0.06));
}

.panel {
  margin-bottom: 22px;
  padding: 18px 18px 16px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
}

.panel-title {
  margin: 0 0 12px;
  font-size: 1.05rem;
  font-weight: 800;
  color: var(--text-h);
}

.tools {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: flex-end;
  margin-bottom: 10px;
}

.tools label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--text-muted);
}

.tools label.grow { flex: 1; min-width: 220px; }

.tools select,
.tools input {
  height: 34px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text-h);
  padding: 0 10px;
  font: inherit;
}

.btn-export {
  height: 34px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text-h);
  font-weight: 700;
  padding: 0 12px;
  cursor: pointer;
}

.chart-ring {
  width: 100%;
  height: 300px;
}

.empty {
  margin: 0;
  line-height: 1.6;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.card {
  padding: 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: rgba(26, 47, 90, 0.04);
}

.row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  align-items: center;
}

.pill {
  font-size: 12px;
  font-weight: 900;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(245, 166, 35, 0.15);
  border: 1px solid rgba(245, 166, 35, 0.35);
  color: var(--text-h);
}

.pill.status.pending { background: rgba(245,166,35,.15); color: #b45309; }
.pill.status.approved { background: rgba(46,125,50,.12); color: #2e7d32; }
.pill.status.rejected { background: rgba(185,28,28,.12); color: #b91c1c; }

.body {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text);
  white-space: pre-wrap;
  word-break: break-word;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.tag {
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid var(--border);
  font-weight: 700;
}

.tag.risk {
  border-color: rgba(185, 28, 28, 0.35);
  color: #b91c1c;
  background: rgba(185, 28, 28, 0.08);
}

.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.btn-mini {
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  padding: 0 10px;
  font-weight: 700;
  cursor: pointer;
}

.btn-mini.pass { border-color: rgba(46,125,50,.35); color: #2e7d32; }
.btn-mini.reject { border-color: rgba(185,28,28,.35); color: #b91c1c; }
</style>
