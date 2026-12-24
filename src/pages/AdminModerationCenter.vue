<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { getFeedbackEvents, getTeacherReviews } from '../analytics/siteAnalytics'
import {
  appendAdminLog,
  collectRiskHits,
  downloadCsv,
  getAdminOpsEventName,
  getModerationKey,
  listAdminLogs,
  listModerationMap,
  upsertModeration,
} from '../data/adminOpsStore'

const EVENT = getAdminOpsEventName()
const feedback = ref([])
const reviews = ref([])
const moderationMap = ref({})
const logs = ref([])
const typeFilter = ref('all')
const statusFilter = ref('all')
const riskOnly = ref(false)
const keyword = ref('')
const reasonText = ref('')

function refresh() {
  feedback.value = getFeedbackEvents().filter((e) => e.type === 'comment')
  reviews.value = getTeacherReviews()
  moderationMap.value = listModerationMap()
  logs.value = listAdminLogs()
}

const rows = computed(() => {
  const commentRows = feedback.value.map((e) => ({
    kind: 'comment',
    id: e.id,
    time: e.ts,
    course: e.courseId || '—',
    author: '学生',
    sentiment: e.sentiment || '反馈',
    text: e.summary || '',
    tags: Array.isArray(e.tags) ? e.tags : [],
  }))
  const reviewRows = reviews.value.map((r) => ({
    kind: 'review',
    id: r.id,
    time: new Date(r.ts).getTime(),
    course: r.courseTitle || r.courseId || '—',
    author: r.author || '教师',
    sentiment: '教师点评',
    text: r.body || '',
    tags: [],
  }))
  return [...commentRows, ...reviewRows]
    .map((row) => {
      const key = getModerationKey(row.kind, row.id)
      const mod = moderationMap.value[key] || { status: 'pending', reason: '' }
      const risks = collectRiskHits(row.text)
      return { ...row, moderation: mod, risks }
    })
    .sort((a, b) => Number(b.time || 0) - Number(a.time || 0))
})

const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return rows.value.filter((row) => {
    if (typeFilter.value !== 'all' && row.kind !== typeFilter.value) return false
    if (statusFilter.value !== 'all' && (row.moderation?.status || 'pending') !== statusFilter.value) return false
    if (riskOnly.value && row.risks.length === 0) return false
    if (!kw) return true
    const hay = `${row.course} ${row.author} ${row.text} ${row.tags.join(' ')}`.toLowerCase()
    return hay.includes(kw)
  })
})

const moderationStats = computed(() => {
  const total = rows.value.length
  const pending = rows.value.filter((r) => (r.moderation?.status || 'pending') === 'pending').length
  const approved = rows.value.filter((r) => r.moderation?.status === 'approved').length
  const rejected = rows.value.filter((r) => r.moderation?.status === 'rejected').length
  const risky = rows.value.filter((r) => r.risks.length > 0).length
  return { total, pending, approved, rejected, risky }
})

function setStatus(row, status) {
  const reason = reasonText.value.trim()
  upsertModeration(row.kind, row.id, status, reason)
  appendAdminLog('内容审核', `${row.kind}:${row.id}`, `${status}${reason ? ` | ${reason}` : ''}`)
  refresh()
}

function exportCurrentRows() {
  downloadCsv(
    `admin_moderation_${Date.now()}.csv`,
    [
      { label: '类型', getter: (r) => (r.kind === 'comment' ? '学生留言' : '教师点评') },
      { label: '课程', getter: (r) => r.course },
      { label: '作者', getter: (r) => r.author },
      { label: '情感/类别', getter: (r) => r.sentiment },
      { label: '审核状态', getter: (r) => r.moderation?.status || 'pending' },
      { label: '风险词', getter: (r) => r.risks.join('|') },
      { label: '文本', getter: (r) => r.text },
      { label: '时间', getter: (r) => formatTs(r.time) },
    ],
    filteredRows.value,
  )
  appendAdminLog('导出 CSV', '审核中心', `导出 ${filteredRows.value.length} 条`)
}

