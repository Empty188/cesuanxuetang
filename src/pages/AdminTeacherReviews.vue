<script setup>
import * as echarts from 'echarts'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { getTeacherReviewDonutSeriesData, getTeacherReviews } from '../analytics/siteAnalytics'
import {
  appendAdminLog,
  collectRiskHits,
  downloadCsv,
  getAdminOpsEventName,
  getModerationKey,
  listModerationMap,
  upsertModeration,
} from '../data/adminOpsStore'

const items = ref([])
const chartRef = ref(null)
let chart = null
const EVENT = getAdminOpsEventName()
const moderationMap = ref({})
const statusFilter = ref('all')
const keyword = ref('')

function load() {
  items.value = getTeacherReviews()
  moderationMap.value = listModerationMap()
}

const rows = computed(() =>
  items.value.map((r) => {
    const key = getModerationKey('review', r.id)
    const mod = moderationMap.value[key] || { status: 'pending', reason: '' }
    return { ...r, moderation: mod, risks: collectRiskHits(r.body) }
  }),
)

const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return rows.value.filter((r) => {
    if (statusFilter.value !== 'all' && (r.moderation?.status || 'pending') !== statusFilter.value) return false
    if (!kw) return true
    return `${r.courseTitle || r.courseId} ${r.body}`.toLowerCase().includes(kw)
  })
})

function buildDonutOption() {
  const data = getTeacherReviewDonutSeriesData(items.value)
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0, type: 'scroll', textStyle: { fontSize: 11 } },
    series: [
      {
        name: '教师点评',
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
  load()
  renderChart()
}

function setStatus(row, status) {
  upsertModeration('review', row.id, status, '')
  appendAdminLog('审核教师点评', row.id, status)
  refresh()
}

function exportReviews() {
  downloadCsv(
    `teacher_reviews_${Date.now()}.csv`,
    [
      { label: '时间', getter: (r) => formatTs(r.ts) },
      { label: '课程', getter: (r) => r.courseTitle || r.courseId || '—' },
      { label: '作者', getter: (r) => r.author || '教师' },
      { label: '审核状态', getter: (r) => r.moderation?.status || 'pending' },
      { label: '风险词', getter: (r) => r.risks.join('|') },
      { label: '正文', getter: (r) => r.body || '—' },
    ],
    filteredRows.value,
  )
  appendAdminLog('导出 CSV', '教师点评详情', `导出 ${filteredRows.value.length} 条`)
}

onMounted(() => {
  refresh()
  window.addEventListener('resize', onResize)
  window.addEventListener('stratalgo-teacher-reviews-changed', refresh)
  window.addEventListener(EVENT, refresh)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  window.removeEventListener('stratalgo-teacher-reviews-changed', refresh)
  window.removeEventListener(EVENT, refresh)
  if (chart) {
    chart.dispose()
    chart = null
  }
})

function formatTs(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('zh-CN')
  } catch {
    return String(iso)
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
      <span>教师点评详情</span>
    </nav>

    <header class="hero">
      <p class="eyebrow">管理端</p>
      <h1>教师点评详情</h1>
      <p class="lead muted">
        共 <strong>{{ items.length }}</strong> 条已发布点评（本机 <code class="mono">stratalgo_teacher_reviews_v1</code>），含评价正文；下方环形图与学情分析页「教师端点评统计」一致。
      </p>
    </header>

    <section class="panel">
      <h2 class="panel-title">按微课分布</h2>
      <div ref="chartRef" class="chart-ring" />
    </section>

    <section class="panel">
      <h2 class="panel-title">评价内容</h2>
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
          <input v-model.trim="keyword" type="text" placeholder="课程标题 / 点评内容" />
        </label>
        <button type="button" class="btn-export" @click="exportReviews">导出 CSV</button>
      </div>
      <p v-if="!items.length" class="muted empty">暂无教师发布记录；请教师账号在「教师点评」页发布。</p>
      <ul v-else class="review-list">
        <li v-for="r in filteredRows" :key="r.id" class="review-card">
          <div class="review-head">
            <span class="course">{{ r.courseTitle || r.courseId || '—' }}</span>
            <span class="meta muted small">
              {{ formatTs(r.ts) }} · {{ r.author || '教师' }} ·
              <span class="status" :class="r.moderation?.status || 'pending'">{{ r.moderation?.status || 'pending' }}</span>
            </span>
          </div>
          <p class="review-body">{{ r.body }}</p>
          <div class="tags" v-if="r.risks.length">
            <span class="tag risk" v-for="w in r.risks" :key="`${r.id}-${w}`">风险：{{ w }}</span>
          </div>
          <div class="actions">
            <button type="button" class="btn-mini pass" @click="setStatus(r, 'approved')">通过</button>
            <button type="button" class="btn-mini wait" @click="setStatus(r, 'pending')">待审核</button>
            <button type="button" class="btn-mini reject" @click="setStatus(r, 'rejected')">驳回</button>
          </div>
        </li>
      </ul>
      <p v-if="items.length && !filteredRows.length" class="muted small">当前筛选下暂无记录。</p>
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

.review-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.review-card {
  padding: 14px 14px 12px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: rgba(26, 47, 90, 0.04);
}

.review-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 10px;
}

@media (min-width: 560px) {
  .review-head {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }
}

.course {
  font-weight: 800;
  color: var(--text-h);
  font-size: 15px;
}

.review-body {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text);
  white-space: pre-wrap;
  word-break: break-word;
}

.status.pending { color: #b45309; }
.status.approved { color: #2e7d32; }
.status.rejected { color: #b91c1c; }

.tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.tag { font-size: 12px; padding: 3px 8px; border-radius: 999px; border: 1px solid var(--border); font-weight: 700; }
.tag.risk { border-color: rgba(185, 28, 28, 0.35); color: #b91c1c; background: rgba(185, 28, 28, 0.08); }

.actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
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