function formatTs(ts) {
  if (!ts) return '—'
  try {
    return new Date(ts).toLocaleString('zh-CN')
  } catch {
    return String(ts)
  }
}

onMounted(() => {
  refresh()
  window.addEventListener(EVENT, refresh)
  window.addEventListener('stratalgo-analytics-changed', refresh)
  window.addEventListener('stratalgo-teacher-reviews-changed', refresh)
})

onBeforeUnmount(() => {
  window.removeEventListener(EVENT, refresh)
  window.removeEventListener('stratalgo-analytics-changed', refresh)
  window.removeEventListener('stratalgo-teacher-reviews-changed', refresh)
})
</script>

<template>
  <div class="page">
    <nav class="breadcrumb muted small">
      <router-link to="/admin">管理首页</router-link>
      <span aria-hidden="true"> / </span>
      <span>审核与日志中心</span>
    </nav>

    <header class="hero">
      <p class="eyebrow">管理端</p>
      <h1>审核与日志中心</h1>
      <p class="lead muted">统一审核学生留言与教师点评，识别风险词并记录管理操作日志。</p>
    </header>

    <section class="stats-row">
      <article class="stat"><span>总条数</span><strong>{{ moderationStats.total }}</strong></article>
      <article class="stat"><span>待审核</span><strong>{{ moderationStats.pending }}</strong></article>
      <article class="stat"><span>已通过</span><strong>{{ moderationStats.approved }}</strong></article>
      <article class="stat"><span>已驳回</span><strong>{{ moderationStats.rejected }}</strong></article>
      <article class="stat"><span>风险命中</span><strong>{{ moderationStats.risky }}</strong></article>
    </section>

    <section class="panel">
      <div class="tools">
        <label>
          类型
          <select v-model="typeFilter">
            <option value="all">全部</option>
            <option value="comment">学生留言</option>
            <option value="review">教师点评</option>
          </select>
        </label>
        <label>
          状态
          <select v-model="statusFilter">
            <option value="all">全部</option>
            <option value="pending">待审核</option>
            <option value="approved">已通过</option>
            <option value="rejected">已驳回</option>
          </select>
        </label>
        <label class="risk-check"><input v-model="riskOnly" type="checkbox" /> 仅看风险命中</label>
        <label class="grow">
          关键词
          <input v-model.trim="keyword" type="text" placeholder="课程/作者/内容关键词" />
        </label>
      </div>
      <div class="actions">
        <label class="grow">
          审核备注（批量可复用）
          <input v-model.trim="reasonText" type="text" placeholder="例如：出现不当词汇，需修改后重提" />
        </label>
        <button type="button" class="btn ghost" @click="exportCurrentRows">导出当前筛选 CSV</button>
      </div>

      <ul class="list">
        <li v-for="row in filteredRows" :key="`${row.kind}-${row.id}`" class="card">
          <div class="head">
            <span class="pill kind">{{ row.kind === 'comment' ? '学生留言' : '教师点评' }}</span>
            <span class="pill status" :class="row.moderation.status || 'pending'">{{ row.moderation.status || 'pending' }}</span>
            <span class="meta muted small">{{ formatTs(row.time) }} · {{ row.course }} · {{ row.author }}</span>
          </div>
          <p class="body">{{ row.text || '—' }}</p>
          <div class="tags" v-if="row.tags?.length || row.risks.length">
            <span v-for="t in row.tags" :key="`tag-${row.id}-${t}`" class="tag">{{ t }}</span>
            <span v-for="r in row.risks" :key="`risk-${row.id}-${r}`" class="tag risk">风险：{{ r }}</span>
          </div>
          <div class="card-actions">
            <button type="button" class="btn pass" @click="setStatus(row, 'approved')">通过</button>
            <button type="button" class="btn wait" @click="setStatus(row, 'pending')">待审核</button>
            <button type="button" class="btn reject" @click="setStatus(row, 'rejected')">驳回</button>
          </div>
          <p v-if="row.moderation.reason" class="muted small">备注：{{ row.moderation.reason }}</p>
        </li>
      </ul>
      <p v-if="!filteredRows.length" class="muted small">当前条件下暂无内容。</p>
    </section>

    <section class="panel">
      <h2>操作日志</h2>
      <ul class="log-list">
        <li v-for="log in logs.slice(0, 80)" :key="log.id">
          <span class="mono">{{ formatTs(log.ts) }}</span>
          <strong>{{ log.action }}</strong>
          <span class="muted">{{ log.target }}</span>
          <span class="muted">{{ log.detail }}</span>
        </li>
      </ul>
      <p v-if="!logs.length" class="muted small">暂无操作日志。</p>
    </section>
  </div>
</template>

<style scoped>
.page { width: min(1100px, calc(100% - 40px)); margin: 0 auto; padding: 28px 0 48px; }
.breadcrumb { margin-bottom: 14px; }
.breadcrumb a { color: var(--brand); text-decoration: none; font-weight: 700; }
.eyebrow { margin: 0 0 8px; font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--gold); }
.hero h1 { margin: 0 0 8px; color: var(--text-h); }
.lead { margin: 0 0 16px; }
.stats-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; margin-bottom: 14px; }
.stat { border: 1px solid var(--border); background: var(--bg-elevated); border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 4px; }
.stat span { font-size: 12px; color: var(--text-muted); }
.stat strong { font-size: 22px; color: var(--text-h); line-height: 1; }
.panel { border: 1px solid var(--border); background: var(--bg-elevated); border-radius: var(--radius-md); padding: 16px; margin-bottom: 16px; box-shadow: var(--shadow-sm); }
.tools, .actions { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; align-items: flex-end; }
label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--text-muted); }
label.grow { flex: 1; min-width: 220px; }
select, input { height: 36px; border: 1px solid var(--border-strong); border-radius: 8px; background: var(--bg); color: var(--text-h); padding: 0 10px; font: inherit; }
.risk-check { flex-direction: row; align-items: center; margin-top: 18px; gap: 6px; }
.list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.card { border: 1px solid var(--border); border-radius: 10px; padding: 10px; background: rgba(26, 47, 90, 0.03); }
.head { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 6px; }
.pill { font-size: 11px; font-weight: 800; border-radius: 999px; padding: 3px 8px; border: 1px solid var(--border); }
.pill.kind { background: rgba(26, 47, 90, 0.1); }
.pill.status.pending { background: rgba(245,166,35,.15); color: #b45309; border-color: rgba(245,166,35,.35); }
.pill.status.approved { background: rgba(46,125,50,.12); color: #2e7d32; border-color: rgba(46,125,50,.35); }
.pill.status.rejected { background: rgba(185,28,28,.12); color: #b91c1c; border-color: rgba(185,28,28,.35); }
.body { margin: 0 0 8px; color: var(--text); line-height: 1.6; white-space: pre-wrap; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.tag { font-size: 11px; border: 1px solid var(--border); border-radius: 999px; padding: 2px 8px; }
.tag.risk { border-color: rgba(185,28,28,.35); color: #b91c1c; background: rgba(185,28,28,.08); }
.card-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.btn { height: 32px; border-radius: 8px; border: 1px solid var(--border-strong); background: var(--bg); color: var(--text-h); padding: 0 10px; font-weight: 700; cursor: pointer; }
.btn.pass { border-color: rgba(46,125,50,.35); color: #2e7d32; }
.btn.reject { border-color: rgba(185,28,28,.35); color: #b91c1c; }
.btn.ghost { height: 36px; }
.log-list { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.log-list li { display: flex; gap: 10px; flex-wrap: wrap; padding-bottom: 8px; border-bottom: 1px dashed var(--border); font-size: 13px; }
.mono { font-family: var(--mono, ui-monospace, monospace); }
</style>
